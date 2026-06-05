import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { Application } from './Application';
import { User } from './User';

@Entity()
export class Evaluation {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Application, app => app.evaluations)
  application: Application;

  @ManyToOne(() => User)
  evaluator: User;

  @Column({ type: 'int' })
  overallRating: number;

  @Column({ type: 'int', nullable: true })
  efficiencyRating?: number;

  @Column({ type: 'int', nullable: true })
  attitudeRating?: number;

  @Column({ type: 'int', nullable: true })
  materialRating?: number;

  @Column({ type: 'text', nullable: true })
  comment?: string;

  @Column({ type: 'simple-array', nullable: true })
  tags?: string[];

  @CreateDateColumn()
  createdAt: Date;
}
