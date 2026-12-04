import {
  Body,
  Controller,
  Get,
  Patch,
  UseGuards,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';

import { UserRole } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface.js';

import { CustomersService } from './customers.service.js';

import { UpdateCustomerProfileDto } from './dto/update-customer-profile.dto.js';
import { GetAdminCustomersQueryDto } from './dto/get-admin-customers-query.dto.js';
import { UpdateCustomerStatusDto } from './dto/update-customer-status.dto.js';
@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated customer profile' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.customersService.getProfile(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated customer profile' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCustomerProfileDto,
  ) {
    return this.customersService.updateProfile(user.id, dto);
  }

  @Get('admin')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get paginated admin customer list' })
  getAdminCustomers(@Query() query: GetAdminCustomersQueryDto) {
    return this.customersService.getAdminCustomers(query);
  }

  @Patch('admin/:customerId/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update customer account status' })
  updateCustomerStatus(
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() dto: UpdateCustomerStatusDto,
  ) {
    return this.customersService.updateCustomerStatus(customerId, dto);
  }
}
