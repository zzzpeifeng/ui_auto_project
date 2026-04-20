import { Column, Entity, ManyToMany, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { TestSuite } from '../../test-suite/entities/test-suite.entity';
import { TestStep } from '../../test-step/entities/test-step.entity';
import { Report } from '../../report/entities/report.entity';

@Entity('test_cases')
export class TestCase {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ManyToMany(() => TestSuite, (suite) => suite.cases)
  suites: TestSuite[];

  @OneToMany(() => TestStep, (step) => step.testCase, { cascade: true })
  steps: TestStep[];

  @OneToMany(() => Report, (r) => r.testCase)
  reports: Report[];
}
