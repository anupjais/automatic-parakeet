import { IsEnum } from 'class-validator';

import { ReviewStatus } from '../../generated/prisma/enums.js';

export class UpdateReviewStatusDto {
  @IsEnum(ReviewStatus)
  status: ReviewStatus;
}
