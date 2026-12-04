import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export enum InventoryAdjustmentType {
  ADD = 'ADD',
  REMOVE = 'REMOVE',
}

export class AdjustInventoryDto {
  @IsEnum(InventoryAdjustmentType)
  type!: InventoryAdjustmentType;

  @IsInt()
  @Min(1)
  @Max(1000000)
  quantity!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
