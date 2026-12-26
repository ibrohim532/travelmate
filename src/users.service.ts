import { ConflictException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DbService, type User } from './db.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly db: DbService) {}

  findByEmail(email: string) {
    return this.db.data.users.find((u) => u.email === email.toLowerCase());
  }

  findByGoogle(sub: string) {
    return this.db.data.users.find((u) => u.googleSub === sub);
  }

  findById(id: string) {
    return this.db.data.users.find((u) => u.id === id);
  }

  create(input: Pick<User, 'email' | 'name'> & Partial<User>): User {
    const email = input.email.toLowerCase();
    if (this.findByEmail(email)) throw new ConflictException('Bu email allaqachon ro‘yxatdan o‘tgan');
    const user: User = {
      phone: '',
      visibleToTravelers: false,
      favorites: [],
      ...input,
      email,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.db.data.users.push(user);
    this.db.save();
    return user;
  }

  update(user: User, patch: Partial<User>) {
    Object.assign(user, patch);
    this.db.save();
    return user;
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
