import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  AuthenticationStorage,
  SessionCookieProvider,
  type OidcStateStore,
  type OidcTransaction,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { DbService, type User } from './db.service.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

/** Sessiya cookie orqali kirish. Sessiyalar va Google tranzaksiyalari bazada turadi. */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> implements SessionStore, OidcStateStore {
  constructor(
    private readonly db: DbService,
    registry: AuthenticationRegistry,
    storage: AuthenticationStorage,
  ) {
    super();
    registry.registerProvider(this);
    storage.registerSource({ sessions: this, oidcStates: this });
  }

  async validate(session: SessionRecord) {
    return (await this.db.read()).users.find((u) => u.id === session.userId) ?? null;
  }

  async getSession(id: string) {
    const found = (await this.db.read()).sessions.find((s) => s.id === id);
    return found && { ...found };
  }

  async createSession(record: SessionRecord) {
    await this.db.update((data) => {
      const now = Date.now();
      data.sessions = data.sessions.filter((s) => s.expiresAt.getTime() > now);
      data.sessions.push({ ...record });
    });
  }

  async touchSession(id: string, lastActiveAt: Date) {
    await this.db.update((data) => {
      const s = data.sessions.find((x) => x.id === id);
      if (s && s.lastActiveAt < lastActiveAt) s.lastActiveAt = lastActiveAt;
    });
  }

  async deleteSession(id: string) {
    return this.db.update((data) => {
      const before = data.sessions.length;
      data.sessions = data.sessions.filter((s) => s.id !== id);
      return data.sessions.length < before;
    });
  }

  async listUserSessions(userId: string) {
    return (await this.db.read()).sessions.filter((s) => s.userId === userId).map((s) => ({ ...s }));
  }

  async deleteUserSessions(userId: string) {
    await this.db.update((data) => {
      data.sessions = data.sessions.filter((s) => s.userId !== userId);
    });
  }

  async saveOidcState(transaction: OidcTransaction) {
    await this.db.update((data) => {
      data.oidcStates = data.oidcStates.filter((t) => t.expiresAt > transaction.createdAt).slice(-500);
      data.oidcStates.push({ ...transaction });
    });
  }

  async consumeOidcState(state: string) {
    // Begona callback so'rovlari bazaga yozmasin.
    if (!(await this.db.read()).oidcStates.some((t) => t.state === state)) return undefined;
    return this.db.update((data) => {
      const found = data.oidcStates.find((t) => t.state === state);
      data.oidcStates = data.oidcStates.filter((t) => t.state !== state);
      return found;
    });
  }
}
