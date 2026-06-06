import request from "supertest";
import {
  createTestApp,
  createUser,
  createEnterprise,
  createServiceItem,
  createApplication,
  generateToken,
  authHeader,
  defaultMaterials,
} from "./fixtures";
import { AppDataSource } from "./test-data-source";
import { ApplicationLog } from "../src/entities/ApplicationLog";

const expressApp = createTestApp();

describe("材料校验与补正退回", () => {
  describe("企业提交申请", () => {
    it("企业用户可成功提交申请，状态置为待受理", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const serviceItem = await createServiceItem({ promiseDays: 2 });

      const submittedMaterials = defaultMaterials
        .filter((m) => m.required)
        .map((m) => ({
          name: m.name,
          fileName: `${m.name}.pdf`,
          uploadedAt: new Date(),
        }));

      const res = await request(expressApp)
        .post("/api/applications")
        .set(authHeader(generateToken(enterpriseUser.id)))
        .send({
          serviceItemId: serviceItem.id,
          submittedMaterials,
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe("pending_acceptance");
      expect(res.body.applicationNo).toBeTruthy();
      expect(res.body.currentDepartment).toBe("综合受理窗口");
    });

    it("非企业角色提交申请应被拒绝", async () => {
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const res = await request(expressApp)
        .post("/api/applications")
        .set(authHeader(generateToken(operator.id)))
        .send({
          serviceItemId: serviceItem.id,
          submittedMaterials: [],
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toBe("权限不足");
    });

    it("未完善企业档案的用户提交申请应被拒绝", async () => {
      const enterpriseUser = await createUser("enterprise");
      const serviceItem = await createServiceItem();

      const res = await request(expressApp)
        .post("/api/applications")
        .set(authHeader(generateToken(enterpriseUser.id)))
        .send({
          serviceItemId: serviceItem.id,
          submittedMaterials: [],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("请先完善企业档案");
    });
  });

  describe("材料缺失退回补正", () => {
    it("运营员可在待受理状态退回补正并记录缺失材料", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const submittedMaterials = [
        { name: "营业执照", fileName: "a.pdf", uploadedAt: new Date() },
      ];
      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        submittedMaterials,
        status: "pending_acceptance",
      });

      const missingMaterials = ["申请表", "法人身份证"];
      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/reject-material`)
        .set(authHeader(generateToken(operator.id)))
        .send({
          missingMaterials,
          remark: "缺少核心材料",
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("material_missing");

      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const logs = await logRepo.find({
        where: { application: { id: application.id } },
        order: { createdAt: "DESC" },
      });
      const rejectLog = logs.find((l) => l.action === "material_missing");
      expect(rejectLog).toBeTruthy();
      expect(rejectLog!.operatorName).toBe(operator.name);
    });

    it("非待受理状态不能退回补正", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "in_progress",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/reject-material`)
        .set(authHeader(generateToken(operator.id)))
        .send({ missingMaterials: ["申请表"] });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("当前状态不允许退回补正");
    });

    it("非运营角色不能退回补正", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "pending_acceptance",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/reject-material`)
        .set(authHeader(generateToken(enterpriseUser.id)))
        .send({ missingMaterials: ["申请表"] });

      expect(res.status).toBe(403);
    });
  });

  describe("企业补正材料重提", () => {
    it("材料缺失的申请，企业可补正后重新提交", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "material_missing",
        missingMaterials: ["申请表", "法人身份证"],
      });

      const newMaterials = [
        { name: "营业执照", fileName: "a.pdf", uploadedAt: new Date() },
        { name: "申请表", fileName: "b.pdf", uploadedAt: new Date() },
        { name: "法人身份证", fileName: "c.pdf", uploadedAt: new Date() },
      ];

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/resubmit-material`)
        .set(authHeader(generateToken(enterpriseUser.id)))
        .send({ submittedMaterials: newMaterials });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("pending_acceptance");
      expect(res.body.missingMaterials).toBeFalsy();

      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const logs = await logRepo.find({
        where: { application: { id: application.id } },
        order: { createdAt: "DESC" },
      });
      const resubmitLog = logs.find((l) => l.action === "material_resubmit");
      expect(resubmitLog).toBeTruthy();
    });

    it("非材料缺失状态不能补正重提", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "pending_acceptance",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/resubmit-material`)
        .set(authHeader(generateToken(enterpriseUser.id)))
        .send({ submittedMaterials: [] });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("当前状态不允许补正材料");
    });

    it("非申请人不能补正他人的申请", async () => {
      const enterpriseUser1 = await createUser("enterprise");
      const enterprise1 = await createEnterprise(enterpriseUser1);
      const enterpriseUser2 = await createUser("enterprise");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser1,
        enterprise: enterprise1,
        serviceItem,
        status: "material_missing",
        missingMaterials: ["申请表"],
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/resubmit-material`)
        .set(authHeader(generateToken(enterpriseUser2.id)))
        .send({ submittedMaterials: [] });

      expect(res.status).toBe(403);
      expect(res.body.message).toBe("无权操作此申请");
    });
  });
});
