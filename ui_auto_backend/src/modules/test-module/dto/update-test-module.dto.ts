import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateTestModuleDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
}
