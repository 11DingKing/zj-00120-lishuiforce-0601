import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Enterprise } from '../entities/Enterprise';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/profile', authMiddleware(['enterprise']), async (req: AuthRequest, res) => {
  try {
    const enterpriseRepo = AppDataSource.getRepository(Enterprise);
    const { name, creditCode, legalPerson, contactName, contactPhone, address, industry, registeredCapital, businessScope } = req.body;

    const existing = await enterpriseRepo.findOne({
      where: { user: { id: req.user!.id } },
      relations: ['user']
    });

    if (existing) {
      return res.status(400).json({ message: '企业档案已存在' });
    }

    const enterprise = enterpriseRepo.create({
      name,
      creditCode,
      legalPerson,
      contactName,
      contactPhone,
      address,
      industry,
      registeredCapital,
      businessScope,
      user: req.user!
    });

    await enterpriseRepo.save(enterprise);
    res.status(201).json(enterprise);
  } catch (error) {
    res.status(500).json({ message: '创建企业档案失败', error });
  }
});

router.get('/profile', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const enterpriseRepo = AppDataSource.getRepository(Enterprise);
    const enterprise = await enterpriseRepo.findOne({
      where: { user: { id: req.user!.id } },
      relations: ['user']
    });

    if (!enterprise) {
      return res.status(404).json({ message: '企业档案不存在' });
    }

    const { user, ...enterpriseWithoutUser } = enterprise;
    res.json(enterpriseWithoutUser);
  } catch (error) {
    res.status(500).json({ message: '获取企业档案失败', error });
  }
});

router.put('/profile', authMiddleware(['enterprise']), async (req: AuthRequest, res) => {
  try {
    const enterpriseRepo = AppDataSource.getRepository(Enterprise);
    const enterprise = await enterpriseRepo.findOne({
      where: { user: { id: req.user!.id } }
    });

    if (!enterprise) {
      return res.status(404).json({ message: '企业档案不存在' });
    }

    const { name, creditCode, legalPerson, contactName, contactPhone, address, industry, registeredCapital, businessScope } = req.body;
    Object.assign(enterprise, { name, creditCode, legalPerson, contactName, contactPhone, address, industry, registeredCapital, businessScope });

    await enterpriseRepo.save(enterprise);
    res.json(enterprise);
  } catch (error) {
    res.status(500).json({ message: '更新企业档案失败', error });
  }
});

router.get('/', authMiddleware(['operator', 'admin']), async (req, res) => {
  try {
    const enterpriseRepo = AppDataSource.getRepository(Enterprise);
    const { page = 1, pageSize = 10, keyword } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);

    const query = enterpriseRepo.createQueryBuilder('e')
      .leftJoinAndSelect('e.user', 'user')
      .where('1=1');

    if (keyword) {
      query.andWhere('(e.name LIKE :keyword OR e.creditCode LIKE :keyword)', { keyword: `%${keyword}%` });
    }

    const [enterprises, total] = await query
      .skip(skip)
      .take(Number(pageSize))
      .orderBy('e.createdAt', 'DESC')
      .getManyAndCount();

    const result = enterprises.map(e => {
      const { user, ...rest } = e;
      return { ...rest, userName: user?.name, phone: user?.phone };
    });

    res.json({ data: result, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (error) {
    res.status(500).json({ message: '获取企业列表失败', error });
  }
});

export default router;
