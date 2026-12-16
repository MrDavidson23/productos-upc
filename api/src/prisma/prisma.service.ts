import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * En Prisma 7 el PrismaClient ya no se conecta solo con DATABASE_URL: necesita
 * un driver adapter explícito (ver ia/prompts/04-esquema.md / 05-seed.md).
 * Un único PrismaService, inyectado en todos los módulos vía PrismaModule
 * (@Global), para no repetir esta construcción en cada feature module.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(configService: ConfigService) {
    super({
      adapter: new PrismaPg({ connectionString: configService.getOrThrow<string>('DATABASE_URL') }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
