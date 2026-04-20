import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class PollTaskDto {
  @IsString()
  agentId: string;

  /** 长轮询超时时间 (秒)，默认 30 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  timeout?: number = 30;
}

export class StartTaskDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  taskId: number;

  @IsString()
  agentId: string;
}

export class CompleteTaskDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  taskId: number;

  @IsString()
  agentId: string;

  @IsString()
  status: 'passed' | 'failed';

  @IsOptional()
  @IsString()
  result?: string;

  @IsOptional()
  @IsString()
  error?: string;
}

export class HeartbeatDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  taskId: number;

  @IsString()
  agentId: string;
}

export class CreateTaskDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  caseId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  suiteId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priority?: number;

  /** 关联的报告 ID */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  reportId?: number;
}

export class TaskPayloadDto {
  taskId: number;
  executionId: string;
  caseId: number;
  caseName: string | null;
  tasks: Record<string, any[]>;
  devices: Record<string, { serialNo: string }>;
  reportId: number | null;
}

export class PollResponseDto {
  hasTask: boolean;
  task: TaskPayloadDto | null;
}
