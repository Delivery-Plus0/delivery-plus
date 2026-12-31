import { Body, Controller, ForbiddenException, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsUUID } from 'class-validator';
import { JwtAuthGuard, Roles, RolesGuard, UserRole } from '@food-delivery/shared';
import { RestaurantsRepository } from '../repositories/restaurants.repository';

/** The service whose staff views show restaurant names (#217 order 360). */
export const RESTAURANT_NAME_LOOKUP_CALLERS = ['system:order-service'];

export class RestaurantNameLookupDto {
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  ids!: string[];
}

/**
 * Internal only: restaurant names for the staff Order 360 view (#217). Names only: contact
 * data and settings stay behind /admin/restaurants.
 */
@ApiExcludeController()
@Controller('internal/restaurants')
export class InternalRestaurantNamesController {
  constructor(private readonly restaurants: RestaurantsRepository) {}

  @Post('names')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SYSTEM)
  @HttpCode(HttpStatus.OK)
  async names(@Body() dto: RestaurantNameLookupDto, @Req() request: { user?: { sub?: string } }): Promise<{ items: { id: string; name: string }[] }> {
    if (!RESTAURANT_NAME_LOOKUP_CALLERS.includes(request.user?.sub ?? '')) {
      throw new ForbiddenException('Not allowed to look up names');
    }
    const restaurants = await this.restaurants.findByIds(dto.ids);
    return { items: restaurants.map((r) => ({ id: r.id, name: r.name })) };
  }
}
