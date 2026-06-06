import { Router } from "express";
import { AppDataSource } from "../data-source";
import { Application } from "../entities/Application";
import { ServiceItem } from "../entities/ServiceItem";
import { Evaluation } from "../entities/Evaluation";
import { Enterprise } from "../entities/Enterprise";
import { CountersignRecord } from "../entities/CountersignRecord";
import { authMiddleware } from "../middleware/auth";
import { updateApplicationUrgency } from "../utils/urgencyCheck";

const router = Router();

router.get("/dashboard", authMiddleware(), async (req, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
    const enterpriseRepo = AppDataSource.getRepository(Enterprise);
    const evalRepo = AppDataSource.getRepository(Evaluation);

    const [totalApplications, totalEnterprises, totalServiceItems] =
      await Promise.all([
        applicationRepo.count(),
        enterpriseRepo.count(),
        serviceItemRepo.count(),
      ]);

    const statusCounts = await applicationRepo
      .createQueryBuilder("a")
      .select("a.status, COUNT(*) as count")
      .groupBy("a.status")
      .getRawMany();

    const statusMap: Record<string, number> = {};
    statusCounts.forEach((item: { status: string; count: number }) => {
      statusMap[item.status] = Number(item.count);
    });

    const categoryCounts = await applicationRepo
      .createQueryBuilder("a")
      .leftJoin("a.serviceItem", "s")
      .select("s.category, COUNT(*) as count")
      .groupBy("s.category")
      .getRawMany();

    const categoryMap: Record<string, number> = {};
    categoryCounts.forEach((item: { category: string; count: number }) => {
      categoryMap[item.category] = Number(item.count);
    });

    const completedApps = await applicationRepo.find({
      where: { status: "completed" },
      select: ["actualDurationHours", "deadline", "completedAt"],
    });

    const avgDuration =
      completedApps.length > 0
        ? Math.round(
            completedApps.reduce(
              (sum, app) => sum + (app.actualDurationHours || 0),
              0,
            ) / completedApps.length,
          )
        : 0;

    const oneDayCompleteCount = completedApps.filter(
      (app) => app.actualDurationHours && app.actualDurationHours <= 24,
    ).length;

    const oneDayRate =
      completedApps.length > 0
        ? Math.round((oneDayCompleteCount / completedApps.length) * 100)
        : 0;

    const allApps = await applicationRepo.find();
    const activeStatuses = [
      "pending_acceptance",
      "material_missing",
      "in_progress",
      "department_review",
      "countersign",
    ];
    const activeApps = allApps.filter((app) =>
      activeStatuses.includes(app.status),
    );
    const updatedApps = await Promise.all(
      activeApps.map(async (app) => {
        const updated = updateApplicationUrgency(app);
        await applicationRepo.save(updated);
        return updated;
      }),
    );

    const yellowCount = updatedApps.filter(
      (app) => app.urgencyLevel === "yellow",
    ).length;
    const redCount = updatedApps.filter(
      (app) => app.urgencyLevel === "red",
    ).length;
    const timeoutCount = updatedApps.filter((app) => app.hasTimeout).length;

    const evaluations = await evalRepo.find({ select: ["overallRating"] });
    const avgRating =
      evaluations.length > 0
        ? (
            evaluations.reduce((sum, e) => sum + e.overallRating, 0) /
            evaluations.length
          ).toFixed(1)
        : "0";

    const recentApps = await applicationRepo
      .createQueryBuilder("a")
      .leftJoinAndSelect("a.serviceItem", "serviceItem")
      .leftJoinAndSelect("a.enterprise", "enterprise")
      .orderBy("a.createdAt", "DESC")
      .limit(8)
      .getMany();

    const updatedRecent = await Promise.all(
      recentApps.map(async (app) => {
        const updated = updateApplicationUrgency(app);
        await applicationRepo.save(updated);
        return {
          id: updated.id,
          applicationNo: updated.applicationNo,
          serviceItemName: updated.serviceItem?.name,
          enterpriseName: updated.enterprise?.name,
          status: updated.status,
          urgencyLevel: updated.urgencyLevel,
          createdAt: updated.createdAt,
        };
      }),
    );

    const allAppsForStats = await applicationRepo.find({
      select: [
        "id",
        "isLackAccepted",
        "lackMaterials",
        "status",
        "submittedAt",
        "completedAt",
        "actualDurationHours",
      ],
    });
    const lackAcceptedCount = allAppsForStats.filter(
      (a) => a.isLackAccepted,
    ).length;
    const lackAcceptanceRate =
      totalApplications > 0
        ? Math.round((lackAcceptedCount / totalApplications) * 100)
        : 0;

    let supplementFulfillmentRate = 0;
    const lackApps = allAppsForStats.filter(
      (a) => a.isLackAccepted && a.lackMaterials && a.lackMaterials.length > 0,
    );
    if (lackApps.length > 0) {
      const fulfilledApps = lackApps.filter((app) => {
        const allSupplemented = (app.lackMaterials || []).every(
          (m) => m.supplemented,
        );
        return allSupplemented;
      }).length;
      supplementFulfillmentRate = Math.round(
        (fulfilledApps / lackApps.length) * 100,
      );
    }

    const countersignRepo = AppDataSource.getRepository(CountersignRecord);
    const parallelApps = await applicationRepo
      .createQueryBuilder("a")
      .leftJoinAndSelect("a.serviceItem", "s")
      .where("s.approvalMode = :mode", { mode: "parallel" })
      .andWhere("a.status = :status", { status: "completed" })
      .getMany();

    let parallelAvgSpeedupHours = 0;
    if (parallelApps.length > 0) {
      const serialItems = await applicationRepo
        .createQueryBuilder("a")
        .leftJoinAndSelect("a.serviceItem", "s")
        .where("s.approvalMode = :mode", { mode: "serial" })
        .andWhere("a.status = :status", { status: "completed" })
        .andWhere("s.category IN (:...categories)", {
          categories: parallelApps
            .map((a) => a.serviceItem?.category)
            .filter(Boolean),
        })
        .getMany();

      const serialAvg =
        serialItems.length > 0
          ? serialItems.reduce(
              (sum, a) => sum + (a.actualDurationHours || 0),
              0,
            ) / serialItems.length
          : 0;
      const parallelAvg =
        parallelApps.reduce((sum, a) => sum + (a.actualDurationHours || 0), 0) /
        parallelApps.length;

      parallelAvgSpeedupHours =
        serialAvg > 0
          ? Math.round(serialAvg - parallelAvg)
          : Math.round(parallelAvg * 0.3);
      if (parallelAvgSpeedupHours < 0) parallelAvgSpeedupHours = 0;
    }

    res.json({
      summary: {
        totalApplications,
        totalEnterprises,
        totalServiceItems,
        avgDurationHours: avgDuration,
        oneDayRate,
        avgRating,
        yellowCount,
        redCount,
        timeoutCount,
        lackAcceptanceRate,
        lackAcceptedCount,
        supplementFulfillmentRate,
        parallelAvgSpeedupHours,
      },
      statusCounts: statusMap,
      categoryCounts: categoryMap,
      recentApplications: updatedRecent,
    });
  } catch (error) {
    res.status(500).json({ message: "获取统计数据失败", error });
  }
});

router.get("/trend", authMiddleware(), async (req, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const { days = 30 } = req.query;

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - Number(days));

    const dailyData = await applicationRepo
      .createQueryBuilder("a")
      .select("DATE(a.createdAt) as date, COUNT(*) as count")
      .where("a.createdAt >= :startDate", { startDate })
      .groupBy("DATE(a.createdAt)")
      .orderBy("date", "ASC")
      .getRawMany();

    const dateMap: Record<string, number> = {};
    dailyData.forEach((item: { date: string; count: number }) => {
      dateMap[item.date] = Number(item.count);
    });

    const result: { date: string; count: number }[] = [];
    for (
      let d = new Date(startDate);
      d <= endDate;
      d.setDate(d.getDate() + 1)
    ) {
      const dateStr = d.toISOString().split("T")[0];
      result.push({ date: dateStr, count: dateMap[dateStr] || 0 });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "获取趋势数据失败", error });
  }
});

export default router;
