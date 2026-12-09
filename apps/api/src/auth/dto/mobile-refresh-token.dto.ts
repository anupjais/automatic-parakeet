import { IsString, MinLength } from 'class-validator';

export class MobileRefreshTokenDto {
  @IsString()
  @MinLength(1)
  refreshToken!: string;
}
