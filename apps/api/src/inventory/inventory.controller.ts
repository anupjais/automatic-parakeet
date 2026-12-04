import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface.js';

import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { UserRole } from '../generated/prisma/enums.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { InventoryService } from './inventory.service.js';
import { GetAdminInventoryQueryDto } from './dto/get-admin-inventory-query.dto.js';

import { AdjustInventoryDto } from './dto/adjust-inventory.dto.js';

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('admin/summary')
  @ApiOperation({ summary: 'Get admin inventory dashboard summary' })
  getAdminInventorySummary() {
    return this.inventoryService.getAdminInventorySummary();
  }

  @Get('admin')
  @ApiOperation({ summary: 'Get paginated admin inventory' })
  getAdminInventory(@Query() query: GetAdminInventoryQueryDto) {
    return this.inventoryService.getAdminInventory(query);
  }

  @Get(':variantId')
  @ApiOperation({ summary: 'Get inventory availability by variant ID' })
  getAvailability(@Param('variantId', ParseUUIDPipe) variantId: string) {
    return this.inventoryService.getAvailability(variantId);
  }

  @Post('admin/:variantId/adjust')
  @ApiOperation({ summary: 'Adjust inventory stock as admin' })
  adjustStock(
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AdjustInventoryDto,
  ) {
    return this.inventoryService.adjustStock(variantId, user.id, dto);
  }
}
