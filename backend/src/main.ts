
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import * as express from 'express';
import { join } from 'path';
import { mkdirSync } from 'fs';

// ==========================================
// APPLICATION BOOTSTRAP
// ==========================================

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ==========================================
  // STATIC FILE UPLOADS
  // Vercel: Temporary storage (/tmp/uploads)
  // Local: Permanent local uploads directory
  // ==========================================

  const uploadDirectory =
    process.env.VERCEL === '1'
      ? '/tmp/uploads'
      : join(process.cwd(), 'uploads');

  mkdirSync(uploadDirectory, { recursive: true });

  app.use(
    '/uploads',
    express.static(uploadDirectory),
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

  // ==========================================
  // STARTUP INFORMATION
  // ==========================================

  console.log('====================================');
  console.log('NFC PLATFORM BACKEND STARTED');
  console.log(`Port: ${port}`);
  console.log('API Prefix: /api');
  console.log(`Upload Directory: ${uploadDirectory}`);
  console.log(
    `Allowed Origins: ${allowedOrigins.join(', ')}`,
  );
  console.log('====================================');
}

// ==========================================
// START APPLICATION
// ==========================================

bootstrap();
