import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { Application } from './Application';
import { User } from './User';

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

@Entity()
export class ApplicationLog {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Application, app => app.logs)
  application: Application;

  @Column({ type: 'text' })
  action: LogAction;

  @Column({ type: 'text' })
  status: string;

  @ManyToOne(() => User, { nullable: true })
  operator?: User;

  @Column({ nullable: true })
  operatorName?: string;

  @Column({ nullable: true })
  fromDepartment?: string;

  @Column({ nullable: true })
  toDepartment?: string;

  @Column({ type: 'text', nullable: true })
  remark?: string;

  @Column({ type: 'int', default: 0 })
  durationMinutes: number;

  @CreateDateColumn()
  createdAt: Date;
}
