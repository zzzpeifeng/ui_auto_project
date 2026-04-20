import {
  Column,
  Entity,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  JoinColumn,
} from 'typeorm';
import { TestModule } from '../../test-module/entities/test-module.entity';
import { TestCase } from '../../test-case/entities/test-case.entity';
import { Report } from '../../report/entities/report.entity';

@Entity('test_suites')
export class TestSuite {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ name: 'module_id' })
  moduleId: number;

  @ManyToOne(() => TestModule, (m) => m.suites, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'module_id' })
  module: TestModule;

  @ManyToMany(() => TestCase, (c) => c.suites)
  @JoinTable({
    name: 'test_suite_cases',
    joinColumn: { name: 'suite_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'case_id', referencedColumnName: 'id' },
  })
  cases: TestCase[];

  @OneToMany(() => Report, (r) => r.suite)
  reports: Report[];
}
