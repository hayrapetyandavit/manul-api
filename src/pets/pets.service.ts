import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePetDto } from './dto/create-pet.dto';
import { photoId } from 'src/photos/photo.select';
import { UpdatePetDto } from './dto/update-pet.dto';

@Injectable()
export class PetsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(ownerId: number, createPetDto: CreatePetDto) {
    return this.prisma.pet.create({
      data: {
        ...createPetDto,
        ownerId,
      },
      include: { photo: photoId },
    });
  }

  async findOne(id: number, ownerId: number) {
    const pet = await this.prisma.pet.findUnique({
      where: { id, ownerId },
      include: { owner: true, photo: photoId },
    });

    if (!pet) {
      throw new NotFoundException(`Pet #${id} not found`);
    }

    return pet;
  }

  async update(id: number, ownerId: number, updatePetDto: UpdatePetDto) {
    return this.prisma.pet.update({
      where: { id, ownerId },
      data: updatePetDto,
      include: { photo: photoId },
    });
  }

  async remove(id: number, ownerId: number) {
    try {
      return await this.prisma.pet.delete({ where: { id, ownerId } });
    } catch (error) {
      // Bookings keep a required reference to their pet.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException('A pet with bookings cannot be deleted');
      }
      throw error;
    }
  }
}
