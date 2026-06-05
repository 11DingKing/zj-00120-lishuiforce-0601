import 'reflect-metadata';
import { AppDataSource } from './data-source';
import { User } from './entities/User';
import { ServiceItem } from './entities/ServiceItem';
import bcrypt from 'bcryptjs';

const seed = async () => {
  await AppDataSource.initialize();
  console.log('Database connected');

  const userRepo = AppDataSource.getRepository(User);
  const serviceItemRepo = AppDataSource.getRepository(ServiceItem);

  const hashedPassword = await bcrypt.hash('123456', 10);

  const admin = userRepo.create({
    username: 'admin',
    password: hashedPassword,
    name: '系统管理员',
    role: 'admin',
    phone: '13800000000',
    department: '管委会办公室'
  });
  await userRepo.save(admin);
  console.log('Admin user created: admin / 123456');

  const operator = userRepo.create({
    username: 'operator',
    password: hashedPassword,
    name: '张受理',
    role: 'operator',
    phone: '13800000001',
    department: '综合受理窗口'
  });
  await userRepo.save(operator);
  console.log('Operator user created: operator / 123456');

  const enterprise = userRepo.create({
    username: 'enterprise',
    password: hashedPassword,
    name: '李经理',
    role: 'enterprise',
    phone: '13900000001'
  });
  await userRepo.save(enterprise);
  console.log('Enterprise user created: enterprise / 123456');

  const serviceItems: Partial<ServiceItem>[] = [
    {
      code: 'KQYS-001',
      name: '企业跨省迁移',
      description: '企业跨省迁移一站式办理，无需多地跑办，1个工作日内完成',
      category: 'cross_province_migration',
      promiseDays: 1,
      materials: [
        { name: '营业执照正副本', required: true, description: '原件及复印件' },
        { name: '税务登记证', required: true, description: '原件及复印件' },
        { name: '组织机构代码证', required: true, description: '原件及复印件' },
        { name: '迁移申请书', required: true, description: '加盖公章' },
        { name: '股东会决议', required: true, description: '全体股东签字' },
        { name: '新地址租赁合同', required: true, description: '原件及复印件' }
      ],
      departments: [
        { department: '市场监管局', stepName: '工商变更', order: 1 },
        { department: '税务局', stepName: '税务迁移', order: 2 },
        { department: '经发局', stepName: '备案登记', order: 3 }
      ]
    },
    {
      code: 'JGYS-001',
      name: '建设工程竣工验收',
      description: '建设工程竣工联合验收，多部门协同，1个工作日内完成',
      category: 'completion_acceptance',
      promiseDays: 1,
      materials: [
        { name: '建设工程规划许可证', required: true },
        { name: '施工许可证', required: true },
        { name: '工程竣工验收报告', required: true },
        { name: '消防验收意见书', required: true },
        { name: '规划核实确认书', required: true },
        { name: '环保验收意见', required: true },
        { name: '竣工图纸', required: true },
        { name: '施工单位出具的工程质量保修书', required: true }
      ],
      departments: [
        { department: '自然资源局', stepName: '规划核实', order: 1 },
        { department: '住建局', stepName: '质量验收', order: 2 },
        { department: '消防救援支队', stepName: '消防验收', order: 3 },
        { department: '生态环境局', stepName: '环保验收', order: 4 }
      ]
    },
    {
      code: 'BTSL-001',
      name: '企业补贴申领',
      description: '各类惠企补贴政策兑现，精准直达企业',
      category: 'subsidy_application',
      promiseDays: 1,
      materials: [
        { name: '营业执照', required: true, description: '复印件加盖公章' },
        { name: '补贴申请表', required: true, description: '在线填写并打印' },
        { name: '纳税证明', required: true, description: '近一年度' },
        { name: '社保缴纳证明', required: true, description: '近三个月' },
        { name: '相关资质证书', required: false, description: '如高新技术企业证书等' },
        { name: '项目验收报告', required: false, description: '研发类项目需提供' }
      ],
      departments: [
        { department: '经发局', stepName: '材料审核', order: 1 },
        { department: '财政局', stepName: '资金拨付', order: 2 }
      ]
    },
    {
      code: 'YDSP-001',
      name: '建设用地审批',
      description: '工业用地使用权出让审批，高效便捷',
      category: 'land_approval',
      promiseDays: 1,
      materials: [
        { name: '建设用地申请表', required: true },
        { name: '营业执照', required: true },
        { name: '项目立项批复', required: true },
        { name: '规划选址意见书', required: true },
        { name: '环境影响评价文件', required: true },
        { name: '土地勘测定界图', required: true },
        { name: '投资协议', required: true }
      ],
      departments: [
        { department: '自然资源局', stepName: '用地预审', order: 1 },
        { department: '经发局', stepName: '产业审核', order: 2 },
        { department: '管委会', stepName: '审批发证', order: 3 }
      ]
    }
  ];

  for (const item of serviceItems) {
    const serviceItem = serviceItemRepo.create(item);
    await serviceItemRepo.save(serviceItem);
    console.log(`Service item created: ${item.code} - ${item.name}`);
  }

  console.log('Seed data created successfully!');
  process.exit(0);
};

seed().catch(error => {
  console.error('Seed failed:', error);
  process.exit(1);
});
