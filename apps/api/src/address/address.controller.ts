import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { AddressService } from './address.service.js';

import { CreateAddressDto } from './dto/create-address.dto.js';
import { UpdateAddressDto } from './dto/update-address.dto.js';

interface AuthenticatedUser {
  id: string;
}

@ApiTags('Addresses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('addresses')
export class AddressController {
  constructor(private readonly addressService: AddressService) {}

  @Post()
  @ApiOperation({ summary: 'Create a customer address' })
  createAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAddressDto,
  ) {
    return this.addressService.createAddress(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all customer addresses' })
  getAddresses(@CurrentUser() user: AuthenticatedUser) {
    return this.addressService.getAddresses(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get address by ID' })
  getAddressById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) addressId: string,
  ) {
    return this.addressService.getAddressById(user.id, addressId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update customer address' })
  updateAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) addressId: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.addressService.updateAddress(user.id, addressId, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete customer address' })
  deleteAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) addressId: string,
  ) {
    return this.addressService.deleteAddress(user.id, addressId);
  }

  @Patch(':id/default')
  @ApiOperation({ summary: 'Set customer default address' })
  setDefaultAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) addressId: string,
  ) {
    return this.addressService.setDefaultAddress(user.id, addressId);
  }
}
