import { Module } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { AllExceptionsFilter, UserRole } from '@food-delivery/shared';
import { APP_CONFIG } from '../config/app-config';
import { PhoneVerificationService } from '../services/phone-verification.service';
import { UsersService } from '../services/users.service';
import { UsersController } from './users.controller';

const userId = '11111111-1111-41d4-a716-446655440000';

const usersService = {
  getProfileById: jest.fn(),
};

@Module({
  imports: [JwtModule.register({ secret: 'test-jwt-secret' })],
  controllers: [UsersController],
  providers: [
    { provide: UsersService, useValue: usersService },
    { provide: PhoneVerificationService, useValue: { startPasswordReset: jest.fn(), verifyPasswordReset: jest.fn() } },
    { provide: APP_CONFIG, useValue: {} },
    { provide: 'REDIS_CLIENT', useValue: { incr: jest.fn().mockResolvedValue(1), expire: jest.fn().mockResolvedValue(1), ttl: jest.fn().mockResolvedValue(1) } },
    Reflector,
  ],
})
class UsersControllerTestModule {}

describe('UsersController HTTP boundaries', () => {
  let app: Awaited<ReturnType<typeof NestFactory.create>>;
  let jwt: JwtService;
  let baseUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(UsersControllerTestModule, {
      logger: false,
      abortOnError: false,
    });
    app.useGlobalFilters(new AllExceptionsFilter({ log: jest.fn() } as any));
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
    jwt = app.get(JwtService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  function token(sub: string, role: UserRole): string {
    return jwt.sign({ sub, email: `${sub}@example.com`, role });
  }

  it('answers 400 instead of a 500 when the user id is not a uuid (#343)', async () => {
    const response = await fetch(`${baseUrl}/users/not-a-uuid`, {
      headers: { Authorization: `Bearer ${token(userId, UserRole.CUSTOMER)}` },
    });

    expect(response.status).toBe(400);
    expect(usersService.getProfileById).not.toHaveBeenCalled();
  });
});
