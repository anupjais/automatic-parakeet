import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Patch,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';

import { UserRole } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';

import { CreateReturnRequestDto } from './dto/create-return-request.dto.js';
import { GetUserOrdersQueryDto } from './dto/get-user-orders-query.dto.js';
import { UpdateShipmentDto } from './dto/update-shipment.dto.js';
import { GetAdminOrdersQueryDto } from './dto/get-admin-orders-query.dto.js';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Create an order from the authenticated user cart' })
  createOrder(@CurrentUser('id') userId: string, @Body() dto: CreateOrderDto) {
    return this.ordersService.createOrder(userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get authenticated user order history' })
  getUserOrders(
    @CurrentUser('id') userId: string,
    @Query() query: GetUserOrdersQueryDto,
  ) {
    return this.ordersService.getUserOrders(userId, query.page, query.limit);
  }

  @Get('admin/all')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all orders (admin only)' })
  getAdminOrders(@Query() query: GetAdminOrdersQueryDto) {
    return this.ordersService.getAdminOrders(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order details by ID' })
  getOrderById(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) orderId: string,
  ) {
    return this.ordersService.getOrderById(userId, orderId);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update order status (admin only)' })
  updateOrderStatus(
    @Param('id', ParseUUIDPipe) orderId: string,
    @CurrentUser('id') actorId: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateOrderStatus(orderId, actorId, dto);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel an eligible customer order' })
  cancelOrder(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) orderId: string,
  ) {
    return this.ordersService.cancelOrder(userId, orderId);
  }

  @Post(':id/return-request')
  @ApiOperation({ summary: 'Request a return for a delivered order' })
  requestReturn(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) orderId: string,
    @Body() dto: CreateReturnRequestDto,
  ) {
    return this.ordersService.requestReturn(userId, orderId, dto);
  }

  @Post(':id/complete-return')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Complete an inspected return (admin only)' })
  completeReturn(
    @Param('id', ParseUUIDPipe) orderId: string,
    @CurrentUser('id') actorId: string,
  ) {
    return this.ordersService.completeReturn(orderId, actorId);
  }

  @Patch(':id/shipment')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update shipment tracking (admin only)' })
  updateShipment(
    @Param('id', ParseUUIDPipe) orderId: string,
    @Body() dto: UpdateShipmentDto,
  ) {
    return this.ordersService.updateShipment(orderId, dto);
  }
}
