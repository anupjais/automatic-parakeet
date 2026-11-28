import { ApiProperty } from '@nestjs/swagger';

import { IsInt, Min } from 'class-validator';

export class UpdateCartItemDto {
  @ApiProperty({
    example: 2,
    minimum: 1,
    description: 'Updated item quantity',
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}
