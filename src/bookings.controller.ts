import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import QRCode from 'qrcode';
import { z } from 'zod';
import { BookingsService } from './bookings.service.js';
import type { User } from './db.service.js';

const bookingSchema = z.object({
  from: z.string().length(3),
  to: z.string().length(3),
  flightNumber: z.string().max(10),
  date: z.iso.date('Sana noto‘g‘ri'),
  cabin: z.enum(['Economy', 'Business']),
  phone: z.string().trim().min(7, 'Telefon raqamini kiriting').max(25),
  passengers: z
    .array(z.object({ name: z.string().trim().min(2, 'Yo‘lovchi ismini kiriting').max(60), seat: z.string().regex(/^([1-9]|1[0-8])[A-D]$/) }))
    .min(1)
    .max(5),
});

const checklistSchema = z.object({
  items: z.array(z.object({ text: z.string().trim().min(1).max(80), done: z.boolean() })).max(30),
});

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.bookings.listFor(user.id);
  }

  @Public()
  @Get('seats')
  seats(@Query('flightId') flightId: string, @Query('date') date: string) {
    return this.bookings.takenSeats(flightId, date);
  }

  @Post()
  create(@CurrentUser() user: User, @Body({ schema: bookingSchema }) body: z.infer<typeof bookingSchema>) {
    return this.bookings.create(user, body);
  }

  @Patch(':id/cancel')
  @HttpCode(204)
  async cancel(@CurrentUser() user: User, @Param('id') id: string) {
    await this.bookings.cancel(user.id, id);
  }

  @Put(':id/checklist')
  @HttpCode(204)
  async checklist(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body({ schema: checklistSchema }) body: z.infer<typeof checklistSchema>,
  ) {
    await this.bookings.setChecklist(user.id, id, body.items);
  }

  @Get(':id/qr')
  @Header('Content-Type', 'image/svg+xml')
  async qr(@CurrentUser() user: User, @Param('id') id: string) {
    const b = await this.bookings.findOwn(user.id, id);
    return QRCode.toString(`TRAVELMATE|${b.id}|${b.flightNumber}|${b.from}-${b.to}|${b.date}|${b.seat}`, { type: 'svg', margin: 1 });
  }
}
