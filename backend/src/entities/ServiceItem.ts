import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from "typeorm";
import { Application } from "./Application";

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

@Entity()
export class ServiceItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  code: string;

  @Column()
  name: string;

  @Column({ type: "text" })
  description: string;

  @Column({ type: "text" })
  category:
    | "cross_province_migration"
    | "completion_acceptance"
    | "subsidy_application"
    | "land_approval";

  @Column()
  promiseDays: number;

  @Column({ type: "simple-json" })
  materials: MaterialItem[];

  @Column({ type: "simple-json", nullable: true })
  departments?: DepartmentStep[];

  @Column({
    type: "text",
    default: "serial",
  })
  approvalMode: "serial" | "parallel";

  @Column({ default: 3 })
  lackSupplementDays: number;

  @Column({ default: true })
  enabled: boolean;

  @OneToMany(() => Application, (app) => app.serviceItem)
  applications: Application[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
