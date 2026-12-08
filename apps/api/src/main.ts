import 'dotenv/config';

import { ConsoleLogger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';

import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule, ObserveInstrument } from './app.module.js';

import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor.js';
import { RequestLoggingInterceptor } from './common/interceptors/request-logging.interceptor.js';
async function bootstrap() {
  const isProduction = process.env.NODE_ENV === 'production';
  const frontendOrigin = process.env.FRONTEND_ORIGIN;

  if (!frontendOrigin) {
    throw new Error('FRONTEND_ORIGIN environment variable is required');
  }

  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    instrument: ObserveInstrument,
    logger: new ConsoleLogger({
      json: true,
    }),
  });

  // Request payload limits
  app.use(json({ limit: '1mb' }));

  app.use(
    urlencoded({
      extended: true,
      limit: '100kb',
    }),
  );

  // HTTP security headers
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Cookie parsing
  app.use(cookieParser());

  // Strict CORS configuration
  app.enableCors({
    origin: frontendOrigin,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID'],
    maxAge: 600,
  });

  // Global API prefix
  app.setGlobalPrefix('api/v1');

  // Global request validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger documentation (development only)
  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Premium E-commerce API')
      .setDescription('API documentation for the Premium E-commerce platform')
      .setVersion('v1')
      .addServer('/')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('api/docs', app, document);
  }

  // Graceful shutdown
  app.enableShutdownHooks();

  // Global exception handling
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global response transformation
  app.useGlobalInterceptors(
    new TransformResponseInterceptor(),
    new RequestLoggingInterceptor(),
  );

  const port = Number(process.env.PORT ?? 3001);

  await app.listen(port, '0.0.0.0');
}

await bootstrap();
