import { Router } from "express";
import { AppDataSource } from "../data-source";
import { Application, ApplicationStatus } from "../entities/Application";
import { ApplicationLog, LogAction } from "../entities/ApplicationLog";
import { ServiceItem } from "../entities/ServiceItem";
import { Enterprise } from "../entities/Enterprise";
import { Evaluation } from "../entities/Evaluation";
import { CountersignRecord } from "../entities/CountersignRecord";
import { authMiddleware, AuthRequest } from "../middleware/auth";
import {
  generateApplicationNo,
  updateApplicationUrgency,
  checkLackSupplementUrgency,
  checkCountersignUrgency,
} from "../utils/urgencyCheck";

const router = Router();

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

router.post(
  "/",
  authMiddleware(["enterprise"]),
  async (req: AuthRequest, res) => {
    try {
      const { serviceItemId, submittedMaterials } = req.body;

      const enterpriseRepo = AppDataSource.getRepository(Enterprise);
      const enterprise = await enterpriseRepo.findOne({
        where: { user: { id: req.user!.id } },
      });

      if (!enterprise) {
        return res.status(400).json({ message: "请先完善企业档案" });
      }

      const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
      const serviceItem = await serviceItemRepo.findOne({
        where: { id: serviceItemId },
      });

      if (!serviceItem) {
        return res.status(404).json({ message: "服务事项不存在" });
      }

      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);

      const submittedAt = new Date();
      const deadline = new Date(submittedAt);
      deadline.setDate(deadline.getDate() + serviceItem.promiseDays);

      const application = applicationRepo.create({
        applicationNo: generateApplicationNo(),
        serviceItem,
        enterprise,
        applicant: req.user!,
        status: "pending_acceptance",
        submittedMaterials,
        submittedAt,
        deadline,
        currentDepartment: "综合受理窗口",
        currentHandlerName: "系统自动分配",
      });

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: "submit",
        status: getStatusText("pending_acceptance"),
        operatorName: req.user!.name,
        remark: "企业提交申请",
      });
      await logRepo.save(log);

      res.status(201).json(application);
    } catch (error) {
      res.status(500).json({ message: "提交申请失败", error });
    }
  },
);

router.get("/", authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const {
      page = 1,
      pageSize = 10,
      status,
      serviceItemId,
      keyword,
    } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);

    const query = applicationRepo
      .createQueryBuilder("a")
      .leftJoinAndSelect("a.serviceItem", "serviceItem")
      .leftJoinAndSelect("a.enterprise", "enterprise")
      .where("1=1");

    if (req.user!.role === "enterprise") {
      query.andWhere("a.applicantId = :userId", { userId: req.user!.id });
    }

    if (status) {
      query.andWhere("a.status = :status", { status });
    }
    if (serviceItemId) {
      query.andWhere("a.serviceItemId = :serviceItemId", { serviceItemId });
    }
    if (keyword) {
      query.andWhere(
        "(a.applicationNo LIKE :keyword OR enterprise.name LIKE :keyword)",
        { keyword: `%${keyword}%` },
      );
    }

    const [applications, total] = await query
      .skip(skip)
      .take(Number(pageSize))
      .orderBy("a.createdAt", "DESC")
      .getManyAndCount();

    const updatedApps = await Promise.all(
      applications.map(async (app) => {
        const updated = updateApplicationUrgency(app);
        await applicationRepo.save(updated);
        return {
          ...updated,
          hoursRemaining: Math.round(
            (new Date(updated.deadline).getTime() - new Date().getTime()) /
              (1000 * 60 * 60),
          ),
        };
      }),
    );

    res.json({
      data: updatedApps,
      total,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  } catch (error) {
    res.status(500).json({ message: "获取申请列表失败", error });
  }
});

router.get("/:id", authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const countersignRepo = AppDataSource.getRepository(CountersignRecord);
    let application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: [
        "serviceItem",
        "enterprise",
        "applicant",
        "logs",
        "evaluations",
      ],
    });

    if (!application) {
      return res.status(404).json({ message: "申请不存在" });
    }

    if (
      req.user!.role === "enterprise" &&
      application.applicant.id !== req.user!.id
    ) {
      return res.status(403).json({ message: "无权查看此申请" });
    }

    let updated = updateApplicationUrgency(application);
    updated = checkLackSupplementUrgency(updated);
    await applicationRepo.save(updated);

    const countersignRecords = await countersignRepo.find({
      where: { application: { id: updated.id } },
      order: { createdAt: "ASC" },
    });
    const checkedRecords = countersignRecords.map((r) =>
      checkCountersignUrgency(r),
    );
    await countersignRepo.save(checkedRecords);

    const hoursRemaining = Math.round(
      (new Date(updated.deadline).getTime() - new Date().getTime()) /
        (1000 * 60 * 60),
    );

    const logs = application.logs.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

    const { applicant, ...rest } = updated;
    const { password: _, ...applicantWithoutPassword } = applicant;

    res.json({
      ...rest,
      applicant: applicantWithoutPassword,
      hoursRemaining,
      logs,
      countersignRecords: checkedRecords,
    });
  } catch (error) {
    res.status(500).json({ message: "获取申请详情失败", error });
  }
});

router.post(
  "/:id/accept",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (
        application.status !== "pending_acceptance" &&
        application.status !== "material_missing" &&
        application.status !== "lack_accepted"
      ) {
        return res.status(400).json({ message: "当前状态不允许受理" });
      }

      const {
        department,
        handlerName,
        isLackAccepted,
        lackMaterials,
        lackSupplementDays,
      } = req.body;

      if (isLackAccepted) {
        const supplementDays =
          lackSupplementDays ?? application.serviceItem.lackSupplementDays ?? 3;
        const deadline = new Date();
        deadline.setDate(deadline.getDate() + supplementDays);

        application.status = "lack_accepted";
        application.isLackAccepted = true;
        application.acceptedAt = new Date();
        application.lackMaterials =
          lackMaterials?.map((name: string) => ({
            name,
            deadline,
            supplemented: false,
          })) || [];
        application.lackSupplementDeadline = deadline;
        application.currentDepartment = department || "经济发展局";
        application.currentHandlerName = handlerName || req.user!.name;
        application.currentHandlerId = req.user!.id;

        await applicationRepo.save(application);

        const log = logRepo.create({
          application,
          action: "lack_accept",
          status: getStatusText("lack_accepted"),
          operator: req.user!,
          operatorName: req.user!.name,
          toDepartment: application.currentDepartment,
          remark: `容缺受理，需补交：${lackMaterials?.join("、") || "无"}，补交期限：${deadline.toLocaleDateString()}，已转交${application.currentDepartment}办理`,
        });
        await logRepo.save(log);
      } else {
        application.status = "in_progress";
        application.acceptedAt = new Date();
        application.currentDepartment = department || "经济发展局";
        application.currentHandlerName = handlerName || req.user!.name;
        application.currentHandlerId = req.user!.id;

        await applicationRepo.save(application);

        const log = logRepo.create({
          application,
          action: "accept",
          status: getStatusText("in_progress"),
          operator: req.user!,
          operatorName: req.user!.name,
          toDepartment: application.currentDepartment,
          remark: `材料核验通过，已转交${application.currentDepartment}办理`,
        });
        await logRepo.save(log);
      }

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "受理申请失败", error });
    }
  },
);

router.post(
  "/:id/reject-material",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (application.status !== "pending_acceptance") {
        return res.status(400).json({ message: "当前状态不允许退回补正" });
      }

      const { missingMaterials, remark } = req.body;

      application.status = "material_missing";
      application.missingMaterials = missingMaterials;

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: "material_missing",
        status: getStatusText("material_missing"),
        operator: req.user!,
        operatorName: req.user!.name,
        remark:
          remark ||
          `需补正材料：${missingMaterials?.join("、") || "请查看材料清单"}`,
      });
      await logRepo.save(log);

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "退回补正失败", error });
    }
  },
);

router.post(
  "/:id/resubmit-material",
  authMiddleware(["enterprise"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem", "applicant"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (application.status !== "material_missing") {
        return res.status(400).json({ message: "当前状态不允许补正材料" });
      }

      if (application.applicant.id !== req.user!.id) {
        return res.status(403).json({ message: "无权操作此申请" });
      }

      const { submittedMaterials } = req.body;

      application.status = "pending_acceptance";
      application.submittedMaterials = submittedMaterials;
      application.missingMaterials = undefined;

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: "material_resubmit",
        status: getStatusText("pending_acceptance"),
        operatorName: req.user!.name,
        remark: "企业已补正材料，重新提交审核",
      });
      await logRepo.save(log);

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "补正材料失败", error });
    }
  },
);

router.post(
  "/:id/transfer",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (
        !["in_progress", "department_review", "countersign"].includes(
          application.status,
        )
      ) {
        return res.status(400).json({ message: "当前状态不允许流转" });
      }

      const { toDepartment, handlerName, isCountersign, remark } = req.body;
      const fromDepartment = application.currentDepartment;

      application.status = isCountersign ? "countersign" : "department_review";
      application.currentDepartment = toDepartment;
      application.currentHandlerName = handlerName;

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: isCountersign ? "countersign" : "transfer",
        status: getStatusText(application.status),
        operator: req.user!,
        operatorName: req.user!.name,
        fromDepartment,
        toDepartment,
        remark:
          remark || `${isCountersign ? "发起会签" : "转交"}至${toDepartment}`,
      });
      await logRepo.save(log);

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "流转申请失败", error });
    }
  },
);

router.post(
  "/:id/approve-step",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem", "logs"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (!["department_review", "countersign"].includes(application.status)) {
        return res.status(400).json({ message: "当前状态不允许审核" });
      }

      const { remark } = req.body;
      application.status = "in_progress";

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: "approve",
        status: getStatusText("in_progress"),
        operator: req.user!,
        operatorName: req.user!.name,
        fromDepartment: application.currentDepartment,
        remark: remark || `${application.currentDepartment}审核通过`,
      });
      await logRepo.save(log);

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "审核失败", error });
    }
  },
);

router.post(
  "/:id/complete",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (
        !["in_progress", "department_review", "countersign"].includes(
          application.status,
        )
      ) {
        return res.status(400).json({ message: "当前状态不允许办结" });
      }

      const { remark } = req.body;
      const completedAt = new Date();

      application.status = "completed";
      application.completedAt = completedAt;

      const durationMs =
        completedAt.getTime() - new Date(application.submittedAt).getTime();
      application.actualDurationHours = Math.round(
        durationMs / (1000 * 60 * 60),
      );

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: "complete",
        status: getStatusText("completed"),
        operator: req.user!,
        operatorName: req.user!.name,
        remark: remark || "事项已办结",
      });
      await logRepo.save(log);

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "办结失败", error });
    }
  },
);

router.post(
  "/:id/reject",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      const { rejectReason } = req.body;

      application.status = "rejected";
      application.rejectReason = rejectReason;
      application.completedAt = new Date();

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: "reject",
        status: getStatusText("rejected"),
        operator: req.user!,
        operatorName: req.user!.name,
        remark: rejectReason || "申请被驳回",
      });
      await logRepo.save(log);

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "驳回失败", error });
    }
  },
);

router.post(
  "/:id/evaluate",
  authMiddleware(["enterprise"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const evalRepo = AppDataSource.getRepository(Evaluation);

      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["applicant"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (application.status !== "completed") {
        return res.status(400).json({ message: "只能对已办结事项进行评价" });
      }

      if (application.applicant.id !== req.user!.id) {
        return res.status(403).json({ message: "无权评价此申请" });
      }

      const {
        overallRating,
        efficiencyRating,
        attitudeRating,
        materialRating,
        comment,
        tags,
      } = req.body;

      const evaluation = evalRepo.create({
        application,
        evaluator: req.user!,
        overallRating,
        efficiencyRating,
        attitudeRating,
        materialRating,
        comment,
        tags,
      });

      await evalRepo.save(evaluation);

      const log = logRepo.create({
        application,
        action: "evaluate",
        status: "已评价",
        operatorName: req.user!.name,
        remark: `企业评价：${overallRating}星`,
      });
      await logRepo.save(log);

      res.status(201).json(evaluation);
    } catch (error) {
      res.status(500).json({ message: "评价失败", error });
    }
  },
);

router.get(
  "/:id/evaluation",
  authMiddleware(),
  async (req: AuthRequest, res) => {
    try {
      const evalRepo = AppDataSource.getRepository(Evaluation);
      const evaluation = await evalRepo.findOne({
        where: { application: { id: Number(req.params.id) } },
      });
      res.json(evaluation || null);
    } catch (error) {
      res.status(500).json({ message: "获取评价失败", error });
    }
  },
);

router.post(
  "/:id/supplement-lack-material",
  authMiddleware(["enterprise"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem", "applicant"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (application.status !== "lack_accepted") {
        return res.status(400).json({ message: "当前状态不允许补交材料" });
      }

      if (application.applicant.id !== req.user!.id) {
        return res.status(403).json({ message: "无权操作此申请" });
      }

      const { materialName, fileName } = req.body;

      if (!application.lackMaterials) {
        return res.status(400).json({ message: "无需补交材料" });
      }

      const lackIndex = application.lackMaterials.findIndex(
        (m) => m.name === materialName,
      );
      if (lackIndex === -1) {
        return res.status(400).json({ message: "该材料不在补交清单中" });
      }

      application.lackMaterials[lackIndex].supplemented = true;
      application.lackMaterials[lackIndex].supplementedAt = new Date();

      if (fileName && application.submittedMaterials) {
        application.submittedMaterials.push({
          name: materialName,
          fileName,
          uploadedAt: new Date(),
        });
      }

      const allSupplemented = application.lackMaterials.every(
        (m) => m.supplemented,
      );
      if (allSupplemented) {
        application.status = "in_progress";
      }

      await applicationRepo.save(application);

      const log = logRepo.create({
        application,
        action: "lack_supplement",
        status: getStatusText(application.status as ApplicationStatus),
        operatorName: req.user!.name,
        remark: `补交材料：${materialName}${allSupplemented ? "，容缺材料已全部补齐" : ""}`,
      });
      await logRepo.save(log);

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: "补交材料失败", error });
    }
  },
);

router.post(
  "/:id/start-parallel-countersign",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const countersignRepo = AppDataSource.getRepository(CountersignRecord);
      const logRepo = AppDataSource.getRepository(ApplicationLog);
      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
        relations: ["serviceItem"],
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (
        ![
          "in_progress",
          "department_review",
          "countersign",
          "lack_accepted",
        ].includes(application.status)
      ) {
        return res.status(400).json({ message: "当前状态不允许发起并联会签" });
      }

      const { departments, deadlineDays = 2, remark } = req.body;

      if (!departments || departments.length === 0) {
        return res.status(400).json({ message: "请选择会签部门" });
      }

      application.status = "parallel_countersign";
      application.currentDepartment = "并联会签中";
      application.currentHandlerName = "多部门并行办理";

      await applicationRepo.save(application);

      const deadline = new Date();
      deadline.setDate(deadline.getDate() + deadlineDays);

      const records = departments.map(
        (dept: { department: string; handlerName?: string }) => {
          return countersignRepo.create({
            application,
            department: dept.department,
            handlerName: dept.handlerName,
            status: "pending",
            deadline,
          });
        },
      );
      await countersignRepo.save(records);

      const log = logRepo.create({
        application,
        action: "parallel_countersign_start",
        status: getStatusText("parallel_countersign"),
        operator: req.user!,
        operatorName: req.user!.name,
        remark:
          remark ||
          `发起并联会签：${departments.map((d: any) => d.department).join("、")}，会签期限：${deadline.toLocaleDateString()}`,
      });
      await logRepo.save(log);

      res.json({ application, countersignRecords: records });
    } catch (error) {
      res.status(500).json({ message: "发起并联会签失败", error });
    }
  },
);

router.post(
  "/:id/approve-parallel-countersign/:recordId",
  authMiddleware(["operator", "admin"]),
  async (req: AuthRequest, res) => {
    try {
      const applicationRepo = AppDataSource.getRepository(Application);
      const countersignRepo = AppDataSource.getRepository(CountersignRecord);
      const logRepo = AppDataSource.getRepository(ApplicationLog);

      const application = await applicationRepo.findOne({
        where: { id: Number(req.params.id) },
      });

      if (!application) {
        return res.status(404).json({ message: "申请不存在" });
      }

      if (application.status !== "parallel_countersign") {
        return res.status(400).json({ message: "当前状态不允许会签审批" });
      }

      const record = await countersignRepo.findOne({
        where: {
          id: Number(req.params.recordId),
          application: { id: application.id },
        },
      });

      if (!record) {
        return res.status(404).json({ message: "会签记录不存在" });
      }

      if (record.status !== "pending") {
        return res.status(400).json({ message: "该会签已处理" });
      }

      const { approved, opinion } = req.body;

      record.status = approved ? "approved" : "rejected";
      record.opinion = opinion;
      record.handlerId = req.user!.id;
      record.handlerName = req.user!.name;
      record.handledAt = new Date();

      await countersignRepo.save(record);

      const log = logRepo.create({
        application,
        action: approved ? "countersign_approve" : "countersign_reject",
        status: getStatusText("parallel_countersign"),
        operator: req.user!,
        operatorName: req.user!.name,
        fromDepartment: record.department,
        remark: `${record.department}${approved ? "同意" : "驳回"}会签${opinion ? `，意见：${opinion}` : ""}`,
      });
      await logRepo.save(log);

      const allRecords = await countersignRepo.find({
        where: { application: { id: application.id } },
      });

      const rejectedRecord = allRecords.find((r) => r.status === "rejected");
      const pendingRecords = allRecords.filter((r) => r.status === "pending");
      const allApproved = allRecords.every((r) => r.status === "approved");

      if (rejectedRecord) {
        application.status = "department_review";
        application.currentDepartment = "综合受理窗口";
        application.currentHandlerName = "系统自动分配";
        await applicationRepo.save(application);

        const rejectLog = logRepo.create({
          application,
          action: "countersign_reject",
          status: getStatusText("department_review"),
          operatorName: "系统",
          remark: `并联会签被${rejectedRecord.department}驳回，已退回受理窗口`,
        });
        await logRepo.save(rejectLog);
      } else if (allApproved) {
        application.status = "in_progress";
        application.currentDepartment = "综合受理窗口";
        application.currentHandlerName = "系统自动分配";
        await applicationRepo.save(application);

        const completeLog = logRepo.create({
          application,
          action: "approve",
          status: getStatusText("in_progress"),
          operatorName: "系统",
          remark: "并联会签全部通过，已回到办理流程",
        });
        await logRepo.save(completeLog);
      }

      res.json({ application, record, pendingCount: pendingRecords.length });
    } catch (error) {
      res.status(500).json({ message: "会签审批失败", error });
    }
  },
);

export default router;
