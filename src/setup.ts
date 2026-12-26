import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';

export function setupApp(app: NestExpressApplication) {
  // Vercel proksi ortida: rate limit haqiqiy IP bo'yicha ishlasin.
  if (process.env.VERCEL) app.set('trust proxy', 1);
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useBodyParser('json', { limit: '300kb' }); // kichraytirilgan avatar uchun
  app.useStaticAssets(join(process.cwd(), 'public'));
}
