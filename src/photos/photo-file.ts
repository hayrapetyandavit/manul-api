import { BadRequestException } from '@nestjs/common';

export const maxPhotoBytes = 3 * 1024 * 1024;

export type UploadedPhoto = { buffer: Buffer };

/** Reads the type from the content. The name and type a client sends can say anything. */
export function photoContentType(file: UploadedPhoto | undefined) {
  if (!file) throw new BadRequestException('Attach a photo');

  const { buffer } = file;
  const text = (start: number, end: number) =>
    buffer.toString('latin1', start, end);

  if (text(0, 3) === '\xff\xd8\xff') return 'image/jpeg';
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  throw new BadRequestException('Photos must be JPEG, PNG or WebP');
}
