import { FileInterceptor } from '@nestjs/platform-express';
import { maxPhotoBytes } from './photo-file';

/** Reads one file from the multipart field `photo` into memory. Larger files get 413. */
export const PhotoUpload = () =>
  FileInterceptor('photo', { limits: { fileSize: maxPhotoBytes, files: 1 } });
