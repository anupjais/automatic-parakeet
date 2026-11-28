import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateReturnRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
