import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  AuthenticationStorage,
  SessionCookieProvider,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { DbService, type User } from './db.service.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

/** Sessiya cookie orqali kirish. Sessiyalar bazada turadi: server qayta yonsa ham chiqib ketmaysiz. */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> implements SessionStore {
  constructor(
    private readonly db: DbService,
    registry: AuthenticationRegistry,
    storage: AuthenticationStorage,
  ) {
    super();
    registry.registerProvider(this);
    storage.registerSource({ sessions: this });
  }

  validate(session: SessionRecord) {
    return this.db.data.users.find((u) => u.id === session.userId) ?? null;
  }

  async getSession(id: string) {
    const found = this.db.data.sessions.find((s) => s.id === id);
    return found && { ...found };
  }

  async createSession(record: SessionRecord) {
    const now = Date.now();
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.expiresAt.getTime() > now);
    this.db.data.sessions.push({ ...record });
    this.db.save();
  }

  async touchSession(id: string, lastActiveAt: Date) {
    const s = this.db.data.sessions.find((x) => x.id === id);
    if (s && s.lastActiveAt < lastActiveAt) {
      s.lastActiveAt = lastActiveAt;
      this.db.save();
    }
  }

  async deleteSession(id: string) {
    const before = this.db.data.sessions.length;
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.id !== id);
    this.db.save();
    return this.db.data.sessions.length < before;
  }

  async listUserSessions(userId: string) {
    return this.db.data.sessions.filter((s) => s.userId === userId).map((s) => ({ ...s }));
  }

  async deleteUserSessions(userId: string) {
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.userId !== userId);
    this.db.save();
  }
}
