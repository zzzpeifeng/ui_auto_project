import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Agent 状态枚举
 */
export enum AgentStatus {
  ONLINE = 'online',     // 在线，空闲
  BUSY = 'busy',         // 忙碌（正在执行任务）
  OFFLINE = 'offline',   // 离线
}

/**
 * Agent 实体
 *
 * 存储注册到系统的 Agent 实例信息。
 * Agent 主动轮询后端获取任务，后端无需直接调用 Agent。
 */
@Entity('agents')
export class Agent {
  @PrimaryGeneratedColumn()
  id: number;

  /** Agent 唯一标识符（UUID） */
  @Column({ name: 'agent_id', type: 'varchar', length: 64, unique: true })
  agentId: string;

  /** Agent 名称 */
  @Column({ type: 'varchar', length: 128, nullable: true })
  name: string;

  /** 主机信息（可选） */
  @Column({ name: 'host_info', type: 'varchar', length: 256, nullable: true })
  hostInfo: string;

  /** Agent 状态: online / busy / offline */
  @Column({
    name: 'agent_status',
    type: 'varchar',
    length: 32,
    default: AgentStatus.ONLINE,
  })
  agentStatus: AgentStatus;

  /** 认证 Token（JWT） */
  @Column({ name: 'auth_token', type: 'varchar', length: 256, nullable: true })
  authToken: string;

  /** 最后心跳时间 */
  @Column({ name: 'last_heartbeat', type: 'datetime', nullable: true })
  lastHeartbeat: Date | null;

  /** 正在执行的任务数 */
  @Column({ name: 'running_tasks', type: 'int', default: 0 })
  runningTasks: number;

  /** 创建时间 */
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  /** 更新时间 */
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
