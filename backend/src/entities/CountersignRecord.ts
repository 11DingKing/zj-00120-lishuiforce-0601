import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne } from 'typeorm';
import { Application } from './Application';
import { User } from './User';

export type CountersignStatus = 'pending' | 'approved' | 'rejected' | 'timeout';

@Entity()
export class CountersignRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Application, app => app.countersignRecords)
  application: Application;

  @Column()
  department: string;

  @Column({ nullable: true })
  handlerId?: number;

  @ManyToOne(() => User, { nullable: true })
  handler?: User;

  @Column({ nullable: true })
  handlerName?: string;

  @Column({
    type: 'text',
    default: 'pending'
  })
  status: CountersignStatus;

  @Column({ type: 'text', nullable: true })
  opinion?: string;

  @Column({ type: 'datetime', nullable: true })
  deadline?: Date;

  @Column({ type: 'datetime', nullable: true })
  handledAt?: Date;

  @Column({ default: false })
  isUrgent?: boolean;

  @Column({ default: false })
  hasTimeout?: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
