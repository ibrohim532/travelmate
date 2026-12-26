import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { BUSINESS_FACTOR, BUSINESS_ROWS, ROWS, departed, flightsFor } from './catalog.js';
import { DbService, type Booking, type User } from './db.service.js';

export interface NewBooking {
  from: string;
  to: string;
  flightNumber: string;
  date: string;
  cabin: 'Economy' | 'Business';
  phone: string;
  passengers: { name: string; seat: string }[];
}

const CHECKLIST = ['Pasport va viza', 'Chipta (boarding pass)', 'Telefon zaryadlagichi', 'Dori-darmonlar', 'Mehmonxona broni'];

@Injectable()
export class BookingsService {
  constructor(private readonly db: DbService) {}

  private status(b: Booking) {
    return b.cancelled ? 'cancelled' : departed(b.from, b.date, b.time) ? 'completed' : 'upcoming';
  }

  listFor(userId: string) {
    return this.db.data.bookings
      .filter((b) => b.userId === userId)
      .map((b) => ({ ...b, status: this.status(b) }))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }

  findOwn(userId: string, id: string) {
    // Birovning broni ham "topilmadi" — mavjudligi oshkor bo'lmaydi.
    const booking = this.db.data.bookings.find((b) => b.id === id && b.userId === userId);
    if (!booking) throw new NotFoundException('Bron topilmadi');
    return booking;
  }

  takenSeats(flightId: string, date: string) {
    return this.db.data.bookings
      .filter((b) => b.flightId === flightId && b.date === date && !b.cancelled)
      .map((b) => b.seat);
  }

  create(user: User, input: NewBooking) {
    const flight = flightsFor(input.from, input.to).find((f) => f.number === input.flightNumber);
    if (!flight) throw new BadRequestException('Bunday reys yo‘q');
    if (departed(input.from, input.date, flight.time)) throw new BadRequestException('Bu reys allaqachon uchib ketgan');

    const taken = new Set(this.takenSeats(flight.id, input.date));
    for (const { seat } of input.passengers) {
      const row = Number(seat.slice(0, -1));
      const business = input.cabin === 'Business';
      if (row < (business ? 1 : BUSINESS_ROWS + 1) || row > (business ? BUSINESS_ROWS : ROWS)) {
        throw new BadRequestException(`${seat} joyi ${input.cabin} salonida emas`);
      }
      if (taken.has(seat)) throw new ConflictException(`${seat} joyi allaqachon band`);
      taken.add(seat);
    }

    // Narx faqat serverda hisoblanadi.
    const price = Math.round(flight.price * (input.cabin === 'Business' ? BUSINESS_FACTOR : 1));
    const created: Booking[] = input.passengers.map((p) => ({
      id: `TM-${randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      flightId: flight.id,
      flightNumber: flight.number,
      airline: flight.airline,
      from: input.from,
      to: input.to,
      date: input.date,
      time: flight.time,
      arrival: flight.arrival,
      cabin: input.cabin,
      passenger: p.name,
      phone: input.phone,
      seat: p.seat,
      price,
      cancelled: false,
      checklist: CHECKLIST.map((text) => ({ text, done: false })),
    }));
    this.db.data.bookings.push(...created);
    this.db.save();
    return created;
  }

  cancel(userId: string, id: string) {
    const booking = this.findOwn(userId, id);
    if (this.status(booking) !== 'upcoming') throw new BadRequestException('Bu bronni bekor qilib bo‘lmaydi');
    booking.cancelled = true;
    this.db.save();
  }

  setChecklist(userId: string, id: string, checklist: Booking['checklist']) {
    this.findOwn(userId, id).checklist = checklist;
    this.db.save();
  }

  /** Xuddi shu reys yo'nalishi va sanada, o'zini ko'rsatishga rozi bo'lganlar. */
  companions(userId: string) {
    const trips = this.listFor(userId).filter((b) => b.status === 'upcoming');
    const unique = new Map(trips.map((t) => [`${t.from}-${t.to}-${t.date}`, t]));
    return [...unique.values()].map((trip) => {
      const ids = new Set(
        this.db.data.bookings
          .filter((b) => !b.cancelled && b.userId !== userId && b.from === trip.from && b.to === trip.to && b.date === trip.date)
          .map((b) => b.userId),
      );
      const people = this.db.data.users
        .filter((u) => ids.has(u.id) && u.visibleToTravelers)
        .map((u) => ({ name: u.name.split(' ')[0], avatar: u.avatar ?? null }));
      return { from: trip.from, to: trip.to, date: trip.date, people };
    });
  }
}
