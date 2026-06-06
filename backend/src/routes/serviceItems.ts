import { Router } from "express";
import { AppDataSource } from "../data-source";
import { ServiceItem } from "../entities/ServiceItem";
import { authMiddleware, AuthRequest } from "../middleware/auth";

const router = Router();

router.get("/", authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
    const { category, enabled } = req.query;

    const query = serviceItemRepo.createQueryBuilder("s").where("1=1");

    if (category) {
      query.andWhere("s.category = :category", { category });
    }
    if (enabled !== undefined) {
      query.andWhere("s.enabled = :enabled", { enabled: enabled === "true" });
    }

    const items = await query.orderBy("s.createdAt", "DESC").getMany();
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: "获取服务事项失败", error });
  }
});

router.get("/:id", authMiddleware(), async (req, res) => {
  try {
    const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
    const item = await serviceItemRepo.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!item) {
      return res.status(404).json({ message: "服务事项不存在" });
    }

    res.json(item);
  } catch (error) {
    res.status(500).json({ message: "获取服务事项失败", error });
  }
});

router.post("/", authMiddleware(["admin"]), async (req, res) => {
  try {
    const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
    const {
      code,
      name,
      description,
      category,
      promiseDays,
      materials,
      departments,
      approvalMode,
      lackSupplementDays,
    } = req.body;

    const existing = await serviceItemRepo.findOne({ where: { code } });
    if (existing) {
      return res.status(400).json({ message: "事项编码已存在" });
    }

    const item = serviceItemRepo.create({
      code,
      name,
      description,
      category,
      promiseDays,
      materials,
      departments,
      approvalMode: approvalMode || "serial",
      lackSupplementDays: lackSupplementDays ?? 3,
    });

    await serviceItemRepo.save(item);
    res.status(201).json(item);
  } catch (error) {
    res.status(500).json({ message: "创建服务事项失败", error });
  }
});

router.put("/:id", authMiddleware(["admin"]), async (req, res) => {
  try {
    const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
    const item = await serviceItemRepo.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!item) {
      return res.status(404).json({ message: "服务事项不存在" });
    }

    const {
      code,
      name,
      description,
      category,
      promiseDays,
      materials,
      departments,
      enabled,
      approvalMode,
      lackSupplementDays,
    } = req.body;
    Object.assign(item, {
      code,
      name,
      description,
      category,
      promiseDays,
      materials,
      departments,
      enabled,
      approvalMode,
      lackSupplementDays,
    });

    await serviceItemRepo.save(item);
    res.json(item);
  } catch (error) {
    res.status(500).json({ message: "更新服务事项失败", error });
  }
});

router.delete("/:id", authMiddleware(["admin"]), async (req, res) => {
  try {
    const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
    const result = await serviceItemRepo.delete(req.params.id);

    if (result.affected === 0) {
      return res.status(404).json({ message: "服务事项不存在" });
    }

    res.json({ message: "删除成功" });
  } catch (error) {
    res.status(500).json({ message: "删除服务事项失败", error });
  }
});

export default router;
