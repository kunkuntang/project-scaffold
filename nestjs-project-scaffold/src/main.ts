import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  const swaggerEnabled =
    process.env.SWAGGER_ENABLED ??
    String((process.env.NODE_ENV ?? 'development') === 'development');

    console.log('swaggerEnabled', swaggerEnabled);
  if (swaggerEnabled === 'true') {
    const config = new DocumentBuilder()
      .setTitle('用户服务 API')
      .setDescription('认证、密码找回与用户管理接口')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup(
      'docs',
      app,
      () => SwaggerModule.createDocument(app, config),
      {
        jsonDocumentUrl: '/docs/openapi.json',
        raw: ['json'],
      },
    );
  }

  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
