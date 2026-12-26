import { Body, Controller, Get, HttpCode, Inject, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Authenticate, CurrentUser, PasswordHasher, Public, SignInService } from '@nestjs/authentication';
import { ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import type { User } from './db.service.js';
import { UsersService } from './users.service.js';

const email = z.email('Email noto‘g‘ri').max(120);
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Ism kamida 2 harf').max(60),
  email,
  password: z.string().min(8, 'Parol kamida 8 belgi').max(128),
});
const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly hasher: PasswordHasher,
    private readonly signInService: SignInService,
    @Inject('GOOGLE_ENABLED') private readonly googleEnabled: boolean,
  ) {}

  @Get('me')
  @Authenticate({ optional: true })
  me(@CurrentUser() user: User | null) {
    return { user: user && this.users.publicView(user), googleEnabled: this.googleEnabled };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  async register(@Body({ schema: registerSchema }) body: z.infer<typeof registerSchema>) {
    const passwordHash = await this.hasher.hash(body.password);
    const user = await this.users.create({ name: body.name, email: body.email, passwordHash });
    await this.signInService.signIn(user.id, { method: 'password' });
    return { user: this.users.publicView(user) };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginSchema }) body: z.infer<typeof loginSchema>) {
    const user = await this.users.findByEmail(body.email);
    // Foydalanuvchi bo'lmasa ham hash tekshiriladi (vaqt orqali email aniqlanmasin).
    const valid = await this.hasher.verify(body.password, user?.passwordHash);
    if (!user || !valid) throw new UnauthorizedException('Email yoki parol noto‘g‘ri');
    await this.signInService.signIn(user.id, { method: 'password' });
    return { user: this.users.publicView(user) };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout() {
    await this.signInService.signOut();
  }
}
