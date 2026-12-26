import './env.js';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setupApp } from './setup.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register());
  setupApp(app);
  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  console.log(`TravelMate ishga tushdi: http://localhost:${port}`);
}
await bootstrap();
