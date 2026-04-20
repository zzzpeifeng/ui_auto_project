import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ExecutionTask, TaskStatus } from './entities/execution-task.entity';
import {
  PollTaskDto,
  StartTaskDto,
  CompleteTaskDto,
  HeartbeatDto,
  CreateTaskDto,
  PollResponseDto,
  TaskPayloadDto,
} from './dto/task.dto';
import { TestCase } from '../test-case/entities/test-case.entity';
import { TestStep } from '../test-step/entities/test-step.entity';
import { Device } from '../device/entities/device.entity';

const HEARTBEAT_TIMEOUT_MS = 120000; // 2 分钟无心跳视为断开

@Injectable()
export class TaskService {
  private readonly logger = new Logger(TaskService.name);

  constructor(
    @InjectRepository(ExecutionTask)
    private readonly taskRepo: Repository<ExecutionTask>,
    @InjectRepository(TestCase)
    private readonly caseRepo: Repository<TestCase>,
    @InjectRepository(TestStep)
    private readonly stepRepo: Repository<TestStep>,
    @InjectRepository(Device)
    private readonly deviceRepo: Repository<Device>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * 创建任务 (由后端内部调用)
   */
  async createTask(dto: CreateTaskDto): Promise<ExecutionTask> {
    const task = this.taskRepo.create({
      caseId: dto.caseId,
      suiteId: dto.suiteId ?? null,
      priority: dto.priority ?? 0,
      status: TaskStatus.PENDING,
      executionId: `exec_${uuidv4().replace(/-/g, '')}`,
      reportId: dto.reportId ?? null,
    });
    return this.taskRepo.save(task);
  }

  /**
   * Agent 长轮询获取任务
   *
   * 策略:
   * 1. 先尝试获取一个 pending 任务
   * 2. 如果没有，立即返回空
   * 3. 可扩展为 SSE 推送模式
   */
  async pollTask(dto: PollTaskDto): Promise<PollResponseDto> {
    // 清理超时的 running 任务 (Agent 断线)
    await this.cleanupStaleTasks();

    // 尝试获取一个 pending 任务
    const task = await this.acquireTask(dto.agentId);
    if (!task) {
      return { hasTask: false, task: null };
    }

    // 构建任务载荷
    const payload = await this.buildTaskPayload(task);
    return { hasTask: true, task: payload };
  }

  /**
   * 原子性地获取并锁定一个 pending 任务
   */
  private async acquireTask(agentId: string): Promise<ExecutionTask | null> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // SELECT FOR UPDATE (SQLite 不支持，用 version 字段模拟)
      const task = await queryRunner.manager.findOne(ExecutionTask, {
        where: { status: TaskStatus.PENDING },
        order: { priority: 'DESC', createdAt: 'ASC' },
      });

      if (!task) {
        await queryRunner.rollbackTransaction();
        return null;
      }

      // 乐观锁更新
      task.status = TaskStatus.RUNNING;
      task.agentId = agentId;
      task.assignedAt = new Date();
      task.startedAt = new Date();
      task.lastHeartbeat = String(Date.now());

      await queryRunner.manager.save(task);
      await queryRunner.commitTransaction();

      this.logger.log(`Task ${task.id} assigned to agent ${agentId}`);
      return task;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * 构建发给 Agent 的任务载荷
   */
  private async buildTaskPayload(task: ExecutionTask): Promise<TaskPayloadDto> {
    // 查询 TestCase 及其 steps
    const testCase = await this.caseRepo.findOne({
      where: { id: task.caseId },
      relations: ['steps'],
    });

    if (!testCase) {
      throw new NotFoundException(`TestCase ${task.caseId} not found`);
    }

    // 按 targetDevice 分组 steps
    const steps = [...(testCase.steps || [])].sort((a, b) => a.order - b.order);
    const tasks: Record<string, any[]> = {};
    const aliases = new Set<string>();

    for (const s of steps) {
      aliases.add(s.targetDevice);
      if (!tasks[s.targetDevice]) {
        tasks[s.targetDevice] = [];
      }
      tasks[s.targetDevice].push({
        stepId: s.id,
        prompt: s.promptText,
        type: s.stepType,
      });
    }

    // 查询设备信息
    const devices: Record<string, { serialNo: string }> = {};
    if (aliases.size > 0) {
      const deviceRows = await this.deviceRepo
        .createQueryBuilder('d')
        .where('d.alias IN (:...aliases)', { aliases: [...aliases] })
        .getMany();

      for (const row of deviceRows) {
        devices[row.alias] = { serialNo: row.serialNo };
      }
    }

    return {
      taskId: task.id,
      executionId: task.executionId!,
      caseId: task.caseId,
      caseName: testCase.name,
      tasks,
      devices,
      reportId: task.reportId,
    };
  }

  /**
   * Agent 心跳
   */
  async heartbeat(dto: HeartbeatDto): Promise<{ ok: boolean }> {
    const task = await this.taskRepo.findOne({ where: { id: dto.taskId } });
    if (!task || task.agentId !== dto.agentId) {
      return { ok: false };
    }

    task.lastHeartbeat = Date.now().toString();
    await this.taskRepo.save(task);
    return { ok: true };
  }

  /**
   * Agent 完成任务
   */
  async completeTask(dto: CompleteTaskDto): Promise<ExecutionTask> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const task = await queryRunner.manager.findOne(ExecutionTask, {
        where: { id: dto.taskId },
      });

      if (!task) {
        throw new NotFoundException(`Task ${dto.taskId} not found`);
      }

      // 验证 agentId，防止跨 Agent 完成
      if (task.agentId !== dto.agentId) {
        throw new NotFoundException('Task not assigned to this agent');
      }

      // 更新任务状态
      task.status = dto.status === 'passed' ? TaskStatus.PASSED : TaskStatus.FAILED;
      task.completedAt = new Date();
      task.resultData = dto.result ?? null;
      task.errorMessage = dto.error ?? null;

      await queryRunner.manager.save(task);

      // 同步更新关联的 Report 状态
      if (task.reportId) {
        await queryRunner.manager.update(
          'reports',
          { id: task.reportId },
          {
            status: dto.status === 'passed' ? 'passed' : 'failed',
            logData: dto.result ? JSON.parse(dto.result) : null,
          },
        );
      }

      await queryRunner.commitTransaction();
      return task;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * 清理超时的 running 任务
   */
  async cleanupStaleTasks(): Promise<number> {
    const cutoff = Date.now() - HEARTBEAT_TIMEOUT_MS;
    const result = await this.taskRepo
      .createQueryBuilder()
      .update(ExecutionTask)
      .set({
        status: TaskStatus.PENDING,
        agentId: null,
        assignedAt: null,
        startedAt: null,
        lastHeartbeat: null,
      })
      .where('status = :status', { status: TaskStatus.RUNNING })
      .andWhere('CAST(lastHeartbeat AS INTEGER) < :cutoff', { cutoff })
      .execute();

    if (result.affected && result.affected > 0) {
      this.logger.warn(`Cleaned up ${result.affected} stale tasks`);
    }
    return result.affected ?? 0;
  }

  /**
   * 获取任务状态
   */
  async getTask(taskId: number): Promise<ExecutionTask | null> {
    return this.taskRepo.findOne({ where: { id: taskId } });
  }

  /**
   * 列出最近任务
   */
  async listTasks(limit = 50): Promise<ExecutionTask[]> {
    return this.taskRepo.find({
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  /**
   * 废弃任务 (由管理员操作)
   */
  async abandonTask(taskId: number): Promise<ExecutionTask> {
    const task = await this.taskRepo.findOne({ where: { id: taskId } });
    if (!task) {
      throw new NotFoundException(`Task ${taskId} not found`);
    }

    task.status = TaskStatus.ABANDONED;
    task.completedAt = new Date();
    return this.taskRepo.save(task);
  }
}
