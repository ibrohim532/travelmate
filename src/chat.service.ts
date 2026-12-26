import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DbService, type User } from './db.service.js';

@Injectable()
export class ChatService {
  constructor(private readonly db: DbService) {}

  list(room: string, viewer: User) {
    return this.db.data.messages
      .filter((m) => m.room === room)
      .slice(-100)
      .map(({ userId, ...m }) => ({ ...m, mine: userId === viewer.id }));
  }

  add(room: string, user: User, text: string) {
    const message = {
      id: randomUUID(),
      room,
      userId: user.id,
      name: user.name,
      text,
      createdAt: new Date().toISOString(),
    };
    this.db.data.messages.push(message);
    this.db.data.messages = this.db.data.messages.slice(-1000);
    this.db.save();
  }
}
