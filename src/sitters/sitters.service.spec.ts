import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { AvailabilityService } from 'src/availability/availability.service';
import { ReviewsService } from 'src/reviews/reviews.service';
import {
  ownSitterServices,
  publicSitterServices,
} from 'src/service-types/sitter-services.include';
import { CreateSitterProfileDto } from './dto/create-sitter-profile.dto';
import { SittersService } from './sitters.service';

describe('SittersService', () => {
  let service: SittersService;
  let prisma: {
    user: { findMany: jest.Mock };
    sitterProfile: {
      findUniqueOrThrow: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };

  let availability: { findFreeProfiles: jest.Mock };
  let reviews: { summarizeForUsers: jest.Mock };

  const userId = 1;
  const otherUserId = 2;

  function missingRecord() {
    return new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: 'test',
    });
  }

  beforeEach(async () => {
    prisma = {
      user: { findMany: jest.fn() },
      sitterProfile: {
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    availability = { findFreeProfiles: jest.fn() };
    reviews = { summarizeForUsers: jest.fn().mockResolvedValue(new Map()) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SittersService,
        { provide: PrismaService, useValue: prisma },
        { provide: AvailabilityService, useValue: availability },
        { provide: ReviewsService, useValue: reviews },
      ],
    }).compile();

    service = module.get(SittersService);
  });

  it('lists other active sitters and skips the caller', async () => {
    prisma.user.findMany.mockResolvedValue([]);

    await expect(service.findAll(userId)).resolves.toEqual([]);

    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: {
        id: { not: userId },
        deletedAt: null,
        isActive: true,
        sitterProfile: { isNot: null },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        picture: true,
        sitterProfile: { include: { sitterServices: publicSitterServices } },
      },
    });
  });

  it('adds ratings and skips the availability lookup without visit times', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 2 }, { id: 3 }]);
    reviews.summarizeForUsers.mockResolvedValue(
      new Map([[2, { averageRating: 4.5, reviewCount: 2 }]]),
    );

    await expect(service.findAll(userId, { city: 'tbi' })).resolves.toEqual([
      { id: 2, averageRating: 4.5, reviewCount: 2 },
      { id: 3, averageRating: null, reviewCount: 0 },
    ]);
    expect(reviews.summarizeForUsers).toHaveBeenCalledTimes(1);
    expect(availability.findFreeProfiles).not.toHaveBeenCalled();
    expect(prisma.user.findMany.mock.calls[0][0].where.sitterProfile).toEqual({
      city: { contains: 'tbi', mode: 'insensitive' },
    });
  });

  it('keeps only the services that can take the visit', async () => {
    const walking = { id: 1, serviceType: { overnight: false } };
    const overnight = { id: 2, serviceType: { overnight: true } };
    const sitter = (id: number) => ({
      id,
      sitterProfile: { id: id * 10, sitterServices: [walking, overnight] },
    });
    prisma.user.findMany.mockResolvedValue([sitter(2), sitter(3), sitter(4)]);
    availability.findFreeProfiles.mockResolvedValue({
      daytime: new Set([20]),
      overnight: new Set([20, 30]),
    });

    const found = await service.findAll(userId, {
      startTime: '2026-10-01T10:00:00.000Z',
      endTime: '2026-10-01T12:00:00.000Z',
    });

    expect(
      found.map(({ id, sitterProfile }) => [id, sitterProfile?.sitterServices]),
    ).toEqual([
      [2, [walking, overnight]],
      [3, [overnight]],
    ]);
  });

  it('loads the caller’s profile and not another user’s', async () => {
    const profile = { id: 10, userId, description: 'Walks' };
    prisma.sitterProfile.findUniqueOrThrow.mockResolvedValue(profile);

    await expect(service.findProfile(userId)).resolves.toBe(profile);
    expect(prisma.sitterProfile.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { userId },
      include: { sitterServices: ownSitterServices },
    });

    prisma.sitterProfile.findUniqueOrThrow.mockRejectedValue(missingRecord());
    await expect(service.findProfile(otherUserId)).rejects.toMatchObject({
      code: 'P2025',
    });
    expect(prisma.sitterProfile.findUniqueOrThrow).toHaveBeenLastCalledWith({
      where: { userId: otherUserId },
      include: { sitterServices: ownSitterServices },
    });
  });

  it('creates a profile for the caller and ignores a forged user id', async () => {
    prisma.sitterProfile.create.mockResolvedValue({ id: 10, userId });

    await service.createProfile(userId, {
      description: 'Walks',
      experienceYears: 3,
      timezone: 'Asia/Tbilisi',
      userId: otherUserId,
    } as CreateSitterProfileDto);

    expect(prisma.sitterProfile.create).toHaveBeenCalledWith({
      data: {
        userId,
        description: 'Walks',
        experienceYears: 3,
        timezone: 'Asia/Tbilisi',
      },
      include: { sitterServices: ownSitterServices },
    });
  });

  it('lets the caller edit their own profile', async () => {
    prisma.sitterProfile.update.mockResolvedValue({
      id: 10,
      userId,
      description: 'Daycare',
    });

    await expect(
      service.updateProfile(userId, { description: 'Daycare' }),
    ).resolves.toMatchObject({ description: 'Daycare' });

    expect(prisma.sitterProfile.update).toHaveBeenCalledWith({
      where: { userId },
      data: { description: 'Daycare' },
      include: { sitterServices: ownSitterServices },
    });
  });

  it("user A cannot edit user B's sitter profile", async () => {
    prisma.sitterProfile.update.mockRejectedValue(missingRecord());

    await expect(
      service.updateProfile(otherUserId, { description: 'Stolen' }),
    ).rejects.toMatchObject({ code: 'P2025' });

    expect(prisma.sitterProfile.update).toHaveBeenCalledTimes(1);
    expect(prisma.sitterProfile.update).toHaveBeenCalledWith({
      where: { userId: otherUserId },
      data: { description: 'Stolen' },
      include: { sitterServices: ownSitterServices },
    });
  });

  it("lets the caller delete their profile and blocks another user's", async () => {
    prisma.sitterProfile.delete.mockResolvedValueOnce({ id: 10, userId });

    await expect(service.deleteProfile(userId)).resolves.toMatchObject({
      id: 10,
    });
    expect(prisma.sitterProfile.delete).toHaveBeenCalledWith({
      where: { userId },
    });

    prisma.sitterProfile.delete.mockRejectedValueOnce(missingRecord());
    await expect(service.deleteProfile(otherUserId)).rejects.toMatchObject({
      code: 'P2025',
    });
    expect(prisma.sitterProfile.delete).toHaveBeenLastCalledWith({
      where: { userId: otherUserId },
    });
  });
});
