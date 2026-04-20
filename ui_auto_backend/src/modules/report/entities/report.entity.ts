import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TestCase } from '../../test-case/entities/test-case.entity';
import { TestSuite } from '../../test-suite/entities/test-suite.entity';

@Entity('reports')
export class Report {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'case_id' })
  caseId: number;

  @ManyToOne(() => TestCase, (c) => c.reports, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'case_id' })
  testCase: TestCase;

  @Column({ name: 'suite_id', nullable: true })
  suiteId: number | null;

  @ManyToOne(() => TestSuite, (s) => s.reports, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'suite_id' })
  suite: TestSuite | null;

  @Column({ type: 'varchar', length: 64, default: 'pending' })
  status: string;

  @Column({ name: 'log_data', type: 'simple-json', nullable: true })
  logData: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
