import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum TaskStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  PASSED = 'passed',
  FAILED = 'failed',
  ABANDONED = 'abandoned',
}

@Entity('execution_tasks')
export class ExecutionTask {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'case_id', type: 'integer' })
  caseId: number;

  @Column({ name: 'suite_id', type: 'integer', nullable: true })
  suiteId: number | null;

  /** 关联的 TestCase 名称 */
  @Column({ name: 'case_name', type: 'varchar', length: 255, nullable: true })
  caseName: string | null;

  @Column({
    type: 'varchar',
    length: 32,
    default: TaskStatus.PENDING,
  })
  status: TaskStatus;

  @Column({ type: 'integer', default: 0 })
  priority: number;

  /** 分配给哪个 Agent */
  @Column({ name: 'agent_id', type: 'varchar', length: 64, nullable: true })
  agentId: string | null;

  @Column({ name: 'assigned_at', type: 'datetime', nullable: true })
  assignedAt: Date | null;

  @Column({ name: 'started_at', type: 'datetime', nullable: true })
  startedAt: Date | null;

  @Column({ name: 'completed_at', type: 'datetime', nullable: true })
  completedAt: Date | null;

  /** 心跳时间戳 (Unix ms)，存储为字符串以兼容 SQL.js */
  @Column({ name: 'last_heartbeat', type: 'varchar', length: 32, nullable: true })
  lastHeartbeat: string | null;

  @Column({ name: 'execution_id', type: 'varchar', length: 64, nullable: true })
  executionId: string | null;

  /** 任务执行结果 (JSON) */
  @Column({ name: 'result_data', type: 'text', nullable: true })
  resultData: string | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  /** 关联的报告 ID */
  @Column({ name: 'report_id', type: 'integer', nullable: true })
  reportId: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
