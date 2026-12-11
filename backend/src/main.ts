import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const isProduction = process.env.NODE_ENV === 'production';
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Keep logs short in production: no debug/verbose output.
    logger: isProduction ? ['error', 'warn', 'log'] : undefined,
  });

  // Render (and most hosts) sit behind one proxy hop. Without this every visitor
  // looks like the same IP, so the rate limiter would throttle all users together.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  // FRONTEND_URL may hold several comma-separated origins, e.g. the production
  // domain plus the *.vercel.app URL. Set ALLOW_VERCEL_PREVIEWS=true to also accept
  // this project's Vercel preview deployments (URLs that start with "provecho-").
  // The API uses bearer tokens, never cookies, so credentials are not allowed.
  const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const allowPreviews = process.env.ALLOW_VERCEL_PREVIEWS === 'true';
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      if (allowPreviews && /^https:\/\/provecho-[a-z0-9-]+\.vercel\.app$/.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Interactive API docs are handy locally but map every endpoint for attackers,
  // so they are off in production unless ENABLE_API_DOCS=true.
  if (!isProduction || process.env.ENABLE_API_DOCS === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Provecho API')
      .setDescription('Bringing Surplus Food to Every Table — REST API Documentation')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`Provecho backend running on port ${port}`);
}

bootstrap();
