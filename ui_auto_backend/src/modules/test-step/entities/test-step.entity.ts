import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TestCase } from '../../test-case/entities/test-case.entity';
import { TestStepType } from './test-step-type.enum';

@Entity('test_steps')
export class TestStep {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'case_id' })
  caseId: number;

  @ManyToOne(() => TestCase, (c) => c.steps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'case_id' })
  testCase: TestCase;

  @Column({ name: 'prompt_text', type: 'text' })
  promptText: string;

  /** Matches `Device.alias` (e.g. Device_A). */
  @Column({ name: 'target_device', type: 'varchar', length: 128 })
  targetDevice: string;

  @Column({
    name: 'step_type',
    type: 'varchar',
    length: 32,
    default: TestStepType.ACTION,
  })
  stepType: TestStepType;

  @Column({ type: 'int', default: 0 })
  order: number;
}
