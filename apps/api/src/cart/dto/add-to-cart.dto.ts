import { ApiProperty } from '@nestjs/swagger';

import { IsInt, IsNotEmpty, IsUUID, Min } from 'class-validator';

export class AddToCartDto {
  @ApiProperty({
    example: 'ae2fe95-3bb1-4d5e-bd05-cf8091184c67',
    description: 'Product variant ID',
  })
  @IsUUID()
  @IsNotEmpty()
  variantId!: string;

  @ApiProperty({
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}
