import { IsEnum } from 'class-validator';

import { UserStatus } from '../../generated/prisma/enums.js';

export class UpdateCustomerStatusDto {
  @IsEnum(UserStatus)
  status: UserStatus;
}
