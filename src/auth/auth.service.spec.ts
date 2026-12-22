import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Profile } from 'passport';
import { PrismaService } from 'src/prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: { user: { upsert: jest.Mock } };

  beforeEach(async () => {
    prisma = { user: { upsert: jest.fn() } };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('signs in an active user and refuses a deleted one', async () => {
    const profile = {
      id: 'google-1',
      emails: [{ value: 'a@b.test' }],
    } as unknown as Profile;
    const active = { id: 1, isActive: true, deletedAt: null };
    prisma.user.upsert.mockResolvedValueOnce(active);
    await expect(service.validateUser(profile)).resolves.toBe(active);

    prisma.user.upsert.mockResolvedValueOnce({
      id: 1,
      isActive: false,
      deletedAt: new Date(),
    });
    await expect(service.validateUser(profile)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
