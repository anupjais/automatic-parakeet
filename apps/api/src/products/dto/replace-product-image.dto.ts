import { PartialType } from '@nestjs/swagger';
import { CreateProductImageUploadDto } from './create-product-image-upload.dto.js';

export class ReplaceProductImageDto extends PartialType(
  CreateProductImageUploadDto,
) {}
