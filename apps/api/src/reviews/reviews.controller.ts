import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';

import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../generated/prisma/enums.js';

import { ReviewsService } from './reviews.service.js';
import { AdminReviewQueryDto } from './dto/admin-review-query.dto.js';
import { UpdateReviewStatusDto } from './dto/update-review-status.dto.js';

@ApiTags('Reviews')
@ApiBearerAuth()
@Controller('reviews/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all reviews for admin' })
  findAll(@Query() query: AdminReviewQueryDto) {
    return this.reviewsService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get review details for admin' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.reviewsService.findOneForAdmin(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Approve or reject a review (Admin only)' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReviewStatusDto,
  ) {
    return this.reviewsService.updateStatus(id, dto);
  }
}
