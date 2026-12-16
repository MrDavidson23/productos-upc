// Config de Prisma 7. Desde esta versión Prisma ya no carga `.env`
// automáticamente (lo advierte el propio `prisma init`); lo cargamos a mano
// aquí porque DATABASE_URL vive en el .env de la raíz del repo, no en api/,
// para que un único .env sirva tanto a Docker Compose como a la API (CLAUDE.md).
import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

loadEnv({ path: path.resolve(__dirname, '..', '.env') });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
