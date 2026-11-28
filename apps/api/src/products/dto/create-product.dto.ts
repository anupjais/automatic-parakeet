import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { ProductStatus } from '../../generated/prisma/enums.js';

export class CreateProductDto {
  @ApiProperty({ example: 'iPhone 17 Pro' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 'iphone-17-pro' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  slug!: string;

  @ApiPropertyOptional({
    example: 'Apple flagship smartphone',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    example: 'c22b462a-4dd2-496a-883a-ae79351744e0',
  })
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional({
    enum: ProductStatus,
    default: ProductStatus.DRAFT,
  })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;
}
