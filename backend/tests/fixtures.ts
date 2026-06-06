import "reflect-metadata";
import express from "express";
import bcrypt from "bcryptjs";
import { AppDataSource } from "./test-data-source";
import authRoutes from "../src/routes/auth";
import enterpriseRoutes from "../src/routes/enterprise";
import serviceItemRoutes from "../src/routes/serviceItems";
import applicationRoutes from "../src/routes/applications";
import statsRoutes from "../src/routes/stats";
import { User, UserRole } from "../src/entities/User";
import { Enterprise } from "../src/entities/Enterprise";
import { ServiceItem, MaterialItem } from "../src/entities/ServiceItem";
import { Application, ApplicationStatus } from "../src/entities/Application";
import { generateApplicationNo } from "../src/utils/urgencyCheck";
import jwt from "jsonwebtoken";

const JWT_SECRET = "lishuiforce-jwt-secret-2026";

export const createTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  app.use("/api/enterprise", enterpriseRoutes);
  app.use("/api/service-items", serviceItemRoutes);
  app.use("/api/applications", applicationRoutes);
  app.use("/api/stats", statsRoutes);
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });
  return app;
};

export const generateToken = (userId: number) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "7d" });
};

export const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

let userCounter = 0;
let enterpriseCounter = 0;

export const createUser = async (
  role: UserRole = "enterprise",
  overrides: Partial<User> = {},
) => {
  userCounter++;
  const userRepo = AppDataSource.getRepository(User);
  const hashedPassword = await bcrypt.hash("123456", 10);
  const user = userRepo.create({
    username: `test_${role}_${userCounter}_${Date.now()}`,
    password: hashedPassword,
    name: `测试${role === "enterprise" ? "企业" : role === "operator" ? "运营" : "管理"}${userCounter}`,
    role,
    phone: `138${String(10000000 + userCounter).padStart(8, "0")}`,
    department: role === "operator" ? "综合受理窗口" : undefined,
    ...overrides,
  });
  await userRepo.save(user);
  return user;
};

export const createEnterprise = async (
  user: User,
  overrides: Partial<Enterprise> = {},
) => {
  enterpriseCounter++;
  const enterpriseRepo = AppDataSource.getRepository(Enterprise);
  const enterprise = enterpriseRepo.create({
    name: `测试企业${enterpriseCounter}`,
    creditCode: `913311${String(100000000 + enterpriseCounter)}`,
    legalPerson: `法人${enterpriseCounter}`,
    contactName: user.name,
    contactPhone: user.phone || "13800000000",
    address: `测试地址${enterpriseCounter}号`,
    user,
    ...overrides,
  });
  await enterpriseRepo.save(enterprise);
  return enterprise;
};

export interface ServiceItemConfig {
  code: string;
  name: string;
  category:
    | "cross_province_migration"
    | "completion_acceptance"
    | "subsidy_application"
    | "land_approval";
  promiseDays: number;
  materials: MaterialItem[];
  lackSupplementDays?: number;
}

export const defaultMaterials: MaterialItem[] = [
  { name: "营业执照", required: true, description: "复印件加盖公章" },
  { name: "申请表", required: true, description: "加盖公章" },
  { name: "法人身份证", required: true, description: "复印件" },
  {
    name: "辅助材料",
    required: false,
    canLack: true,
    description: "可容缺后补",
  },
];

export const createServiceItem = async (
  overrides: Partial<ServiceItemConfig> = {},
) => {
  const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
  const idx = Date.now() + Math.floor(Math.random() * 10000);
  const item = serviceItemRepo.create({
    code: `TEST-${idx}`,
    name: `测试服务事项-${idx}`,
    description: "测试用服务事项",
    category: overrides.category || "subsidy_application",
    promiseDays: overrides.promiseDays ?? 1,
    materials: overrides.materials || defaultMaterials,
    lackSupplementDays: overrides.lackSupplementDays ?? 3,
    approvalMode: "serial",
  });
  await serviceItemRepo.save(item);
  return item;
};

export interface CreateApplicationOptions {
  applicant: User;
  enterprise: Enterprise;
  serviceItem: ServiceItem;
  status?: ApplicationStatus;
  submittedMaterials?: { name: string; fileName: string; uploadedAt: Date }[];
  hoursAgo?: number;
  deadlineHours?: number;
  hasTimeout?: boolean;
  currentDepartment?: string;
  currentHandlerName?: string;
  completedHoursAgo?: number;
  actualDurationHours?: number;
  missingMaterials?: string[];
  isLackAccepted?: boolean;
  lackMaterials?: {
    name: string;
    deadline: Date;
    supplemented: boolean;
    supplementedAt?: Date;
  }[];
  lackSupplementDeadline?: Date;
  lackSupplementOverdue?: boolean;
}

export const createApplication = async (opts: CreateApplicationOptions) => {
  const applicationRepo = AppDataSource.getRepository(Application);
  const now = new Date();
  const submittedAt = new Date(
    now.getTime() - (opts.hoursAgo || 0) * 3600 * 1000,
  );
  const deadline = new Date(
    submittedAt.getTime() +
      (opts.deadlineHours !== undefined
        ? opts.deadlineHours * 3600 * 1000
        : opts.serviceItem.promiseDays * 24 * 3600 * 1000),
  );

  let completedAt: Date | undefined;
  let actualDurationHours: number | undefined;
  if (opts.status === "completed") {
    actualDurationHours = opts.actualDurationHours ?? 4;
    completedAt = new Date(
      submittedAt.getTime() + actualDurationHours * 3600 * 1000,
    );
  }

  const app = applicationRepo.create({
    applicationNo: generateApplicationNo(),
    serviceItem: opts.serviceItem,
    enterprise: opts.enterprise,
    applicant: opts.applicant,
    status: opts.status || "pending_acceptance",
    submittedMaterials: opts.submittedMaterials,
    missingMaterials: opts.missingMaterials,
    isLackAccepted: opts.isLackAccepted || false,
    lackMaterials: opts.lackMaterials,
    lackSupplementDeadline: opts.lackSupplementDeadline,
    lackSupplementOverdue: opts.lackSupplementOverdue || false,
    submittedAt,
    deadline,
    acceptedAt:
      opts.status !== "pending_acceptance" && opts.status !== "material_missing"
        ? new Date(submittedAt.getTime() + 1800 * 1000)
        : undefined,
    completedAt,
    actualDurationHours,
    hasTimeout: opts.hasTimeout || false,
    timeoutCount: opts.hasTimeout ? 1 : 0,
    urgencyLevel: opts.hasTimeout ? "red" : "normal",
    currentDepartment: opts.currentDepartment || "综合受理窗口",
    currentHandlerName: opts.currentHandlerName || "系统自动分配",
  });
  await applicationRepo.save(app);
  return app;
};

export const clearAllTables = async () => {
  const entities = AppDataSource.entityMetadatas;
  const tableNames = entities.map((e) => `"${e.tableName}"`).join(", ");
  await AppDataSource.query(`PRAGMA foreign_keys = OFF`);
  for (const entity of entities) {
    await AppDataSource.query(`DELETE FROM "${entity.tableName}"`);
  }
  try {
    await AppDataSource.query(`DELETE FROM sqlite_sequence`);
  } catch {}
  await AppDataSource.query(`PRAGMA foreign_keys = ON`);
};
