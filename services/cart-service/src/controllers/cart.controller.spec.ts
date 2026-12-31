import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { AllExceptionsFilter, RateLimitGuard, RateLimiterService, UserRole } from '@food-delivery/shared';
import { APP_CONFIG } from '../config/app-config';
import { CartService } from '../services/cart.service';
import { CartController } from './cart.controller';

const menuItemId = '550e8400-e29b-41d4-a716-446655440000';

const cartService = {
  updateItemQuantity: jest.fn(),
  removeItem: jest.fn(),
};

@Module({
  imports: [JwtModule.register({ secret: 'test-jwt-secret' })],
  controllers: [CartController],
  providers: [
    { provide: CartService, useValue: cartService },
    RateLimitGuard,
    { provide: RateLimiterService, useValue: { incrementAndCheck: jest.fn().mockResolvedValue(true) } },
    { provide: APP_CONFIG, useValue: {} },
    { provide: 'REDIS_CLIENT', useValue: { incr: jest.fn().mockResolvedValue(1), expire: jest.fn().mockResolvedValue(1), ttl: jest.fn().mockResolvedValue(1) } },
  ],
})
class CartControllerTestModule {}

describe('CartController HTTP boundaries', () => {
  let app: Awaited<ReturnType<typeof NestFactory.create>>;
  let jwt: JwtService;
  let baseUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(CartControllerTestModule, {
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

  it('answers 400 instead of a 500 when the menu item id is not a uuid (#343)', async () => {
    const response = await fetch(`${baseUrl}/cart/items/not-a-uuid`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token('22222222-2222-41d4-a716-446655440000', UserRole.CUSTOMER)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ quantity: 2 }),
    });

    expect(response.status).toBe(400);
    expect(cartService.updateItemQuantity).not.toHaveBeenCalled();
  });
});
