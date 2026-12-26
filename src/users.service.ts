import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DbService, type User } from './db.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly db: DbService) {}

  async findByEmail(email: string) {
    return (await this.db.read()).users.find((u) => u.email === email.toLowerCase());
  }

  async findByGoogle(sub: string) {
    return (await this.db.read()).users.find((u) => u.googleSub === sub);
  }

  async findById(id: string) {
    return (await this.db.read()).users.find((u) => u.id === id);
  }

  create(input: Pick<User, 'email' | 'name'> & Partial<User>): Promise<User> {
    const email = input.email.toLowerCase();
    const user: User = {
      phone: '',
      visibleToTravelers: false,
      favorites: [],
      ...input,
      email,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    return this.db.update((data) => {
      if (data.users.some((u) => u.email === email)) throw new ConflictException('Bu email allaqachon ro‘yxatdan o‘tgan');
      data.users.push(user);
      return user;
    });
  }

  update(id: string, change: Partial<User> | ((user: User) => void)): Promise<User> {
    return this.db.update((data) => {
      const user = data.users.find((u) => u.id === id);
      if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
      if (typeof change === 'function') change(user);
      else Object.assign(user, change);
      return user;
    });
  }

  /** Brauzerga yuboriladigan ko'rinish: parol hash'i hech qachon chiqmaydi. */
  publicView(u: User) {
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      phone: u.phone,
      avatar: u.avatar ?? null,
      visibleToTravelers: u.visibleToTravelers,
      favorites: u.favorites,
      hasPassword: Boolean(u.passwordHash),
      hasGoogle: Boolean(u.googleSub),
      createdAt: u.createdAt,
    };
  }
}
