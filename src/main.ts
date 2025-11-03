import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureMoment } from './common/constants/datetime.constants';
import helmet from 'helmet';

async function bootstrap() {
  // Configurar Moment.js globalmente con zona horaria de Lima, Perú
  configureMoment();
  
  const app = await NestFactory.create(AppModule);
  
  // Configurar helmet para seguridad HTTP
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  
  // Pipes globales
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: false, // Permitir propiedades adicionales
  }));

  // Configuración CORS
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // Documentación Swagger
  const config = new DocumentBuilder()
    .setTitle('API de Integración Cavali')
    .setDescription('API para integración con servicios de Cavali')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Aplicación ejecutándose en: http://localhost:${port}`);
  console.log(`Documentación Swagger disponible en: http://localhost:${port}/api/docs`);
}

bootstrap();
