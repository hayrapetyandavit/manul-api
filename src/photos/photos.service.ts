import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { photoContentType, UploadedPhoto } from './photo-file';
import { photoId } from './photo.select';

export const maxSitterPhotos = 8;

@Injectable()
export class PhotosService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(id: string) {
    return this.prisma.photo.findUniqueOrThrow({
      where: { id },
      select: { contentType: true, data: true },
    });
  }

  /** Replaces the pet's photo. The new id keeps browsers from showing the old one. */
  async setForPet(petId: number, ownerId: number, file?: UploadedPhoto) {
    const photo = this.read(file);
    await this.prisma.pet.findUniqueOrThrow({
      where: { id: petId, ownerId },
      select: { id: true },
    });

    return this.prisma.photo.upsert({
      where: { petId },
      create: { ...photo, petId },
      update: { ...photo, id: randomUUID() },
      ...photoId,
    });
  }

  async removeFromPet(petId: number, ownerId: number) {
    return this.prisma.photo.delete({
      where: { petId, pet: { ownerId } },
      ...photoId,
    });
  }

  async addForSitter(userId: number, file?: UploadedPhoto) {
    const photo = this.read(file);

    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.sitterProfile.findUniqueOrThrow({
        where: { userId },
        select: { id: true },
      });
      // Uploads for one sitter wait here, so each one counts those before it.
      await tx.$queryRaw`SELECT "id" FROM "sitter_profiles" WHERE "id" = ${profile.id} FOR UPDATE`;

      const count = await tx.photo.count({
        where: { sitterProfileId: profile.id },
      });
      if (count >= maxSitterPhotos) {
        throw new BadRequestException(
          `A profile can have ${maxSitterPhotos} photos. Remove one first`,
        );
      }

      return tx.photo.create({
        data: { ...photo, sitterProfileId: profile.id },
        ...photoId,
      });
    });
  }

  async removeFromSitter(id: string, userId: number) {
    return this.prisma.photo.delete({
      where: { id, sitterProfile: { userId } },
      ...photoId,
    });
  }

  private read(file?: UploadedPhoto) {
    const contentType = photoContentType(file);
    return { contentType, data: new Uint8Array(file!.buffer) };
  }
}
