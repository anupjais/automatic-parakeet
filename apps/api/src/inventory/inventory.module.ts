import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';

import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';
import { InventoryMovementService } from './inventory-movement.service.js';

@Module({
  imports: [AuthModule],
  controllers: [InventoryController],
  providers: [InventoryService, InventoryMovementService],
  exports: [InventoryService, InventoryMovementService],
})
export class InventoryModule {}
