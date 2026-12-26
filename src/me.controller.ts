import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { BookingsService } from './bookings.service.js';
import { CITIES } from './catalog.js';
import type { User } from './db.service.js';
import { UsersService } from './users.service.js';

const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    phone: z.string().trim().max(25),
    visibleToTravelers: z.boolean(),
    avatar: z.string().max(60_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, 'Rasm noto‘g‘ri'),
  })
  .partial();

@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService, private readonly bookings: BookingsService) {}

  @Patch()
  async update(@CurrentUser() user: User, @Body({ schema: profileSchema }) body: z.infer<typeof profileSchema>) {
    return { user: this.users.publicView(await this.users.update(user.id, body)) };
  }

  @Put('favorites/:city')
  async addFavorite(@CurrentUser() user: User, @Param('city') city: string) {
    if (!Object.hasOwn(CITIES, city)) throw new BadRequestException('Bunday shahar yo‘q');
    const saved = await this.users.update(user.id, (u) => (u.favorites = [...new Set([...u.favorites, city])]));
    return { favorites: saved.favorites };
  }

  @Delete('favorites/:city')
  async removeFavorite(@CurrentUser() user: User, @Param('city') city: string) {
    const saved = await this.users.update(user.id, (u) => (u.favorites = u.favorites.filter((c) => c !== city)));
    return { favorites: saved.favorites };
  }

  @Get('travelers')
  travelers(@CurrentUser() user: User) {
    return this.bookings.companions(user.id);
  }
}
