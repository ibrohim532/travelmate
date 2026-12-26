import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';

export function setupApp(app: NestExpressApplication) {
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useBodyParser('json', { limit: '300kb' }); // kichraytirilgan avatar uchun
  app.useStaticAssets(join(process.cwd(), 'public'));
  app.useStaticAssets(join(process.cwd(), 'node_modules/three/build'), {
    prefix: '/vendor/three/',
  });
}
