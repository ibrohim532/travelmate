import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { OidcTransaction, SessionRecord } from '@nestjs/authentication';
import pg from 'pg';

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  passwordHash?: string;
  googleSub?: string;
  avatar?: string;
  visibleToTravelers: boolean;
  favorites: string[];
  createdAt: string;
}

export interface Booking {
  id: string;
  userId: string;
  flightId: string;
  flightNumber: string;
  airline: string;
  from: string;
  to: string;
  date: string;
  time: string;
  arrival: string;
  cabin: 'Economy' | 'Business';
  passenger: string;
  phone: string;
  seat: string;
  price: number;
  cancelled: boolean;
  checklist: { text: string; done: boolean }[];
}

export interface Message {
  id: string;
  room: string;
  userId: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface Data {
  users: User[];
  bookings: Booking[];
  messages: Message[];
  sessions: SessionRecord[];
  oidcStates: OidcTransaction[];
}

const empty = (): Data => ({ users: [], bookings: [], messages: [], sessions: [], oidcStates: [] });

/** JSON'dan o'qilgan sana satrlarini yana Date'ga aylantiradi. */
function revive(raw: Partial<Data>): Data {
  const data = { ...empty(), ...raw };
  for (const s of data.sessions) {
    s.createdAt = new Date(s.createdAt);
    s.expiresAt = new Date(s.expiresAt);
    s.lastActiveAt = new Date(s.lastActiveAt);
  }
  for (const t of data.oidcStates) {
    t.createdAt = new Date(t.createdAt);
    t.expiresAt = new Date(t.expiresAt);
  }
  return data;
}

/**
 * Barcha ma'lumot bitta JSON hujjatda.
 * - DATABASE_URL bo'lsa: Postgres (Vercel uchun). Versiya raqami bir vaqtdagi yozuvlarni himoyalaydi.
 * - bo'lmasa: lokal fayl (bitta server).
 * Kichik loyiha uchun yetarli; foydalanuvchilar ko'paysa alohida jadvallarga o'ting.
 */
@Injectable()
export class DbService implements OnModuleDestroy {
  private readonly pool?: pg.Pool;
  private readonly file = resolve(process.env.DATA_FILE || 'data/db.json');
  private cache: { version: number; data: Data } = { version: -1, data: empty() };
  private ready?: Promise<unknown>;

  constructor() {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (url) {
      this.pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5000 });
      this.pool.on('error', (error) => console.error('Postgres:', error.message));
    } else if (process.env.VERCEL) {
      throw new Error('Vercel uchun DATABASE_URL kerak (Storage → Neon Postgres ulang).');
    } else if (existsSync(this.file)) {
      this.cache = { version: 0, data: revive(JSON.parse(readFileSync(this.file, 'utf8'))) };
    }
  }

  async onModuleDestroy() {
    await this.pool?.end();
  }

  /** Joriy holat. Qaytgan obyektni o'zgartirmang: yozish uchun update() ishlating. */
  async read(): Promise<Data> {
    return this.pool ? (await this.load()).data : this.cache.data;
  }

  /**
   * O'zgartirish atomik: change() xato tashlasa hech narsa saqlanmaydi.
   * Boshqa so'rov oldinroq yozgan bo'lsa, yangi ma'lumot ustida qayta bajariladi,
   * shuning uchun change() tashqi ta'sirsiz (sinxron) bo'lishi kerak.
   */
  async update<T>(change: (data: Data) => T): Promise<T> {
    if (!this.pool) {
      const data = structuredClone(this.cache.data);
      const result = change(data);
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(`${this.file}.tmp`, JSON.stringify(data), { mode: 0o600 });
      renameSync(`${this.file}.tmp`, this.file);
      this.cache = { version: 0, data };
      return result;
    }
    for (let attempt = 0; attempt < 30; attempt++) {
      const { version, data: current } = await this.load();
      const data = structuredClone(current);
      const result = change(data);
      const written = await this.pool.query(
        'UPDATE app_state SET data = $1, version = version + 1 WHERE id = 1 AND version = $2',
        [JSON.stringify(data), version],
      );
      if (written.rowCount === 1) {
        this.cache = { version: version + 1, data };
        return result;
      }
      await new Promise((done) => setTimeout(done, Math.random() * 20 * (attempt + 1)));
    }
    throw new ServiceUnavailableException('Server band, qayta urinib ko‘ring');
  }

  private async load() {
    this.ready ??= this.createTable().catch((error) => {
      this.ready = undefined;
      throw error;
    });
    await this.ready;
    // Versiya o'zgarmagan bo'lsa hujjat qayta yuklanmaydi.
    const { rows } = await this.pool!.query(
      'SELECT version, CASE WHEN version <> $1 THEN data END AS data FROM app_state WHERE id = 1',
      [this.cache.version],
    );
    const { version, data } = rows[0];
    if (data) this.cache = { version, data: revive(data) };
    return this.cache;
  }

  private async createTable() {
    // Bir nechta server birdan ishga tushsa ham to'qnashmasin.
    await this.pool!.query(`
      SELECT pg_advisory_xact_lock(7421);
      CREATE TABLE IF NOT EXISTS app_state (id int PRIMARY KEY, version int NOT NULL, data jsonb NOT NULL);
      INSERT INTO app_state VALUES (1, 0, '{}') ON CONFLICT DO NOTHING;
    `);
  }
}
