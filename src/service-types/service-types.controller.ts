import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard, JwtAuthGuard } from 'src/auth/utils/Guards';
import { CreateServiceTypeDto } from './dto/create-service-type.dto';
import { UpdateServiceTypeDto } from './dto/update-service-type.dto';
import { ServiceTypesService } from './service-types.service';

@Controller('service-types')
export class ServiceTypesController {
  constructor(private readonly serviceTypesService: ServiceTypesService) {}

  @Get()
  findActive() {
    return this.serviceTypesService.findActive();
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Get('all')
  findAll() {
    return this.serviceTypesService.findAll();
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post()
  create(@Body() dto: CreateServiceTypeDto) {
    return this.serviceTypesService.create(dto);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Patch(':code')
  update(@Param('code') code: string, @Body() dto: UpdateServiceTypeDto) {
    return this.serviceTypesService.update(code, dto);
  }
}
