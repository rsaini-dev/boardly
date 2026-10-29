import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: 'http://localhost:4200' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,            // strips properties not in the DTO
      forbidNonWhitelisted: true, // rejects them with a 400 instead
      transform: true,            // runs the @Transform decorators below
      }),
  );

  await app.listen(config.get<number>('PORT')!);
}
bootstrap();