import { BadRequestException } from '@nestjs/common';
import { photoContentType } from './photo-file';

describe('photoContentType', () => {
  it.each([
    ['image/jpeg', '\xff\xd8\xff\xe0'],
    ['image/png', '\x89PNG\r\n\x1a\n'],
    ['image/webp', 'RIFF\x00\x00\x00\x00WEBP'],
  ])('recognizes %s by its first bytes', (type, start) => {
    expect(photoContentType({ buffer: Buffer.from(start, 'latin1') })).toBe(
      type,
    );
  });

  it.each(['<svg onload="alert(1)">', '<html>', 'GIF89a', ''])(
    'rejects %p',
    (content) => {
      expect(() => photoContentType({ buffer: Buffer.from(content) })).toThrow(
        BadRequestException,
      );
    },
  );

  it('rejects a request without a file', () => {
    expect(() => photoContentType(undefined)).toThrow(BadRequestException);
  });
});
