import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { TestStepType } from '../../test-step/entities/test-step-type.enum';

export class TestStepInputDto {
  @IsString()
  @IsNotEmpty()
  promptText: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  targetDevice: string;

  @IsEnum(TestStepType)
  stepType: TestStepType;
}
