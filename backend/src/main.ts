
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as express from 'express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);


  app.use(
    '/uploads',
    express.static(join(process.cwd(), 'uploads')),
  );

  // API prefix
  app.setGlobalPrefix('api');



  // Frontend communication
  app.enableCors({
    origin: 'http://localhost:3000',
    credentials: true,
  });

  // Global request validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT ?? 3001;

  await app.listen(port);

  console.log(`Backend running: http://localhost:${port}/api`);
}

bootstrap();
