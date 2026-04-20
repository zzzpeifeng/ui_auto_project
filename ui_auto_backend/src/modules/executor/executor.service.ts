import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TestCase } from '../test-case/entities/test-case.entity';
import { Report } from '../report/entities/report.entity';
import { TaskService } from './task.service';
import { StartExecutionDto } from './dto/start-execution.dto';

@Injectable()
export class ExecutorService {
  constructor(
    @InjectRepository(TestCase)
    private readonly caseRepo: Repository<TestCase>,
    @InjectRepository(Report)
    private readonly reportRepo: Repository<Report>,
    private readonly taskService: TaskService,
  ) {}

  /**
   * 创建执行任务
   *
   * 与旧版本的区别:
   * - 旧版本: 直接调用 Agent HTTP API 执行
   * - 新版本: 创建任务放入队列，由 Agent 主动拉取执行
   */
  async startExecution(dto: StartExecutionDto): Promise<{
    taskId: number;
    executionId: string;
    reportId: number;
  }> {
    const testCase = await this.caseRepo.findOne({
      where: { id: dto.caseId },
    });
    if (!testCase) {
      throw new NotFoundException(`TestCase ${dto.caseId} not found`);
    }

    // 创建 Report 记录
    const report = this.reportRepo.create({
      caseId: testCase.id,
      suiteId: dto.suiteId ?? null,
      status: 'pending',
    });
    await this.reportRepo.save(report);

    // 创建任务到队列，并关联 Report
    const task = await this.taskService.createTask({
      caseId: dto.caseId,
      suiteId: dto.suiteId,
      reportId: report.id,
    });

    return {
      taskId: task.id,
      executionId: task.executionId!,
      reportId: report.id,
    };
  }
}
