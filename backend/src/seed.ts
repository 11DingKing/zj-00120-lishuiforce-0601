import "reflect-metadata";
import { AppDataSource } from "./data-source";
import { User } from "./entities/User";
import { Enterprise } from "./entities/Enterprise";
import { ServiceItem } from "./entities/ServiceItem";
import { Application, ApplicationStatus } from "./entities/Application";
import { ApplicationLog, LogAction } from "./entities/ApplicationLog";
import { Evaluation } from "./entities/Evaluation";
import bcrypt from "bcryptjs";

const pad = (n: number) => String(n).padStart(2, "0");

const formatDate = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

const genAppNo = (date: Date, idx: number) =>
  `LSJKQ-${formatDate(date)}-${String(idx).padStart(4, "0")}`;

const getStatusText = (status: ApplicationStatus): string => {
  const statusMap: Record<ApplicationStatus, string> = {
    draft: "草稿",
    submitted: "已提交",
    pending_acceptance: "待受理",
    material_missing: "材料缺失",
    lack_accepted: "容缺受理",
    in_progress: "办理中",
    department_review: "部门审核中",
    parallel_countersign: "并联会签中",
    countersign: "部门会签中",
    completed: "已办结",
    rejected: "已驳回",
    timeout: "已超时",
    lack_timeout: "容缺材料超时",
  };
  return statusMap[status] || status;
};

export const runSeed = async (skipInit = false) => {
  if (!skipInit) {
    await AppDataSource.initialize();
    console.log("Database connected");
  } else {
    console.log("Using existing database connection for seed");
  }

  const userRepo = AppDataSource.getRepository(User);
  const enterpriseRepo = AppDataSource.getRepository(Enterprise);
  const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
  const applicationRepo = AppDataSource.getRepository(Application);
  const logRepo = AppDataSource.getRepository(ApplicationLog);
  const evalRepo = AppDataSource.getRepository(Evaluation);

  const hasData = (await userRepo.count()) > 0;
  if (hasData) {
    console.log("Database already has data, skipping seed.");
    return;
  }

  const hashedPassword = await bcrypt.hash("123456", 10);

  const admin = userRepo.create({
    username: "admin",
    password: hashedPassword,
    name: "系统管理员",
    role: "admin",
    phone: "13800000000",
    department: "管委会办公室",
  });
  await userRepo.save(admin);
  console.log("Admin user created: admin / 123456");

  const operator = userRepo.create({
    username: "operator",
    password: hashedPassword,
    name: "张受理",
    role: "operator",
    phone: "13800000001",
    department: "综合受理窗口",
  });
  await userRepo.save(operator);
  console.log("Operator user created: operator / 123456");

  const enterpriseUser1 = userRepo.create({
    username: "enterprise",
    password: hashedPassword,
    name: "李经理",
    role: "enterprise",
    phone: "13900000001",
  });
  await userRepo.save(enterpriseUser1);
  console.log("Enterprise user created: enterprise / 123456");

  const enterpriseUser2 = userRepo.create({
    username: "enterprise2",
    password: hashedPassword,
    name: "王总",
    role: "enterprise",
    phone: "13900000002",
  });
  await userRepo.save(enterpriseUser2);

  const enterpriseUser3 = userRepo.create({
    username: "enterprise3",
    password: hashedPassword,
    name: "陈主管",
    role: "enterprise",
    phone: "13900000003",
  });
  await userRepo.save(enterpriseUser3);

  const enterpriseUser4 = userRepo.create({
    username: "enterprise4",
    password: hashedPassword,
    name: "赵经理",
    role: "enterprise",
    phone: "13900000004",
  });
  await userRepo.save(enterpriseUser4);

  const serviceItems: Partial<ServiceItem>[] = [
    {
      code: "KQYS-001",
      name: "企业跨省迁移",
      description: "企业跨省迁移一站式办理，无需多地跑办，1个工作日内完成",
      category: "cross_province_migration",
      promiseDays: 1,
      materials: [
        { name: "营业执照正副本", required: true, description: "原件及复印件" },
        { name: "税务登记证", required: true, description: "原件及复印件" },
        { name: "组织机构代码证", required: true, description: "原件及复印件" },
        { name: "迁移申请书", required: true, description: "加盖公章" },
        { name: "股东会决议", required: true, description: "全体股东签字" },
        { name: "新地址租赁合同", required: true, description: "原件及复印件" },
      ],
      departments: [
        { department: "市场监管局", stepName: "工商变更", order: 1 },
        { department: "税务局", stepName: "税务迁移", order: 2 },
        { department: "经发局", stepName: "备案登记", order: 3 },
      ],
    },
    {
      code: "JGYS-001",
      name: "建设工程竣工验收",
      description: "建设工程竣工联合验收，多部门协同，1个工作日内完成",
      category: "completion_acceptance",
      promiseDays: 1,
      materials: [
        { name: "建设工程规划许可证", required: true },
        { name: "施工许可证", required: true },
        { name: "工程竣工验收报告", required: true },
        { name: "消防验收意见书", required: true },
        { name: "规划核实确认书", required: true },
        { name: "环保验收意见", required: true },
        { name: "竣工图纸", required: true },
        { name: "施工单位出具的工程质量保修书", required: true },
      ],
      departments: [
        { department: "自然资源局", stepName: "规划核实", order: 1 },
        { department: "住建局", stepName: "质量验收", order: 2 },
        { department: "消防救援支队", stepName: "消防验收", order: 3 },
        { department: "生态环境局", stepName: "环保验收", order: 4 },
      ],
    },
    {
      code: "BTSL-001",
      name: "企业补贴申领",
      description: "各类惠企补贴政策兑现，精准直达企业",
      category: "subsidy_application",
      promiseDays: 1,
      materials: [
        { name: "营业执照", required: true, description: "复印件加盖公章" },
        { name: "补贴申请表", required: true, description: "在线填写并打印" },
        { name: "纳税证明", required: true, description: "近一年度" },
        { name: "社保缴纳证明", required: true, description: "近三个月" },
        {
          name: "相关资质证书",
          required: false,
          description: "如高新技术企业证书等",
        },
        {
          name: "项目验收报告",
          required: false,
          description: "研发类项目需提供",
        },
      ],
      departments: [
        { department: "经发局", stepName: "材料审核", order: 1 },
        { department: "财政局", stepName: "资金拨付", order: 2 },
      ],
    },
    {
      code: "YDSP-001",
      name: "建设用地审批",
      description: "工业用地使用权出让审批，高效便捷",
      category: "land_approval",
      promiseDays: 1,
      materials: [
        { name: "建设用地申请表", required: true },
        { name: "营业执照", required: true },
        { name: "项目立项批复", required: true },
        { name: "规划选址意见书", required: true },
        { name: "环境影响评价文件", required: true },
        { name: "土地勘测定界图", required: true },
        { name: "投资协议", required: true },
      ],
      departments: [
        { department: "自然资源局", stepName: "用地预审", order: 1 },
        { department: "经发局", stepName: "产业审核", order: 2 },
        { department: "管委会", stepName: "审批发证", order: 3 },
      ],
    },
  ];

  const savedServiceItems: ServiceItem[] = [];
  for (const item of serviceItems) {
    const serviceItem = serviceItemRepo.create(item);
    await serviceItemRepo.save(serviceItem);
    savedServiceItems.push(serviceItem);
    console.log(`Service item created: ${item.code} - ${item.name}`);
  }

  const enterpriseData = [
    {
      name: "丽水华盛科技有限公司",
      creditCode: "91331100MA2E1XXXX1",
      legalPerson: "李建华",
      contactName: "李经理",
      contactPhone: "13900000001",
      address: "丽水经开区成大街1号",
      industry: "电子信息",
      registeredCapital: "5000万元",
      businessScope: "电子产品研发、生产、销售；软件和信息技术服务",
      user: enterpriseUser1,
    },
    {
      name: "浙江绿谷建材股份有限公司",
      creditCode: "91331100MA2E1XXXX2",
      legalPerson: "王建国",
      contactName: "王总",
      contactPhone: "13900000002",
      address: "丽水经开区绿谷大道88号",
      industry: "新型建材",
      registeredCapital: "8000万元",
      businessScope: "新型建筑材料研发、生产、销售",
      user: enterpriseUser2,
    },
    {
      name: "丽水山珍食品有限公司",
      creditCode: "91331100MA2E1XXXX3",
      legalPerson: "陈晓峰",
      contactName: "陈主管",
      contactPhone: "13900000003",
      address: "丽水经开区惠民街66号",
      industry: "食品加工",
      registeredCapital: "1000万元",
      businessScope: "食用菌、笋竹制品加工销售",
      user: enterpriseUser3,
    },
    {
      name: "丽水智能制造装备有限公司",
      creditCode: "91331100MA2E1XXXX4",
      legalPerson: "赵志明",
      contactName: "赵经理",
      contactPhone: "13900000004",
      address: "丽水经开区龙石路28号",
      industry: "高端装备制造",
      registeredCapital: "1.2亿元",
      businessScope: "智能装备研发、制造、销售",
      user: enterpriseUser4,
    },
  ];

  const savedEnterprises: Enterprise[] = [];
  for (const ed of enterpriseData) {
    const ent = enterpriseRepo.create(ed);
    await enterpriseRepo.save(ent);
    savedEnterprises.push(ent);
    console.log(`Enterprise created: ${ed.name}`);
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const addDays = (base: Date, days: number, h = 10, m = 0) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d;
  };

  type AppSeed = {
    status: ApplicationStatus;
    daysAgo: number;
    hoursOffset: number;
    serviceItemIdx: number;
    enterpriseIdx: number;
    userIdx: number;
    currentDepartment?: string;
    currentHandlerName?: string;
    missingMaterials?: string[];
    deadlineDays?: number;
    hasTimeout?: boolean;
    completed?: { hours: number; rating: number };
    rejectReason?: string;
  };

  const hoursFromNow = (h: number) =>
    new Date(now.getTime() + h * 60 * 60 * 1000);

  const appSeeds: AppSeed[] = [
    {
      status: "pending_acceptance",
      daysAgo: 0,
      hoursOffset: 0,
      serviceItemIdx: 0,
      enterpriseIdx: 0,
      userIdx: 0,
      currentDepartment: "综合受理窗口",
      currentHandlerName: "张受理",
      deadlineDays: 2,
    },
    {
      status: "pending_acceptance",
      daysAgo: 0,
      hoursOffset: -2,
      serviceItemIdx: 2,
      enterpriseIdx: 2,
      userIdx: 2,
      currentDepartment: "综合受理窗口",
      currentHandlerName: "张受理",
      deadlineDays: 2,
    },
    {
      status: "material_missing",
      daysAgo: 0,
      hoursOffset: -4,
      serviceItemIdx: 1,
      enterpriseIdx: 1,
      userIdx: 1,
      currentDepartment: "综合受理窗口",
      currentHandlerName: "张受理",
      missingMaterials: ["消防验收意见书", "环保验收意见"],
      deadlineDays: 2,
    },
    {
      status: "material_missing",
      daysAgo: 1,
      hoursOffset: -6,
      serviceItemIdx: 3,
      enterpriseIdx: 3,
      userIdx: 3,
      currentDepartment: "综合受理窗口",
      currentHandlerName: "张受理",
      missingMaterials: ["土地勘测定界图"],
      deadlineDays: 2,
    },
    {
      status: "in_progress",
      daysAgo: 0,
      hoursOffset: -4,
      serviceItemIdx: 0,
      enterpriseIdx: 1,
      userIdx: 1,
      currentDepartment: "市场监管局",
      currentHandlerName: "刘审核",
      deadlineDays: 2,
    },
    {
      status: "in_progress",
      daysAgo: 0,
      hoursOffset: -22,
      serviceItemIdx: 2,
      enterpriseIdx: 0,
      userIdx: 0,
      currentDepartment: "经发局",
      currentHandlerName: "周专员",
      deadlineDays: 1,
    },
    {
      status: "department_review",
      daysAgo: 0,
      hoursOffset: -18,
      serviceItemIdx: 1,
      enterpriseIdx: 2,
      userIdx: 2,
      currentDepartment: "住建局",
      currentHandlerName: "吴工",
      deadlineDays: 1,
    },
    {
      status: "countersign",
      daysAgo: 1,
      hoursOffset: -2,
      serviceItemIdx: 3,
      enterpriseIdx: 0,
      userIdx: 0,
      currentDepartment: "自然资源局",
      currentHandlerName: "郑科长",
      deadlineDays: 2,
    },
    {
      status: "countersign",
      daysAgo: 0,
      hoursOffset: -20,
      serviceItemIdx: 0,
      enterpriseIdx: 3,
      userIdx: 3,
      currentDepartment: "税务局",
      currentHandlerName: "孙税管",
      deadlineDays: 1,
    },
    {
      status: "completed",
      daysAgo: 0,
      hoursOffset: -12,
      serviceItemIdx: 2,
      enterpriseIdx: 1,
      userIdx: 1,
      completed: { hours: 6, rating: 5 },
    },
    {
      status: "completed",
      daysAgo: 1,
      hoursOffset: -10,
      serviceItemIdx: 0,
      enterpriseIdx: 2,
      userIdx: 2,
      completed: { hours: 18, rating: 4 },
    },
    {
      status: "completed",
      daysAgo: 2,
      hoursOffset: -15,
      serviceItemIdx: 1,
      enterpriseIdx: 0,
      userIdx: 0,
      completed: { hours: 22, rating: 5 },
    },
    {
      status: "completed",
      daysAgo: 3,
      hoursOffset: -20,
      serviceItemIdx: 2,
      enterpriseIdx: 3,
      userIdx: 3,
      completed: { hours: 4, rating: 5 },
    },
    {
      status: "completed",
      daysAgo: 4,
      hoursOffset: -8,
      serviceItemIdx: 3,
      enterpriseIdx: 1,
      userIdx: 1,
      completed: { hours: 10, rating: 4 },
    },
    {
      status: "completed",
      daysAgo: 5,
      hoursOffset: -14,
      serviceItemIdx: 0,
      enterpriseIdx: 2,
      userIdx: 2,
      completed: { hours: 8, rating: 5 },
    },
    {
      status: "timeout",
      daysAgo: 3,
      hoursOffset: -30,
      serviceItemIdx: 3,
      enterpriseIdx: 2,
      userIdx: 2,
      currentDepartment: "经发局",
      currentHandlerName: "冯主任",
      deadlineDays: 1,
      hasTimeout: true,
    },
    {
      status: "timeout",
      daysAgo: 4,
      hoursOffset: -36,
      serviceItemIdx: 1,
      enterpriseIdx: 3,
      userIdx: 3,
      currentDepartment: "消防救援支队",
      currentHandlerName: "蒋参谋",
      deadlineDays: 1,
      hasTimeout: true,
    },
    {
      status: "rejected",
      daysAgo: 1,
      hoursOffset: -20,
      serviceItemIdx: 2,
      enterpriseIdx: 0,
      userIdx: 0,
      rejectReason: "纳税证明材料不符合要求，需提供近12个月完整纳税记录",
    },
  ];

  let appIdx = 1;
  const createdApps: Application[] = [];
  const enterpriseUsers = [
    enterpriseUser1,
    enterpriseUser2,
    enterpriseUser3,
    enterpriseUser4,
  ];

  for (const seed of appSeeds) {
    const baseDate = addDays(today, -seed.daysAgo);
    const submittedAt = new Date(
      baseDate.getTime() + seed.hoursOffset * 60 * 60 * 1000,
    );

    let deadline: Date;
    if (seed.deadlineDays !== undefined) {
      deadline = new Date(submittedAt);
      deadline.setDate(deadline.getDate() + seed.deadlineDays);
    } else if (seed.status === "timeout") {
      deadline = new Date(submittedAt);
      deadline.setDate(deadline.getDate() + 1);
    } else {
      deadline = new Date(submittedAt);
      deadline.setDate(
        deadline.getDate() + savedServiceItems[seed.serviceItemIdx].promiseDays,
      );
    }

    let acceptedAt: Date | undefined;
    if (
      [
        "in_progress",
        "department_review",
        "countersign",
        "completed",
        "timeout",
        "rejected",
      ].includes(seed.status)
    ) {
      acceptedAt = new Date(submittedAt.getTime() + 30 * 60 * 1000);
    }

    let completedAt: Date | undefined;
    let actualDurationHours: number | undefined;
    if (seed.status === "completed" && seed.completed) {
      actualDurationHours = seed.completed.hours;
      completedAt = new Date(
        submittedAt.getTime() + seed.completed.hours * 60 * 60 * 1000,
      );
    }
    if (seed.status === "rejected") {
      completedAt = new Date(submittedAt.getTime() + 4 * 60 * 60 * 1000);
    }

    const app = applicationRepo.create({
      applicationNo: genAppNo(submittedAt, appIdx++),
      serviceItem: savedServiceItems[seed.serviceItemIdx],
      enterprise: savedEnterprises[seed.enterpriseIdx],
      applicant: enterpriseUsers[seed.userIdx],
      status: seed.status,
      submittedAt,
      deadline,
      acceptedAt,
      completedAt,
      actualDurationHours,
      currentDepartment: seed.currentDepartment,
      currentHandlerName: seed.currentHandlerName,
      missingMaterials: seed.missingMaterials,
      hasTimeout: seed.hasTimeout || false,
      timeoutCount: seed.hasTimeout ? 1 : 0,
      rejectReason: seed.rejectReason,
      urgencyLevel: seed.status === "timeout" ? "red" : "normal",
    });
    (app as any).createdAt = submittedAt;
    (app as any).updatedAt = completedAt || acceptedAt || submittedAt;

    await applicationRepo.save(app);
    createdApps.push(app);

    const logs: {
      action: LogAction;
      status: ApplicationStatus;
      remark: string;
      delayMin: number;
      fromDept?: string;
      toDept?: string;
      operatorName?: string;
    }[] = [];

    logs.push({
      action: "submit",
      status: "pending_acceptance",
      remark: "企业提交申请",
      delayMin: 0,
      operatorName: savedEnterprises[seed.userIdx].contactName,
    });

    if (seed.status === "material_missing") {
      logs.push({
        action: "material_missing",
        status: "material_missing",
        remark: `需补正材料：${seed.missingMaterials?.join("、")}`,
        delayMin: 60,
        operatorName: "张受理",
      });
    } else if (seed.status === "pending_acceptance") {
    } else if (seed.status === "rejected") {
      logs.push({
        action: "accept",
        status: "in_progress",
        remark: "材料核验通过，已转交办理",
        delayMin: 30,
        operatorName: "张受理",
        toDept: seed.currentDepartment,
      });
      logs.push({
        action: "reject",
        status: "rejected",
        remark: seed.rejectReason || "申请被驳回",
        delayMin: 240,
        operatorName: operator.name,
        fromDept: seed.currentDepartment,
      });
    } else {
      logs.push({
        action: "accept",
        status: "in_progress",
        remark: `材料核验通过，已转交${seed.currentDepartment}办理`,
        delayMin: 30,
        operatorName: "张受理",
        toDept: seed.currentDepartment,
      });

      if (seed.status === "department_review") {
        logs.push({
          action: "transfer",
          status: "department_review",
          remark: `转交至${seed.currentDepartment}审核`,
          delayMin: 120,
          operatorName: operator.name,
          fromDept: "综合受理窗口",
          toDept: seed.currentDepartment,
        });
      } else if (seed.status === "countersign") {
        logs.push({
          action: "countersign",
          status: "countersign",
          remark: `发起会签至${seed.currentDepartment}`,
          delayMin: 180,
          operatorName: operator.name,
          toDept: seed.currentDepartment,
        });
      } else if (seed.status === "completed" && seed.completed) {
        logs.push({
          action: "transfer",
          status: "department_review",
          remark: "转交部门审核",
          delayMin: 60,
          operatorName: operator.name,
          toDept: seed.currentDepartment || "经发局",
        });
        logs.push({
          action: "approve",
          status: "in_progress",
          remark: "部门审核通过",
          delayMin: seed.completed.hours * 60 - 120,
          operatorName: seed.currentHandlerName || operator.name,
          fromDept: seed.currentDepartment,
        });
        logs.push({
          action: "complete",
          status: "completed",
          remark: "事项已办结",
          delayMin: seed.completed.hours * 60,
          operatorName: operator.name,
        });
      } else if (seed.status === "timeout") {
        logs.push({
          action: "transfer",
          status: "department_review",
          remark: `转交至${seed.currentDepartment}`,
          delayMin: 90,
          operatorName: operator.name,
          toDept: seed.currentDepartment,
        });
      } else if (seed.status === "in_progress") {
        logs.push({
          action: "transfer",
          status: "in_progress",
          remark: `部门办理中：${seed.currentDepartment}`,
          delayMin: 90,
          operatorName: operator.name,
          toDept: seed.currentDepartment,
        });
      }
    }

    for (const lg of logs) {
      const logTime = new Date(submittedAt.getTime() + lg.delayMin * 60 * 1000);
      const log = logRepo.create({
        application: app,
        action: lg.action,
        status: getStatusText(lg.status),
        operatorName: lg.operatorName,
        fromDepartment: lg.fromDept,
        toDepartment: lg.toDept,
        remark: lg.remark,
        durationMinutes: lg.delayMin,
      });
      (log as any).createdAt = logTime;
      await logRepo.save(log);
    }

    if (seed.status === "completed" && seed.completed) {
      const evalTime = new Date(
        (completedAt as Date).getTime() + 2 * 60 * 60 * 1000,
      );
      const ev = evalRepo.create({
        application: app,
        evaluator: enterpriseUsers[seed.userIdx],
        overallRating: seed.completed.rating,
        efficiencyRating: seed.completed.rating,
        attitudeRating: seed.completed.rating === 5 ? 5 : 4,
        materialRating: seed.completed.rating,
        comment:
          seed.completed.rating === 5
            ? "办理效率很高，工作人员态度好，一日办结确实做到了！"
            : "整体不错，希望流程还能再简化一些。",
        tags:
          seed.completed.rating === 5
            ? ["高效", "服务好", "一日办结"]
            : ["流程顺畅"],
      });
      (ev as any).createdAt = evalTime;
      await evalRepo.save(ev);

      const evalLog = logRepo.create({
        application: app,
        action: "evaluate",
        status: "已评价",
        operatorName: savedEnterprises[seed.userIdx].contactName,
        remark: `企业评价：${seed.completed.rating}星`,
        durationMinutes: 120,
      });
      (evalLog as any).createdAt = evalTime;
      await logRepo.save(evalLog);
    }

    console.log(`Application created: ${app.applicationNo} (${seed.status})`);
  }

  console.log(`\nSeed data created successfully!`);
  console.log(`  Users: ${await userRepo.count()}`);
  console.log(`  Enterprises: ${await enterpriseRepo.count()}`);
  console.log(`  ServiceItems: ${await serviceItemRepo.count()}`);
  console.log(`  Applications: ${await applicationRepo.count()}`);
  console.log(`  Evaluations: ${await evalRepo.count()}`);
};

if (require.main === module) {
  runSeed().catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  });
}
