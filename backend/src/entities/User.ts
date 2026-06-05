import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne, OneToMany } from 'typeorm';
import { Enterprise } from './Enterprise';
import { Application } from './Application';

export type UserRole = 'enterprise' | 'operator' | 'admin';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  username: string;

  @Column()
  password: string;

  @Column()
  name: string;

  @Column({
    type: 'text'
  })
  role: UserRole;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  department?: string;

  @OneToOne(() => Enterprise, enterprise => enterprise.user, { nullable: true })
  enterprise?: Enterprise;

  @OneToMany(() => Application, app => app.applicant)
  applications: Application[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
