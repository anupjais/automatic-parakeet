import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
  Param,
  Patch,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { UserRole } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

import { CouponsService } from './coupons.service.js';
import { CreateCouponDto } from './dto/create-coupon.dto.js';
import { GetCouponsQueryDto } from './dto/get-coupons-query.dto.js';
import { UpdateCouponDto } from './dto/update-coupon.dto.js';
import { UpdateCouponStatusDto } from './dto/update-coupon-status.dto.js';

@ApiTags('Coupons')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('coupons/admin')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a coupon' })
  createCoupon(@Body() dto: CreateCouponDto) {
    return this.couponsService.createCoupon(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get paginated coupons' })
  getCoupons(@Query() query: GetCouponsQueryDto) {
    return this.couponsService.getCoupons(query);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update coupon details' })
  updateCoupon(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCouponDto,
  ) {
    return this.couponsService.updateCoupon(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or deactivate a coupon' })
  updateCouponStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCouponStatusDto,
  ) {
    return this.couponsService.updateCouponStatus(id, dto);
  }
}

/*
let you;
function life() {
    if (you.toLowerCase() !== "tired") {
        return "Keep Building\nKeep Coding ";
    } else {
        return "Take a Break\nThen Keep Building";
    }
}
life()
*/
