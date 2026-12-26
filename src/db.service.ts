import { Injectable } from '@nestjs/common';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { SessionRecord } from '@nestjs/authentication';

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

interface Data {
  users: User[];
  bookings: Booking[];
  messages: Message[];
  sessions: SessionRecord[];
}

/** Kichik loyiha uchun JSON fayl "baza". Katta yuklamada PostgreSQL ga almashtiring. */
@Injectable()
export class DbService {
  private readonly file = resolve(process.env.DATA_FILE || 'data/db.json');
  readonly data: Data = { users: [], bookings: [], messages: [], sessions: [] };

  constructor() {
    if (!existsSync(this.file)) return;
    Object.assign(this.data, JSON.parse(readFileSync(this.file, 'utf8')));
    for (const s of this.data.sessions) {
      s.createdAt = new Date(s.createdAt);
      s.expiresAt = new Date(s.expiresAt);
      s.lastActiveAt = new Date(s.lastActiveAt);
    }
  }

  save() {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify(this.data), { mode: 0o600 });
    renameSync(`${this.file}.tmp`, this.file);
  }
}
