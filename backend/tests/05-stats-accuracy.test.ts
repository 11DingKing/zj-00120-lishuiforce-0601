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
import { Evaluation } from "../src/entities/Evaluation";

const expressApp = createTestApp();

describe("统计指标准确性", () => {
  it("办件总量统计正确", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "pending_acceptance",
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "in_progress",
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 8,
    });

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary.totalApplications).toBe(3);
  });

  it("入驻企业数统计正确", async () => {
    const user1 = await createUser("enterprise");
    await createEnterprise(user1);
    const user2 = await createUser("enterprise");
    await createEnterprise(user2);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary.totalEnterprises).toBe(2);
    expect(res.body.summary.totalServiceItems).toBe(1);
  });

  it("平均办结时长统计正确", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 4,
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 8,
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 12,
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "in_progress",
    });

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary.avgDurationHours).toBe(8);
  });

  it("一日办结率统计正确（≤24小时的办结件占比）", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 6,
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 18,
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 30,
    });

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary.oneDayRate).toBe(67);
  });

  it("超时件统计正确（黄灯和红灯数）", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "in_progress",
      deadlineHours: 48,
      hoursAgo: 1,
    });

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "in_progress",
      deadlineHours: 12,
      hoursAgo: 2,
    });

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "in_progress",
      deadlineHours: 5,
      hoursAgo: 30,
    });

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary.yellowCount).toBe(1);
    expect(res.body.summary.redCount).toBe(1);
    expect(res.body.summary.timeoutCount).toBe(1);
  });

  it("满意度平均值统计正确", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const app1 = await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 6,
    });
    const app2 = await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 8,
    });
    const app3 = await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 10,
    });

    const evalRepo = AppDataSource.getRepository(Evaluation);
    await evalRepo.save(
      evalRepo.create({
        application: app1,
        evaluator: user,
        overallRating: 5,
      }),
    );
    await evalRepo.save(
      evalRepo.create({
        application: app2,
        evaluator: user,
        overallRating: 4,
      }),
    );
    await evalRepo.save(
      evalRepo.create({
        application: app3,
        evaluator: user,
        overallRating: 3,
      }),
    );

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary.avgRating).toBe("4.0");
  });

  it("状态分布统计正确", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "pending_acceptance",
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "pending_acceptance",
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "in_progress",
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 6,
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "rejected",
    });

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.statusCounts.pending_acceptance).toBe(2);
    expect(res.body.statusCounts.in_progress).toBe(1);
    expect(res.body.statusCounts.completed).toBe(1);
    expect(res.body.statusCounts.rejected).toBe(1);
  });

  it("容缺受理占比统计正确", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const app1 = await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 6,
    });
    (app1 as any).isLackAccepted = true;
    await AppDataSource.getRepository("Application").save(app1);

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 6,
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "pending_acceptance",
    });
    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "in_progress",
    });

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary.lackAcceptanceRate).toBe(25);
    expect(res.body.summary.lackAcceptedCount).toBe(1);
  });

  it("近30天办件趋势接口可正常访问", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      hoursAgo: 24,
      actualDurationHours: 6,
    });

    const res = await request(expressApp)
      .get("/api/stats/trend?days=7")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(8);
    const hasData = res.body.some((item: any) => item.count > 0);
    expect(hasData).toBe(true);
  });

  it("企业用户也可访问运营看板接口（非敏感指标）", async () => {
    const user = await createUser("enterprise");
    const ent = await createEnterprise(user);
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: user,
      enterprise: ent,
      serviceItem,
      status: "completed",
      actualDurationHours: 6,
    });

    const res = await request(expressApp)
      .get("/api/stats/dashboard")
      .set(authHeader(generateToken(user.id)));

    expect(res.status).toBe(200);
    expect(res.body.summary).toBeDefined();
    expect(res.body.summary.totalApplications).toBe(1);
  });
});
