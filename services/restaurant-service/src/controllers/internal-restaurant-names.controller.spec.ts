import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '@food-delivery/shared';
import { InternalRestaurantNamesController } from './internal-restaurant-names.controller';

describe('InternalRestaurantNamesController (#217 order 360)', () => {
  const restaurants = { findByIds: jest.fn().mockResolvedValue([{ id: 'r1', name: 'Nile Grill' }]) };
  const controller = new InternalRestaurantNamesController(restaurants as never);

  it('is SYSTEM-only', () => {
    expect(new Reflector().get(ROLES_KEY, InternalRestaurantNamesController.prototype.names)).toEqual([UserRole.SYSTEM]);
  });

  it('returns names only', async () => {
    const result = await controller.names({ ids: ['r1'] }, { user: { sub: 'system:order-service' } });
    expect(result).toEqual({ items: [{ id: 'r1', name: 'Nile Grill' }] });
  });

  it('refuses other services', async () => {
    await expect(controller.names({ ids: ['r1'] }, { user: { sub: 'system:driver-service' } })).rejects.toThrow('Not allowed');
  });
});
