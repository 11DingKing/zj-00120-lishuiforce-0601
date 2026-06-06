import request from "supertest";
import {
  createTestApp,
  createUser,
  createEnterprise,
  createServiceItem,
  createApplication,
  generateToken,
  authHeader,
} from "./fixtures";
import { AppDataSource } from "./test-data-source";
import { ApplicationLog } from "../src/entities/ApplicationLog";
import { CountersignRecord } from "../src/entities/CountersignRecord";

const expressApp = createTestApp();

describe("状态流转全链路", () => {
  describe("受理环节", () => {
    it("待受理 → 正常受理 → 办理中", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "pending_acceptance",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/accept`)
        .set(authHeader(generateToken(operator.id)))
        .send({
          department: "经济发展局",
          handlerName: "张专员",
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("in_progress");
      expect(res.body.currentDepartment).toBe("经济发展局");
      expect(res.body.currentHandlerName).toBe("张专员");
      expect(res.body.acceptedAt).toBeTruthy();
      expect(res.body.isLackAccepted).toBe(false);
    });

    it("待受理 → 容缺受理 → 容缺材料补齐 → 办理中", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem({
        materials: [
          { name: "核心材料A", required: true },
          { name: "核心材料B", required: true },
          { name: "辅助材料", required: false, canLack: true },
        ],
      });

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "pending_acceptance",
      });

      const acceptRes = await request(expressApp)
        .post(`/api/applications/${application.id}/accept`)
        .set(authHeader(generateToken(operator.id)))
        .send({
          department: "经济发展局",
          handlerName: "张专员",
          isLackAccepted: true,
          lackMaterials: ["辅助材料"],
          lackSupplementDays: 3,
        });

      expect(acceptRes.status).toBe(200);
      expect(acceptRes.body.status).toBe("lack_accepted");
      expect(acceptRes.body.isLackAccepted).toBe(true);
      expect(acceptRes.body.lackMaterials).toHaveLength(1);
      expect(acceptRes.body.lackMaterials[0].name).toBe("辅助材料");
      expect(acceptRes.body.lackMaterials[0].supplemented).toBe(false);

      const supplementRes = await request(expressApp)
        .post(`/api/applications/${application.id}/supplement-lack-material`)
        .set(authHeader(generateToken(enterpriseUser.id)))
        .send({
          materialName: "辅助材料",
          fileName: "辅助材料_v2.pdf",
        });

      expect(supplementRes.status).toBe(200);
      expect(supplementRes.body.status).toBe("in_progress");
      expect(supplementRes.body.lackMaterials[0].supplemented).toBe(true);
    });

    it("非运营角色不能受理", async () => {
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
        .post(`/api/applications/${application.id}/accept`)
        .set(authHeader(generateToken(enterpriseUser.id)))
        .send({ department: "经发局" });

      expect(res.status).toBe(403);
    });
  });

  describe("部门流转与审核", () => {
    it("办理中 → 转交部门审核 → 部门审核通过 → 办理中", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "in_progress",
        currentDepartment: "综合受理窗口",
      });

      const transferRes = await request(expressApp)
        .post(`/api/applications/${application.id}/transfer`)
        .set(authHeader(generateToken(operator.id)))
        .send({
          toDepartment: "市场监管局",
          handlerName: "刘审核",
        });

      expect(transferRes.status).toBe(200);
      expect(transferRes.body.status).toBe("department_review");
      expect(transferRes.body.currentDepartment).toBe("市场监管局");

      const approveRes = await request(expressApp)
        .post(`/api/applications/${application.id}/approve-step`)
        .set(authHeader(generateToken(operator.id)))
        .send({ remark: "材料合规，审核通过" });

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.status).toBe("in_progress");
    });

    it("办理中 → 发起串联会签 → 会签通过 → 办理中", async () => {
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

      const transferRes = await request(expressApp)
        .post(`/api/applications/${application.id}/transfer`)
        .set(authHeader(generateToken(operator.id)))
        .send({
          toDepartment: "自然资源局",
          handlerName: "郑科长",
          isCountersign: true,
        });

      expect(transferRes.status).toBe(200);
      expect(transferRes.body.status).toBe("countersign");

      const approveRes = await request(expressApp)
        .post(`/api/applications/${application.id}/approve-step`)
        .set(authHeader(generateToken(operator.id)))
        .send();

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.status).toBe("in_progress");
    });

    it("非 in_progress/department_review/countersign 状态不能流转", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "pending_acceptance",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/transfer`)
        .set(authHeader(generateToken(operator.id)))
        .send({ toDepartment: "市场监管局" });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("当前状态不允许流转");
    });
  });

  describe("并联会签", () => {
    it("发起并联会签 → 全部通过 → 回到办理中", async () => {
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

      const startRes = await request(expressApp)
        .post(`/api/applications/${application.id}/start-parallel-countersign`)
        .set(authHeader(generateToken(operator.id)))
        .send({
          departments: [
            { department: "市场监管局", handlerName: "刘审核" },
            { department: "税务局", handlerName: "孙税管" },
          ],
          deadlineDays: 2,
        });

      expect(startRes.status).toBe(200);
      expect(startRes.body.application.status).toBe("parallel_countersign");
      expect(startRes.body.countersignRecords).toHaveLength(2);

      const csRepo = AppDataSource.getRepository(CountersignRecord);
      const records = await csRepo.find({
        where: { application: { id: application.id } },
      });
      expect(records).toHaveLength(2);
      expect(records.every((r) => r.status === "pending")).toBe(true);

      for (const record of records) {
        const approveRes = await request(expressApp)
          .post(
            `/api/applications/${application.id}/approve-parallel-countersign/${record.id}`,
          )
          .set(authHeader(generateToken(operator.id)))
          .send({ approved: true, opinion: "同意" });
        expect(approveRes.status).toBe(200);
      }

      const finalRecords = await csRepo.find({
        where: { application: { id: application.id } },
      });
      expect(finalRecords.every((r) => r.status === "approved")).toBe(true);

      const detailRes = await request(expressApp)
        .get(`/api/applications/${application.id}`)
        .set(authHeader(generateToken(operator.id)));
      expect(detailRes.body.status).toBe("in_progress");
    });

    it("并联会签任一驳回 → 退回报理窗口", async () => {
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

      await request(expressApp)
        .post(`/api/applications/${application.id}/start-parallel-countersign`)
        .set(authHeader(generateToken(operator.id)))
        .send({
          departments: [{ department: "市场监管局" }, { department: "税务局" }],
        });

      const records = await AppDataSource.getRepository(CountersignRecord).find(
        { where: { application: { id: application.id } } },
      );

      const rejectRes = await request(expressApp)
        .post(
          `/api/applications/${application.id}/approve-parallel-countersign/${records[0].id}`,
        )
        .set(authHeader(generateToken(operator.id)))
        .send({ approved: false, opinion: "材料不符合要求" });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.application.status).toBe("department_review");
      expect(rejectRes.body.application.currentDepartment).toBe("综合受理窗口");
    });
  });

  describe("办结与驳回", () => {
    it("办理中状态可正常办结并计算实际用时", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "in_progress",
        hoursAgo: 5,
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/complete`)
        .set(authHeader(generateToken(operator.id)))
        .send({ remark: "事项已完成" });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("completed");
      expect(res.body.completedAt).toBeTruthy();
      expect(res.body.actualDurationHours).toBeGreaterThanOrEqual(5);

      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const logs = await logRepo.find({
        where: { application: { id: application.id } },
      });
      expect(logs.some((l) => l.action === "complete")).toBe(true);
    });

    it("活跃状态可被驳回", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "department_review",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/reject`)
        .set(authHeader(generateToken(operator.id)))
        .send({ rejectReason: "不符合政策要求" });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("rejected");
      expect(res.body.rejectReason).toBe("不符合政策要求");
    });

    it("已办结状态不能再次办结（跳步拦截）", async () => {
      const enterpriseUser = await createUser("enterprise");
      const enterprise = await createEnterprise(enterpriseUser);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: enterpriseUser,
        enterprise,
        serviceItem,
        status: "completed",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/complete`)
        .set(authHeader(generateToken(operator.id)))
        .send();

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("当前状态不允许办结");
    });
  });
});
