import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
} from "typeorm";
import { Application } from "./Application";
import { User } from "./User";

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

@Entity()
export class ApplicationLog {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Application, (app) => app.logs)
  application: Application;

  @Column({ type: "text" })
  action: LogAction;

  @Column({ type: "text" })
  status: string;

  @ManyToOne(() => User, { nullable: true })
  operator?: User;

  @Column({ nullable: true })
  operatorName?: string;

  @Column({ nullable: true })
  fromDepartment?: string;

  @Column({ nullable: true })
  toDepartment?: string;

  @Column({ type: "text", nullable: true })
  remark?: string;

  @Column({ type: "int", default: 0 })
  durationMinutes: number;

  @CreateDateColumn()
  createdAt: Date;
}
