import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { UserRole } from 'generated/prisma/client';
import { JwtUser } from '../types/jwt-payload.type';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  async canActivate(context: ExecutionContext) {
    const activate = (await super.canActivate(context)) as boolean;
    const request = context.switchToHttp().getRequest();
    await super.logIn(request);
    return activate;
  }
}

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}

/** Lets visitors through without a user. A token that is sent must still be valid. */
@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  canActivate(context: ExecutionContext) {
    const { headers } = context.switchToHttp().getRequest<Request>();
    return headers.authorization ? super.canActivate(context) : true;
  }
}

/** Use after JwtAuthGuard, which loads the role from the database on every request. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { user } = context.switchToHttp().getRequest<{ user?: JwtUser }>();
    return user?.role === UserRole.ADMIN;
  }
}
