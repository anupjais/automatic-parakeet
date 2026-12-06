import {
  IsInt,
  IsNotEmpty,
  IsNumberString,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class InitialInventoryDto {
  @ApiProperty({ example: 10, minimum: 0 })
  @IsInt()
  @Min(0)
  quantity!: number;

  @ApiPropertyOptional({ example: 5, minimum: 0, default: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;
}

export class CreateProductVariantDto {
  @ApiProperty({ example: 'IPH17PRO-256-BLK' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  sku!: string;

  @ApiProperty({ example: '256GB Black' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: '1299.00' })
  @IsNumberString()
  price!: string;

  @ApiPropertyOptional({ example: '1399.00' })
  @IsOptional()
  @IsNumberString()
  compareAtPrice?: string | null;

  @ApiPropertyOptional({
    example: { storage: '256GB', color: 'Black' },
  })
  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown>;

  @ApiPropertyOptional({ type: InitialInventoryDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InitialInventoryDto)
  inventory?: InitialInventoryDto;
}
