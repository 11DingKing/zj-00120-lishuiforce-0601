export type UserRole = 'enterprise' | 'operator' | 'admin';

export interface User {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  phone: string;
  department?: string;
  enterprise?: Enterprise;
  createdAt: string;
  updatedAt: string;
}

export interface Enterprise {
  id: number;
  name: string;
  creditCode: string;
  legalPerson: string;
  contactName: string;
  contactPhone: string;
  address: string;
  industry?: string;
  registeredCapital?: string;
  businessScope?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MaterialItem {
  name: string;
  required: boolean;
  description?: string;
}

export interface DepartmentStep {
  department: string;
  stepName: string;
  order: number;
}

export interface ServiceItem {
  id: number;
  code: string;
  name: string;
  description: string;
  category: 'cross_province_migration' | 'completion_acceptance' | 'subsidy_application' | 'land_approval';
  promiseDays: number;
  materials: MaterialItem[];
  departments?: DepartmentStep[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'pending_acceptance'
  | 'material_missing'
  | 'in_progress'
  | 'department_review'
  | 'countersign'
  | 'completed'
  | 'rejected'
  | 'timeout';

export type UrgencyLevel = 'normal' | 'yellow' | 'red';

export type LogAction =
  | 'submit'
  | 'accept'
  | 'material_missing'
  | 'material_resubmit'
  | 'transfer'
  | 'countersign'
  | 'approve'
  | 'reject'
  | 'complete'
  | 'evaluate'
  | 'note';

export interface ApplicationLog {
  id: number;
  action: LogAction;
  status: string;
  operatorName?: string;
  fromDepartment?: string;
  toDepartment?: string;
  remark?: string;
  durationMinutes: number;
  createdAt: string;
}

export interface Application {
  id: number;
  applicationNo: string;
  serviceItem: ServiceItem;
  enterprise: Enterprise;
  applicant: User;
  status: ApplicationStatus;
  submittedMaterials?: { name: string; fileName: string; uploadedAt: string }[];
  missingMaterials?: string[];
  currentDepartment?: string;
  currentHandlerName?: string;
  submittedAt: string;
  deadline: string;
  urgencyLevel: UrgencyLevel;
  hasTimeout: boolean;
  timeoutCount: number;
  acceptedAt?: string;
  completedAt?: string;
  rejectReason?: string;
  actualDurationHours?: number;
  hoursRemaining?: number;
  logs?: ApplicationLog[];
  createdAt: string;
  updatedAt: string;
}

export interface Evaluation {
  id: number;
  overallRating: number;
  efficiencyRating?: number;
  attitudeRating?: number;
  materialRating?: number;
  comment?: string;
  tags?: string[];
  createdAt: string;
}

export interface DashboardStats {
  summary: {
    totalApplications: number;
    totalEnterprises: number;
    totalServiceItems: number;
    avgDurationHours: number;
    oneDayRate: number;
    avgRating: string;
    yellowCount: number;
    redCount: number;
    timeoutCount: number;
  };
  statusCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
  recentApplications: Application[];
}

export const statusTextMap: Record<ApplicationStatus, string> = {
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

export const statusColorMap: Record<ApplicationStatus, string> = {
  draft: 'default',
  submitted: 'processing',
  pending_acceptance: 'warning',
  material_missing: 'warning',
  in_progress: 'processing',
  department_review: 'processing',
  countersign: 'processing',
  completed: 'success',
  rejected: 'error',
  timeout: 'error'
};

export const categoryTextMap: Record<string, string> = {
  cross_province_migration: '跨省迁移',
  completion_acceptance: '竣工验收',
  subsidy_application: '补贴申领',
  land_approval: '用地审批'
};

export const categoryColorMap: Record<string, string> = {
  cross_province_migration: 'blue',
  completion_acceptance: 'green',
  subsidy_application: 'orange',
  land_approval: 'purple'
};

export const urgencyTextMap: Record<UrgencyLevel, string> = {
  normal: '正常',
  yellow: '临近超时',
  red: '已超时'
};
