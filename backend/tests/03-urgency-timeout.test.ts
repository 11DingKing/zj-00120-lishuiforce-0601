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
import { Application } from "../src/entities/Application";
import { CountersignRecord } from "../src/entities/CountersignRecord";

const expressApp = createTestApp();

describe("时限管理与红黄绿灯预警", () => {
  it("剩余时间大于24小时应为正常（绿灯）", async () => {
    const enterpriseUser = await createUser("enterprise");
    const enterprise = await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem({ promiseDays: 3 });

    const application = await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "in_progress",
      hoursAgo: 1,
    });

    const res = await request(expressApp)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.urgencyLevel).toBe("normal");
    expect(res.body.hoursRemaining).toBeGreaterThan(24);
  });

  it("剩余时间≤24小时应亮黄灯（催办）", async () => {
    const enterpriseUser = await createUser("enterprise");
    const enterprise = await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const application = await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "in_progress",
      deadlineHours: 36,
      hoursAgo: 12,
    });

    const res = await request(expressApp)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.urgencyLevel).toBe("yellow");
    expect(res.body.hoursRemaining).toBeLessThanOrEqual(24);
    expect(res.body.hoursRemaining).toBeGreaterThan(0);
  });

  it("已超承诺时限应亮红灯、标记超时并累计超时次数", async () => {
    const enterpriseUser = await createUser("enterprise");
    const enterprise = await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const application = await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "in_progress",
      deadlineHours: 10,
      hoursAgo: 20,
    });

    const res = await request(expressApp)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.urgencyLevel).toBe("red");
    expect(res.body.hasTimeout).toBe(true);
    expect(res.body.timeoutCount).toBe(1);
    expect(res.body.status).toBe("timeout");

    const appRepo = AppDataSource.getRepository(Application);
    const savedApp = await appRepo.findOne({ where: { id: application.id } });
    expect(savedApp!.hasTimeout).toBe(true);
    expect(savedApp!.timeoutCount).toBe(1);
  });

  it("重复查询超时件，超时次数不会重复累加", async () => {
    const enterpriseUser = await createUser("enterprise");
    const enterprise = await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const application = await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "in_progress",
      deadlineHours: 5,
      hoursAgo: 30,
    });

    for (let i = 0; i < 3; i++) {
      await request(expressApp)
        .get(`/api/applications/${application.id}`)
        .set(authHeader(generateToken(operator.id)));
    }

    const appRepo = AppDataSource.getRepository(Application);
    const savedApp = await appRepo.findOne({ where: { id: application.id } });
    expect(savedApp!.timeoutCount).toBe(1);
  });

  it("已办结件即使超时也不会变更状态为timeout", async () => {
    const enterpriseUser = await createUser("enterprise");
    const enterprise = await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const application = await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "completed",
      deadlineHours: 5,
      hoursAgo: 50,
      actualDurationHours: 48,
    });

    const res = await request(expressApp)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.urgencyLevel).toBe("red");
    expect(res.body.status).toBe("completed");
  });

  it("容缺材料超期未补交应标记容缺超时", async () => {
    const enterpriseUser = await createUser("enterprise");
    const enterprise = await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const application = await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "lack_accepted",
      isLackAccepted: true,
      lackMaterials: [
        {
          name: "辅助材料",
          deadline: new Date(Date.now() - 24 * 3600 * 1000),
          supplemented: false,
        },
      ],
      lackSupplementDeadline: new Date(Date.now() - 24 * 3600 * 1000),
      lackSupplementOverdue: false,
    });

    const res = await request(expressApp)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    expect(res.body.lackSupplementOverdue).toBe(true);
    expect(res.body.status).toBe("lack_timeout");
  });

  it("列表查询时触发时限检查", async () => {
    const enterpriseUser = await createUser("enterprise");
    const enterprise = await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "in_progress",
      deadlineHours: 2,
      hoursAgo: 24,
    });

    await createApplication({
      applicant: enterpriseUser,
      enterprise,
      serviceItem,
      status: "in_progress",
      deadlineHours: 72,
      hoursAgo: 1,
    });

    const res = await request(expressApp)
      .get("/api/applications")
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    const urgencies = res.body.data.map((a: any) => a.urgencyLevel);
    expect(urgencies).toContain("red");
    expect(urgencies).toContain("normal");
  });

  it("并联会签单个部门临近超期应标记催办", async () => {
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
        deadlineDays: 2,
      });

    const csRepo = AppDataSource.getRepository(CountersignRecord);
    const records = await csRepo.find({
      where: { application: { id: application.id } },
    });

    records[0].deadline = new Date(Date.now() + 12 * 3600 * 1000);
    await csRepo.save(records[0]);

    const res = await request(expressApp)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(generateToken(operator.id)));

    expect(res.status).toBe(200);
    const urgentRecord = res.body.countersignRecords.find(
      (r: any) => r.id === records[0].id,
    );
    expect(urgentRecord.isUrgent).toBe(true);
  });
});
