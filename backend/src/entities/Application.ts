import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { User } from "./User";
import { Enterprise } from "./Enterprise";
import { ServiceItem } from "./ServiceItem";
import { ApplicationLog } from "./ApplicationLog";
import { Evaluation } from "./Evaluation";
import { CountersignRecord } from "./CountersignRecord";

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

export type UrgencyLevel = "normal" | "yellow" | "red";

@Entity()
export class Application {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  applicationNo: string;

  @ManyToOne(() => ServiceItem, (item) => item.applications)
  serviceItem: ServiceItem;

  @ManyToOne(() => Enterprise, (enterprise) => enterprise.applications)
  enterprise: Enterprise;

  @ManyToOne(() => User, (user) => user.applications)
  applicant: User;

  @Column({ type: "text" })
  status: ApplicationStatus;

  @Column({ type: "simple-json", nullable: true })
  submittedMaterials?: { name: string; fileName: string; uploadedAt: Date }[];

  @Column({ type: "simple-json", nullable: true })
  missingMaterials?: string[];

  @Column({ default: false })
  isLackAccepted: boolean;

  @Column({ type: "simple-json", nullable: true })
  lackMaterials?: {
    name: string;
    deadline: Date;
    supplemented: boolean;
    supplementedAt?: Date;
  }[];

  @Column({ type: "datetime", nullable: true })
  lackSupplementDeadline?: Date;

  @Column({ default: false })
  lackSupplementOverdue: boolean;

  @Column({ nullable: true })
  currentDepartment?: string;

  @Column({ nullable: true })
  currentHandlerId?: number;

  @Column({ type: "text", nullable: true })
  currentHandlerName?: string;

  @Column()
  submittedAt: Date;

  @Column()
  deadline: Date;

  @Column({ type: "text", default: "normal" })
  urgencyLevel: UrgencyLevel;

  @Column({ default: false })
  hasTimeout: boolean;

  @Column({ default: 0 })
  timeoutCount: number;

  @Column({ type: "datetime", nullable: true })
  acceptedAt?: Date;

  @Column({ type: "datetime", nullable: true })
  completedAt?: Date;

  @Column({ type: "text", nullable: true })
  rejectReason?: string;

  @Column({ type: "int", nullable: true })
  actualDurationHours?: number;

  @OneToMany(() => ApplicationLog, (log) => log.application)
  logs: ApplicationLog[];

  @OneToMany(() => Evaluation, (evalItem) => evalItem.application)
  evaluations: Evaluation[];

  @OneToMany(() => CountersignRecord, (record) => record.application)
  countersignRecords: CountersignRecord[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
