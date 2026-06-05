import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Application, ApplicationStatus } from '../entities/Application';
import { ApplicationLog, LogAction } from '../entities/ApplicationLog';
import { ServiceItem } from '../entities/ServiceItem';
import { Enterprise } from '../entities/Enterprise';
import { Evaluation } from '../entities/Evaluation';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { generateApplicationNo, updateApplicationUrgency } from '../utils/urgencyCheck';

const router = Router();

const getStatusText = (status: ApplicationStatus): string => {
  const statusMap: Record<ApplicationStatus, string> = {
    draft: '草稿',
    submitted: '已提交',
    pending_acceptance: '待受理',
    material_missing: '材料缺失',
    in_progress: '办理中',
    department_review: '部门审核中',
    countersign: '部门会签中',
    completed: '已办结',
    rejected: '已驳回',
    timeout: '已超时'
  };
  return statusMap[status] || status;
};

router.post('/', authMiddleware(['enterprise']), async (req: AuthRequest, res) => {
  try {
    const { serviceItemId, submittedMaterials } = req.body;
    
    const enterpriseRepo = AppDataSource.getRepository(Enterprise);
    const enterprise = await enterpriseRepo.findOne({
      where: { user: { id: req.user!.id } }
    });

    if (!enterprise) {
      return res.status(400).json({ message: '请先完善企业档案' });
    }

    const serviceItemRepo = AppDataSource.getRepository(ServiceItem);
    const serviceItem = await serviceItemRepo.findOne({ where: { id: serviceItemId } });

    if (!serviceItem) {
      return res.status(404).json({ message: '服务事项不存在' });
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
      status: 'pending_acceptance',
      submittedMaterials,
      submittedAt,
      deadline,
      currentDepartment: '综合受理窗口',
      currentHandlerName: '系统自动分配'
    });

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: 'submit',
      status: getStatusText('pending_acceptance'),
      operatorName: req.user!.name,
      remark: '企业提交申请'
    });
    await logRepo.save(log);

    res.status(201).json(application);
  } catch (error) {
    res.status(500).json({ message: '提交申请失败', error });
  }
});

router.get('/', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const { page = 1, pageSize = 10, status, serviceItemId, keyword } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);

    const query = applicationRepo.createQueryBuilder('a')
      .leftJoinAndSelect('a.serviceItem', 'serviceItem')
      .leftJoinAndSelect('a.enterprise', 'enterprise')
      .where('1=1');

    if (req.user!.role === 'enterprise') {
      query.andWhere('a.applicantId = :userId', { userId: req.user!.id });
    }

    if (status) {
      query.andWhere('a.status = :status', { status });
    }
    if (serviceItemId) {
      query.andWhere('a.serviceItemId = :serviceItemId', { serviceItemId });
    }
    if (keyword) {
      query.andWhere('(a.applicationNo LIKE :keyword OR enterprise.name LIKE :keyword)', { keyword: `%${keyword}%` });
    }

    const [applications, total] = await query
      .skip(skip)
      .take(Number(pageSize))
      .orderBy('a.createdAt', 'DESC')
      .getManyAndCount();

    const updatedApps = applications.map(app => {
      const updated = updateApplicationUrgency(app);
      return {
        ...updated,
        hoursRemaining: Math.round((new Date(updated.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60))
      };
    });

    res.json({ data: updatedApps, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (error) {
    res.status(500).json({ message: '获取申请列表失败', error });
  }
});

router.get('/:id', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem', 'enterprise', 'applicant', 'logs', 'evaluations']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (req.user!.role === 'enterprise' && application.applicant.id !== req.user!.id) {
      return res.status(403).json({ message: '无权查看此申请' });
    }

    const updated = updateApplicationUrgency(application);
    const hoursRemaining = Math.round((new Date(updated.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60));

    const logs = application.logs.sort((a, b) => 
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    const { applicant, ...rest } = updated;
    const { password: _, ...applicantWithoutPassword } = applicant;

    res.json({
      ...rest,
      applicant: applicantWithoutPassword,
      hoursRemaining,
      logs
    });
  } catch (error) {
    res.status(500).json({ message: '获取申请详情失败', error });
  }
});

router.post('/:id/accept', authMiddleware(['operator', 'admin']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (application.status !== 'pending_acceptance' && application.status !== 'material_missing') {
      return res.status(400).json({ message: '当前状态不允许受理' });
    }

    const { department, handlerName } = req.body;

    application.status = 'in_progress';
    application.acceptedAt = new Date();
    application.currentDepartment = department || '经济发展局';
    application.currentHandlerName = handlerName || req.user!.name;
    application.currentHandlerId = req.user!.id;

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: 'accept',
      status: getStatusText('in_progress'),
      operator: req.user!,
      operatorName: req.user!.name,
      toDepartment: application.currentDepartment,
      remark: `材料核验通过，已转交${application.currentDepartment}办理`
    });
    await logRepo.save(log);

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: '受理申请失败', error });
  }
});

router.post('/:id/reject-material', authMiddleware(['operator', 'admin']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (application.status !== 'pending_acceptance') {
      return res.status(400).json({ message: '当前状态不允许退回补正' });
    }

    const { missingMaterials, remark } = req.body;

    application.status = 'material_missing';
    application.missingMaterials = missingMaterials;

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: 'material_missing',
      status: getStatusText('material_missing'),
      operator: req.user!,
      operatorName: req.user!.name,
      remark: remark || `需补正材料：${missingMaterials?.join('、') || '请查看材料清单'}`
    });
    await logRepo.save(log);

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: '退回补正失败', error });
  }
});

router.post('/:id/resubmit-material', authMiddleware(['enterprise']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (application.status !== 'material_missing') {
      return res.status(400).json({ message: '当前状态不允许补正材料' });
    }

    if (application.applicant.id !== req.user!.id) {
      return res.status(403).json({ message: '无权操作此申请' });
    }

    const { submittedMaterials } = req.body;

    application.status = 'pending_acceptance';
    application.submittedMaterials = submittedMaterials;
    application.missingMaterials = undefined;

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: 'material_resubmit',
      status: getStatusText('pending_acceptance'),
      operatorName: req.user!.name,
      remark: '企业已补正材料，重新提交审核'
    });
    await logRepo.save(log);

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: '补正材料失败', error });
  }
});

router.post('/:id/transfer', authMiddleware(['operator', 'admin']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (!['in_progress', 'department_review', 'countersign'].includes(application.status)) {
      return res.status(400).json({ message: '当前状态不允许流转' });
    }

    const { toDepartment, handlerName, isCountersign, remark } = req.body;
    const fromDepartment = application.currentDepartment;

    application.status = isCountersign ? 'countersign' : 'department_review';
    application.currentDepartment = toDepartment;
    application.currentHandlerName = handlerName;

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: isCountersign ? 'countersign' : 'transfer',
      status: getStatusText(application.status),
      operator: req.user!,
      operatorName: req.user!.name,
      fromDepartment,
      toDepartment,
      remark: remark || `${isCountersign ? '发起会签' : '转交'}至${toDepartment}`
    });
    await logRepo.save(log);

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: '流转申请失败', error });
  }
});

router.post('/:id/approve-step', authMiddleware(['operator', 'admin']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem', 'logs']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (!['department_review', 'countersign'].includes(application.status)) {
      return res.status(400).json({ message: '当前状态不允许审核' });
    }

    const { remark } = req.body;
    application.status = 'in_progress';

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: 'approve',
      status: getStatusText('in_progress'),
      operator: req.user!,
      operatorName: req.user!.name,
      fromDepartment: application.currentDepartment,
      remark: remark || `${application.currentDepartment}审核通过`
    });
    await logRepo.save(log);

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: '审核失败', error });
  }
});

router.post('/:id/complete', authMiddleware(['operator', 'admin']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (!['in_progress', 'department_review', 'countersign'].includes(application.status)) {
      return res.status(400).json({ message: '当前状态不允许办结' });
    }

    const { remark } = req.body;
    const completedAt = new Date();

    application.status = 'completed';
    application.completedAt = completedAt;
    
    const durationMs = completedAt.getTime() - new Date(application.submittedAt).getTime();
    application.actualDurationHours = Math.round(durationMs / (1000 * 60 * 60));

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: 'complete',
      status: getStatusText('completed'),
      operator: req.user!,
      operatorName: req.user!.name,
      remark: remark || '事项已办结'
    });
    await logRepo.save(log);

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: '办结失败', error });
  }
});

router.post('/:id/reject', authMiddleware(['operator', 'admin']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) },
      relations: ['serviceItem']
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    const { rejectReason } = req.body;

    application.status = 'rejected';
    application.rejectReason = rejectReason;
    application.completedAt = new Date();

    await applicationRepo.save(application);

    const log = logRepo.create({
      application,
      action: 'reject',
      status: getStatusText('rejected'),
      operator: req.user!,
      operatorName: req.user!.name,
      remark: rejectReason || '申请被驳回'
    });
    await logRepo.save(log);

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: '驳回失败', error });
  }
});

router.post('/:id/evaluate', authMiddleware(['enterprise']), async (req: AuthRequest, res) => {
  try {
    const applicationRepo = AppDataSource.getRepository(Application);
    const logRepo = AppDataSource.getRepository(ApplicationLog);
    const evalRepo = AppDataSource.getRepository(Evaluation);
    
    const application = await applicationRepo.findOne({
      where: { id: Number(req.params.id) }
    });

    if (!application) {
      return res.status(404).json({ message: '申请不存在' });
    }

    if (application.status !== 'completed') {
      return res.status(400).json({ message: '只能对已办结事项进行评价' });
    }

    if (application.applicant.id !== req.user!.id) {
      return res.status(403).json({ message: '无权评价此申请' });
    }

    const { overallRating, efficiencyRating, attitudeRating, materialRating, comment, tags } = req.body;

    const evaluation = evalRepo.create({
      application,
      evaluator: req.user!,
      overallRating,
      efficiencyRating,
      attitudeRating,
      materialRating,
      comment,
      tags
    });

    await evalRepo.save(evaluation);

    const log = logRepo.create({
      application,
      action: 'evaluate',
      status: '已评价',
      operatorName: req.user!.name,
      remark: `企业评价：${overallRating}星`
    });
    await logRepo.save(log);

    res.status(201).json(evaluation);
  } catch (error) {
    res.status(500).json({ message: '评价失败', error });
  }
});

router.get('/:id/evaluation', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const evalRepo = AppDataSource.getRepository(Evaluation);
    const evaluation = await evalRepo.findOne({
      where: { application: { id: Number(req.params.id) } }
    });
    res.json(evaluation || null);
  } catch (error) {
    res.status(500).json({ message: '获取评价失败', error });
  }
});

export default router;
