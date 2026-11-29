import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';

import { OrdersService } from './orders.service.js';
import { EmailModule } from '../email/email.module.js';

@Module({
  imports: [AuthModule, InventoryModule, EmailModule],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
