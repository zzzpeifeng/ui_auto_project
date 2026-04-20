import { IsArray, IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class SetSuiteCasesDto {
  @IsArray()
  @IsInt({ each: true })
  @Type(() => Number)
  caseIds: number[];
}
