import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Profile } from 'passport';
import { PrismaService } from 'src/prisma/prisma.service';
import { JwtUser } from './types/jwt-payload.type';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async validateUser(profile: Profile) {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      throw new UnauthorizedException('Google account has no email');
    }

    const picture = profile.photos?.[0]?.value;

    const user = await this.prisma.user.upsert({
      where: { googleId: profile.id },
      update: { picture },
      create: {
        email,
        googleId: profile.id,
        firstName: profile.name?.givenName,
        lastName: profile.name?.familyName,
        picture,
      },
    });

    if (!user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Account is not active');
    }

    return user;
  }

  async findActiveUser(id: number): Promise<JwtUser | null> {
    return this.prisma.user.findUnique({
      where: { id, isActive: true, deletedAt: null },
      select: { id: true, email: true, role: true },
    });
  }

  async findUser(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    return user;
  }

  async generateJwtToken(user: Pick<JwtUser, 'id' | 'email'>) {
    const payload = { sub: user.id, email: user.email };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
      },
    };
  }
}
