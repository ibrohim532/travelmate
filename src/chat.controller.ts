import { Body, Controller, Get, HttpCode, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import { CITIES } from './catalog.js';
import { ChatService } from './chat.service.js';
import type { User } from './db.service.js';

const messageSchema = z.object({ text: z.string().trim().min(1).max(500) });

const room = (value: string) => {
  if (value !== 'umumiy' && !Object.hasOwn(CITIES, value)) throw new NotFoundException('Bunday xona yo‘q');
  return value;
};

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get(':room')
  list(@CurrentUser() user: User, @Param('room') name: string) {
    return this.chat.list(room(name), user);
  }

  @Post(':room')
  @HttpCode(204)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  async send(@CurrentUser() user: User, @Param('room') name: string, @Body({ schema: messageSchema }) body: z.infer<typeof messageSchema>) {
    await this.chat.add(room(name), user, body.text);
  }
}
