import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DbService, type User } from './db.service.js';

@Injectable()
export class ChatService {
  constructor(private readonly db: DbService) {}

  async list(room: string, viewer: User) {
    return (await this.db.read()).messages
      .filter((m) => m.room === room)
      .slice(-100)
      .map(({ userId, ...m }) => ({ ...m, mine: userId === viewer.id }));
  }

  add(room: string, user: User, text: string) {
    const message = { id: randomUUID(), room, userId: user.id, name: user.name, text, createdAt: new Date().toISOString() };
    return this.db.update((data) => {
      data.messages = [...data.messages, message].slice(-500);
    });
  }
}
