import { DynamicModule, Module, Provider } from '@nestjs/common';
import { AuthenticationModule, google } from '@nestjs/authentication';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { DbService } from './db.service.js';
import { FlightsController } from './flights.controller.js';
import { GoogleAccountResolver } from './google.resolver.js';
import { GoogleController } from './google.controller.js';
import { MeController } from './me.controller.js';
import { SessionAuth } from './session.auth.js';
import { UsersService } from './users.service.js';

@Module({})
export class AppModule {
  // Sozlamalar chaqirilganda o'qiladi, shuning uchun .env va testlar ishlaydi.
  static register(): DynamicModule {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const appUrl = (
      process.env.APP_URL || (vercelHost ? `https://${vercelHost}` : `http://localhost:${process.env.PORT || 3000}`)
    ).replace(/\/+$/, '');
    const googleEnabled = Boolean(clientId && clientSecret);
    const providers: Provider[] = [
      DbService,
      UsersService,
      SessionAuth,
      BookingsService,
      ChatService,
      { provide: 'GOOGLE_ENABLED', useValue: googleEnabled },
    ];
    if (googleEnabled) providers.push(GoogleAccountResolver);

    return {
      module: AppModule,
      imports: [
        AuthenticationModule.forRoot({
          session: {
            absoluteTtl: '14d',
            idleTtl: '7d',
            cookie: { secure: appUrl.startsWith('https://') },
          },
          // Ishlatilmaydigan qismlar (refresh token) uchun xotira yetadi.
          allowInMemoryStorage: true,
          ...(googleEnabled && {
            oidc: {
              callbackUrl: `${appUrl}/auth/google/callback`,
              providers: {
                google: google({ clientId: clientId!, clientSecret: clientSecret! }),
              },
              redirectAfterLogin: '/profile.html',
              cookie: { secure: appUrl.startsWith('https://') },
            },
          }),
        }),
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }]),
      ],
      controllers: [
        AuthController,
        GoogleController,
        MeController,
        FlightsController,
        BookingsController,
        ChatController,
      ],
      providers,
    };
  }
}
