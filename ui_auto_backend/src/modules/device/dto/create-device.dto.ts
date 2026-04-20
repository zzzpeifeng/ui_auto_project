import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDeviceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  serialNo: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  alias: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  status?: string;
}
