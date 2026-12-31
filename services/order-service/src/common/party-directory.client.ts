import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '../config/app-config';
import { SystemTokenService } from './system-token.service';

const LOOKUP_TIMEOUT_MS = 3000;

export interface PartyName {
  id: string;
  name: string;
}

/**
 * #217: the party names of the staff Order 360 view, over internal SYSTEM routes (ADR 001).
 * Names only: contact data stays behind user-service's /admin route, restaurant settings stay
 * behind restaurant-service's /admin route. When a directory doesn't answer, its party is null
 * — shown as unavailable, never made up.
 */
@Injectable()
export class PartyDirectoryClient {
  private readonly logger = new Logger(PartyDirectoryClient.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly systemToken: SystemTokenService,
  ) {}

  /** The customer's full name, from user-service's internal names route (#214 route, #217 caller). */
  async customerName(userId: string): Promise<PartyName | null> {
    const url = `${this.config.userServiceUrl}/internal/users/names`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: await this.systemToken.mint() },
        body: JSON.stringify({ ids: [userId] }),
        signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
      });
      if (!response.ok) {
        this.logger.warn(`party.lookup_failed status=${response.status} path=${new URL(url).pathname}`);
        return null;
      }
      const body = (await response.json()) as { items?: { id: string; fullName: string }[] };
      const match = body.items?.[0];
      return match ? { id: match.id, name: match.fullName } : null;
    } catch (error) {
      this.logger.warn(`party.lookup_failed ${error instanceof Error ? error.name : 'error'} path=${new URL(url).pathname}`);
      return null;
    }
  }

  /** The restaurant's name, from restaurant-service's internal names route (#217). */
  async restaurantName(restaurantId: string): Promise<PartyName | null> {
    const url = `${this.config.restaurantServiceUrl}/internal/restaurants/names`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: await this.systemToken.mint() },
        body: JSON.stringify({ ids: [restaurantId] }),
        signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
      });
      if (!response.ok) {
        this.logger.warn(`party.lookup_failed status=${response.status} path=${new URL(url).pathname}`);
        return null;
      }
      const body = (await response.json()) as { items?: PartyName[] };
      return body.items?.[0] ?? null;
    } catch (error) {
      this.logger.warn(`party.lookup_failed ${error instanceof Error ? error.name : 'error'} path=${new URL(url).pathname}`);
      return null;
    }
  }
}
