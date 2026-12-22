import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaModule } from 'src/prisma/prisma.module';
import { PrismaService } from 'src/prisma/prisma.service';
import { AuthModule } from './auth.module';

describe('AuthModule', () => {
  const google = {
    CLIENT_ID: 'id',
    CLIENT_SECRET: 'secret',
    REDIRECT_URI: 'http://localhost:3000/auth/google/redirect',
  };

  function compile(env: Record<string, string>) {
    return Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          ignoreEnvVars: true,
          skipProcessEnv: true,
          load: [() => ({ ...google, ...env })],
        }),
        PrismaModule,
        AuthModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
  }

  function lifetime(jwt: JwtService) {
    const { iat, exp } = jwt.decode(jwt.sign({ sub: 1 }));
    return exp - iat;
  }

  const originalSecret = process.env.JWT_SECRET;
  const originalExpiry = process.env.JWT_EXPIRES_IN;

  beforeEach(() => {
    delete process.env.JWT_SECRET;
    delete process.env.JWT_EXPIRES_IN;
  });

  afterAll(() => {
    if (originalSecret !== undefined) process.env.JWT_SECRET = originalSecret;
    if (originalExpiry !== undefined)
      process.env.JWT_EXPIRES_IN = originalExpiry;
  });

  it('does not start without JWT_SECRET', async () => {
    await expect(compile({})).rejects.toThrow('JWT_SECRET');
  });

  it('signs tokens that expire after 7 days by default', async () => {
    const module = await compile({ JWT_SECRET: 'test' });

    expect(lifetime(module.get(JwtService))).toBe(7 * 24 * 60 * 60);
  });

  it('reads the token lifetime from JWT_EXPIRES_IN', async () => {
    const module = await compile({ JWT_SECRET: 'test', JWT_EXPIRES_IN: '12h' });

    expect(lifetime(module.get(JwtService))).toBe(12 * 60 * 60);
  });
});
