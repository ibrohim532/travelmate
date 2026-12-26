import { Controller, Get, HttpException, Inject, Query, Redirect } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { Authenticate, OidcService, Public } from '@nestjs/authentication';

@Controller('auth/google')
export class GoogleController {
  constructor(
    private readonly moduleRef: ModuleRef,
    @Inject('GOOGLE_ENABLED') private readonly enabled: boolean,
  ) {}

  private get oidc() {
    return this.moduleRef.get(OidcService, { strict: false });
  }

  @Public()
  @Get()
  @Redirect()
  async login() {
    if (!this.enabled) return { url: '/login.html?error=google_not_configured' };
    return this.safe(() => this.oidc.start('google'));
  }

  /** Profildan "Google'ni ulash" (faqat kirgan foydalanuvchi). */
  @Authenticate()
  @Get('link')
  @Redirect()
  async link() {
    if (!this.enabled) return { url: '/profile.html?error=google_not_configured' };
    return this.safe(() => this.oidc.start('google', { link: true, redirectTo: '/profile.html?linked=1' }));
  }

  @Public()
  @Get('callback')
  @Redirect()
  async callback(@Query() query: Record<string, string>) {
    if (!this.enabled) return { url: '/login.html?error=google_not_configured' };
    return this.safe(() => this.oidc.finish('google', query));
  }

  private async safe(run: () => Promise<{ url: string }>) {
    try {
      return { url: (await run()).url };
    } catch (error) {
      const code = error instanceof HttpException ? error.message : '';
      const known = ['use_password', 'email_unverified', 'google_taken'];
      return { url: `/login.html?error=${known.includes(code) ? code : 'google_failed'}` };
    }
  }
}
