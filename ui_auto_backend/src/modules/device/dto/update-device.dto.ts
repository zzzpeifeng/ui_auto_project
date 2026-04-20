import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateDeviceDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  serialNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  alias?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  status?: string;
}
