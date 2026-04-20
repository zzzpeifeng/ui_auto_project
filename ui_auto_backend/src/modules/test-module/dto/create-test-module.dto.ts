import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateTestModuleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;
}
