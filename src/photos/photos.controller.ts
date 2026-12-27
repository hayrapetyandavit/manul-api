import {
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from 'src/auth/decorators/user.decorator';
import { JwtUser } from 'src/auth/types/jwt-payload.type';
import { JwtAuthGuard } from 'src/auth/utils/Guards';
import { UploadedPhoto } from './photo-file';
import { PhotoUpload } from './photo-upload.interceptor';
import { PhotosService } from './photos.service';

@Controller()
export class PhotosController {
  constructor(private readonly photosService: PhotosService) {}

  /** Public, because an <img> cannot send a token. */
  @Get('photos/:id')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  // The portal runs on another origin, which helmet blocks by default.
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const { data, contentType } = await this.photosService.findOne(id);
    return new StreamableFile(data, { type: contentType });
  }

  @UseGuards(JwtAuthGuard)
  @UseInterceptors(PhotoUpload())
  @Put('pets/:id/photo')
  setForPet(
    @CurrentUser() user: JwtUser,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: UploadedPhoto,
  ) {
    return this.photosService.setForPet(id, user.id, file);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('pets/:id/photo')
  removeFromPet(
    @CurrentUser() user: JwtUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.photosService.removeFromPet(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @UseInterceptors(PhotoUpload())
  @Post('sitters/profile/photos')
  addForSitter(
    @CurrentUser() user: JwtUser,
    @UploadedFile() file?: UploadedPhoto,
  ) {
    return this.photosService.addForSitter(user.id, file);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sitters/profile/photos/:id')
  removeFromSitter(
    @CurrentUser() user: JwtUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.photosService.removeFromSitter(id, user.id);
  }
}
