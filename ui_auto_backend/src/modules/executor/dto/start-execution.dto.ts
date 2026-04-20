import { IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class StartExecutionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  caseId: number;

  /** Optional: link execution to a suite for reporting. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  suiteId?: number;
}
