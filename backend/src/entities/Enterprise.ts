import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne, JoinColumn, OneToMany } from 'typeorm';
import { User } from './User';
import { Application } from './Application';

@Entity()
export class Enterprise {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  name: string;

  @Column()
  creditCode: string;

  @Column()
  legalPerson: string;

  @Column()
  contactName: string;

  @Column()
  contactPhone: string;

  @Column()
  address: string;

  @Column({ nullable: true })
  industry?: string;

  @Column({ nullable: true })
  registeredCapital?: string;

  @Column({ type: 'text', nullable: true })
  businessScope?: string;

  @OneToOne(() => User, user => user.enterprise)
  @JoinColumn()
  user: User;

  @OneToMany(() => Application, app => app.enterprise)
  applications: Application[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
