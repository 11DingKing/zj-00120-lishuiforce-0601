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

const expressApp = createTestApp();

describe("角色权限与数据隔离", () => {
  describe("申请列表数据隔离", () => {
    it("企业用户只能看到自己提交的申请", async () => {
      const userA = await createUser("enterprise");
      const entA = await createEnterprise(userA);
      const userB = await createUser("enterprise");
      const entB = await createEnterprise(userB);
      const serviceItem = await createServiceItem();

      await createApplication({
        applicant: userA,
        enterprise: entA,
        serviceItem,
        status: "in_progress",
      });
      await createApplication({
        applicant: userA,
        enterprise: entA,
        serviceItem,
        status: "pending_acceptance",
      });
      await createApplication({
        applicant: userB,
        enterprise: entB,
        serviceItem,
        status: "completed",
      });

      const resA = await request(expressApp)
        .get("/api/applications")
        .set(authHeader(generateToken(userA.id)));

      expect(resA.status).toBe(200);
      expect(resA.body.total).toBe(2);
      expect(resA.body.data.length).toBe(2);
    });

    it("运营用户能看到全部申请", async () => {
      const userA = await createUser("enterprise");
      const entA = await createEnterprise(userA);
      const userB = await createUser("enterprise");
      const entB = await createEnterprise(userB);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      await createApplication({
        applicant: userA,
        enterprise: entA,
        serviceItem,
        status: "in_progress",
      });
      await createApplication({
        applicant: userB,
        enterprise: entB,
        serviceItem,
        status: "completed",
      });

      const res = await request(expressApp)
        .get("/api/applications")
        .set(authHeader(generateToken(operator.id)));

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(2);
    });

    it("管理员能看到全部申请", async () => {
      const userA = await createUser("enterprise");
      const entA = await createEnterprise(userA);
      const admin = await createUser("admin");
      const serviceItem = await createServiceItem();

      await createApplication({
        applicant: userA,
        enterprise: entA,
        serviceItem,
        status: "pending_acceptance",
      });

      const res = await request(expressApp)
        .get("/api/applications")
        .set(authHeader(generateToken(admin.id)));

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(1);
    });
  });

  describe("申请详情访问控制", () => {
    it("企业用户可以查看自己的申请详情", async () => {
      const user = await createUser("enterprise");
      const ent = await createEnterprise(user);
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: user,
        enterprise: ent,
        serviceItem,
        status: "in_progress",
      });

      const res = await request(expressApp)
        .get(`/api/applications/${application.id}`)
        .set(authHeader(generateToken(user.id)));

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(application.id);
    });

    it("企业用户不能查看其他企业的申请详情", async () => {
      const userA = await createUser("enterprise");
      const entA = await createEnterprise(userA);
      const userB = await createUser("enterprise");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: userA,
        enterprise: entA,
        serviceItem,
        status: "in_progress",
      });

      const res = await request(expressApp)
        .get(`/api/applications/${application.id}`)
        .set(authHeader(generateToken(userB.id)));

      expect(res.status).toBe(403);
      expect(res.body.message).toBe("无权查看此申请");
    });

    it("运营用户可以查看任意申请详情", async () => {
      const user = await createUser("enterprise");
      const ent = await createEnterprise(user);
      const operator = await createUser("operator");
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: user,
        enterprise: ent,
        serviceItem,
        status: "in_progress",
      });

      const res = await request(expressApp)
        .get(`/api/applications/${application.id}`)
        .set(authHeader(generateToken(operator.id)));

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(application.id);
      expect(res.body.logs).toBeDefined();
    });
  });

  describe("接口角色权限校验", () => {
    it("未登录用户不能访问受保护接口", async () => {
      const res = await request(expressApp).get("/api/applications");
      expect(res.status).toBe(401);
      expect(res.body.message).toBe("未提供认证令牌");
    });

    it("使用无效 token 应返回认证失败", async () => {
      const res = await request(expressApp)
        .get("/api/applications")
        .set("Authorization", "Bearer invalid-token-xxx");

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("认证失败");
    });

    it("企业用户不能访问运营专属接口（受理申请）", async () => {
      const user = await createUser("enterprise");
      const ent = await createEnterprise(user);
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: user,
        enterprise: ent,
        serviceItem,
        status: "pending_acceptance",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/accept`)
        .set(authHeader(generateToken(user.id)))
        .send({ department: "经发局" });

      expect(res.status).toBe(403);
    });

    it("企业用户不能访问企业列表接口", async () => {
      const user = await createUser("enterprise");
      await createEnterprise(user);

      const res = await request(expressApp)
        .get("/api/enterprise")
        .set(authHeader(generateToken(user.id)));

      expect(res.status).toBe(403);
    });

    it("运营用户可以访问企业列表", async () => {
      const operator = await createUser("operator");
      const entUser = await createUser("enterprise");
      await createEnterprise(entUser);

      const res = await request(expressApp)
        .get("/api/enterprise")
        .set(authHeader(generateToken(operator.id)));

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(1);
    });

    it("企业可以评价自己已办结的申请", async () => {
      const user = await createUser("enterprise");
      const ent = await createEnterprise(user);
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: user,
        enterprise: ent,
        serviceItem,
        status: "completed",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/evaluate`)
        .set(authHeader(generateToken(user.id)))
        .send({
          overallRating: 5,
          efficiencyRating: 5,
          attitudeRating: 5,
          materialRating: 4,
          comment: "服务很好",
          tags: ["高效", "服务好"],
        });

      expect(res.status).toBe(201);
      expect(res.body.overallRating).toBe(5);
    });

    it("不能评价未办结的申请", async () => {
      const user = await createUser("enterprise");
      const ent = await createEnterprise(user);
      const serviceItem = await createServiceItem();

      const application = await createApplication({
        applicant: user,
        enterprise: ent,
        serviceItem,
        status: "in_progress",
      });

      const res = await request(expressApp)
        .post(`/api/applications/${application.id}/evaluate`)
        .set(authHeader(generateToken(user.id)))
        .send({ overallRating: 5 });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("只能对已办结事项进行评价");
    });
  });
});
