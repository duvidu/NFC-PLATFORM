
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import * as express from 'express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ==========================================
  // STATIC FILE UPLOADS
  // ==========================================

  app.use(
    '/uploads',
    express.static(join(process.cwd(), 'uploads')),
  );

  // ==========================================
  // API PREFIX
  // ==========================================

  app.setGlobalPrefix('api');

  // ==========================================
  // CORS CONFIGURATION
  // ==========================================

  const allowedOrigins = (
    process.env.FRONTEND_URL || 'http://localhost:3000'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
    ],
  });

  // ==========================================
  // GLOBAL VALIDATION
  // ==========================================

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // ==========================================
  // SERVER PORT
  // ==========================================

  const port = Number(process.env.PORT || 3001);

  await app.listen(port, '0.0.0.0');

  console.log('====================================');
  console.log('NFC PLATFORM BACKEND STARTED');
  console.log(`Port: ${port}`);
  console.log('API Prefix: /api');
  console.log(
    `Allowed Origins: ${allowedOrigins.join(', ')}`,
  );
  console.log('====================================');
}

bootstrap();
