import { OrdersService } from './orders.service.js';

import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { EmailModule } from '../email/email.module.js';

import { OrdersController } from './orders.controller.js';

@Module({
  imports: [AuthModule, InventoryModule, EmailModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
