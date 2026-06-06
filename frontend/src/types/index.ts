export type UserRole = "enterprise" | "operator" | "admin";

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
  canLack?: boolean;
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
  category:
    | "cross_province_migration"
    | "completion_acceptance"
    | "subsidy_application"
    | "land_approval";
  promiseDays: number;
  materials: MaterialItem[];
  departments?: DepartmentStep[];
  approvalMode: "serial" | "parallel";
  lackSupplementDays: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | "draft"
  | "submitted"
  | "pending_acceptance"
  | "material_missing"
  | "lack_accepted"
  | "in_progress"
  | "department_review"
  | "parallel_countersign"
  | "countersign"
  | "completed"
  | "rejected"
  | "timeout"
  | "lack_timeout";

export type CountersignStatus = "pending" | "approved" | "rejected" | "timeout";

export interface CountersignRecord {
  id: number;
  department: string;
  handlerId?: number;
  handlerName?: string;
  status: CountersignStatus;
  opinion?: string;
  deadline?: string;
  handledAt?: string;
  isUrgent?: boolean;
  hasTimeout?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LackMaterialItem {
  name: string;
  deadline: string;
  supplemented: boolean;
  supplementedAt?: string;
}

export type UrgencyLevel = "normal" | "yellow" | "red";

export type LogAction =
  | "submit"
  | "accept"
  | "lack_accept"
  | "material_missing"
  | "material_resubmit"
  | "lack_supplement"
  | "transfer"
  | "parallel_countersign_start"
  | "countersign"
  | "countersign_approve"
  | "countersign_reject"
  | "approve"
  | "reject"
  | "complete"
  | "evaluate"
  | "lack_timeout"
  | "note";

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
  isLackAccepted: boolean;
  lackMaterials?: LackMaterialItem[];
  lackSupplementDeadline?: string;
  lackSupplementOverdue: boolean;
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
  countersignRecords?: CountersignRecord[];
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
    lackAcceptanceRate: number;
    lackAcceptedCount: number;
    supplementFulfillmentRate: number;
    parallelAvgSpeedupHours: number;
  };
  statusCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
  recentApplications: Application[];
}

export const statusTextMap: Record<ApplicationStatus, string> = {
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

export const statusColorMap: Record<ApplicationStatus, string> = {
  draft: "default",
  submitted: "processing",
  pending_acceptance: "warning",
  material_missing: "warning",
  lack_accepted: "cyan",
  in_progress: "processing",
  department_review: "processing",
  parallel_countersign: "geekblue",
  countersign: "processing",
  completed: "success",
  rejected: "error",
  timeout: "error",
  lack_timeout: "red",
};

export const categoryTextMap: Record<string, string> = {
  cross_province_migration: "跨省迁移",
  completion_acceptance: "竣工验收",
  subsidy_application: "补贴申领",
  land_approval: "用地审批",
};

export const categoryColorMap: Record<string, string> = {
  cross_province_migration: "blue",
  completion_acceptance: "green",
  subsidy_application: "orange",
  land_approval: "purple",
};

export const urgencyTextMap: Record<UrgencyLevel, string> = {
  normal: "正常",
  yellow: "临近超时",
  red: "已超时",
};
