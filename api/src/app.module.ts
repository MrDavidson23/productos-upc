import * as path from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    // DATABASE_URL/JWT_SECRET/JWT_EXPIRES_IN viven en el .env de la raíz del
    // repo (un único .env para Docker Compose y la API, CLAUDE.md), no en
    // api/. Se asume cwd = api/ (así lo deja siempre `npm run <script>`).
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: path.resolve(process.cwd(), '..', '.env'),
    }),
    PrismaModule,
    CategoriesModule,
    ProductsModule,
    UsersModule,
    AuthModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
