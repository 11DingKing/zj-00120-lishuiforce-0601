import request from "supertest";
import {
  createTestApp,
  createUser,
  createEnterprise,
  createServiceItem,
  generateToken,
  authHeader,
} from "./fixtures";

const expressApp = createTestApp();

describe("基础设施冒烟测试", () => {
  it("健康检查接口应该正常工作", async () => {
    const res = await request(expressApp).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("应该能够创建用户并生成有效 token", async () => {
    const enterpriseUser = await createUser("enterprise");
    const token = generateToken(enterpriseUser.id);
    expect(token).toBeTruthy();
    expect(typeof token).toBe("string");
  });

  it("应该能够创建测试数据并通过 API 获取", async () => {
    const enterpriseUser = await createUser("enterprise");
    await createEnterprise(enterpriseUser);
    const operator = await createUser("operator");
    const serviceItem = await createServiceItem();

    const res = await request(expressApp)
      .get("/api/service-items")
      .set(authHeader(generateToken(operator.id)));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    expect(res.body[0].id).toBe(serviceItem.id);
  });
});
