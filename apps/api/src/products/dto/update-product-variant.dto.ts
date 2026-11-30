import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateProductVariantDto } from './create-product-variant.dto.js';

export class UpdateProductVariantDto extends PartialType(
  OmitType(CreateProductVariantDto, ['inventory'] as const),
) {}
