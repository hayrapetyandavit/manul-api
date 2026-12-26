import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SittersService } from './sitters.service';
import { CreateSitterProfileDto } from './dto/create-sitter-profile.dto';
import { SearchSittersDto } from './dto/search-sitters.dto';
import { UpdateSitterProfileDto } from './dto/update-sitter-profile.dto';
import { JwtAuthGuard, OptionalJwtAuthGuard } from 'src/auth/utils/Guards';
import { CurrentUser } from 'src/auth/decorators/user.decorator';
import { JwtUser } from 'src/auth/types/jwt-payload.type';

@Controller('sitters')
export class SittersController {
  constructor(private readonly sittersService: SittersService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  findAll(
    @CurrentUser() user: JwtUser | undefined,
    @Query() query: SearchSittersDto,
  ) {
    return this.sittersService.findAll(user?.id, query);
  }

  @Get('by-user/:userId')
  findOne(@Param('userId', ParseIntPipe) userId: number) {
    return this.sittersService.findOne(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  findProfile(@CurrentUser() user: JwtUser) {
    return this.sittersService.findProfile(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('profile')
  createProfile(
    @CurrentUser() user: JwtUser,
    @Body() dto: CreateSitterProfileDto,
  ) {
    return this.sittersService.createProfile(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  updateProfile(
    @CurrentUser() user: JwtUser,
    @Body() dto: UpdateSitterProfileDto,
  ) {
    return this.sittersService.updateProfile(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('profile')
  deleteProfile(@CurrentUser() user: JwtUser) {
    return this.sittersService.deleteProfile(user.id);
  }
}
