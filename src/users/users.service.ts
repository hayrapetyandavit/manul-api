import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  ownSitterServices,
  publicSitterServices,
} from 'src/service-types/sitter-services.include';
import { photoId, photoIds } from 'src/photos/photo.select';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(email: string) {
    return this.prisma.user.findUnique({
      where: { email, deletedAt: null },
      include: {
        pets: { include: { photo: photoId } },
        sitterProfile: {
          include: { sitterServices: ownSitterServices, photos: photoIds },
        },
      },
    });
  }

  async findById(id: number) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id, deletedAt: null, isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        picture: true,
        sitterProfile: {
          include: { sitterServices: publicSitterServices, photos: photoIds },
        },
      },
    });
  }

  async update(email: string, updateUserDto: UpdateUserDto) {
    return this.prisma.user.update({
      where: { email, deletedAt: null },
      data: updateUserDto,
    });
  }

  async remove(email: string) {
    return this.prisma.user.update({
      where: { email, deletedAt: null },
      data: { isActive: false, deletedAt: new Date() },
    });
  }
}
