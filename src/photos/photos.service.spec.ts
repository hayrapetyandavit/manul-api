import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/prisma/prisma.service';
import { maxSitterPhotos, PhotosService } from './photos.service';

describe('PhotosService', () => {
  let service: PhotosService;
  const prisma = {
    pet: { findUniqueOrThrow: jest.fn() },
    sitterProfile: { findUniqueOrThrow: jest.fn() },
    photo: {
      findUniqueOrThrow: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn((run) => run(prisma)),
  };
  const jpeg = { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [PhotosService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(PhotosService);
  });

  it('gives a replaced pet photo a new id', async () => {
    prisma.photo.upsert.mockResolvedValue({ id: 'new' });

    await expect(service.setForPet(4, 1, jpeg)).resolves.toEqual({ id: 'new' });

    expect(prisma.pet.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 4, ownerId: 1 },
      select: { id: true },
    });
    const { where, update } = prisma.photo.upsert.mock.calls[0][0];
    expect(where).toEqual({ petId: 4 });
    expect(update).toMatchObject({
      id: expect.any(String),
      contentType: 'image/jpeg',
    });
  });

  it('does not store a photo for another owner’s pet', async () => {
    prisma.pet.findUniqueOrThrow.mockRejectedValueOnce(new Error('missing'));

    await expect(service.setForPet(4, 2, jpeg)).rejects.toThrow('missing');
    expect(prisma.photo.upsert).not.toHaveBeenCalled();
  });

  it('adds sitter photos up to the limit', async () => {
    prisma.sitterProfile.findUniqueOrThrow.mockResolvedValue({ id: 10 });
    prisma.photo.count.mockResolvedValueOnce(maxSitterPhotos - 1);
    prisma.photo.create.mockResolvedValue({ id: 'a' });

    await expect(service.addForSitter(1, jpeg)).resolves.toEqual({ id: 'a' });

    prisma.photo.count.mockResolvedValueOnce(maxSitterPhotos);
    await expect(service.addForSitter(1, jpeg)).rejects.toThrow('8 photos');
    expect(prisma.photo.create).toHaveBeenCalledTimes(1);
  });

  it('removes only the caller’s photos', async () => {
    await service.removeFromPet(4, 1);
    await service.removeFromSitter('a', 1);

    expect(prisma.photo.delete.mock.calls.map(([args]) => args.where)).toEqual([
      { petId: 4, pet: { ownerId: 1 } },
      { id: 'a', sitterProfile: { userId: 1 } },
    ]);
  });
});
