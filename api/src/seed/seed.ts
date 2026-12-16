/**
 * `npm run seed` (HU-01). Entrypoint de la carga inicial:
 *   1. Lee data/productos.csv y lo procesa con `processCsv` (csv-pipeline.ts).
 *   2. Guarda el 100% de las filas en `product_staging` (upsert por
 *      `source_line`: correrlo de nuevo no duplica nada).
 *   3. Las filas `OK` se upsertean al catálogo (`categoria`/`subcategoria`/
 *      `producto`) por su código/UPC natural — también idempotente.
 *   4. Upsert de los usuarios admin/manager con contraseña hasheada (bcrypt).
 *   5. Imprime el resumen pedido por HU-01 criterio 4.
 *
 * Se asume que se ejecuta como `npm run seed` desde `api/` (cwd = api/), así
 * que el `.env` y el CSV se resuelven relativos a `process.cwd()`, no a este
 * archivo — ver ia/prompts/05-seed.md para el porqué.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as bcrypt from 'bcrypt';
import { config as loadEnv } from 'dotenv';

loadEnv({ path: path.resolve(process.cwd(), '..', '.env') });

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { processCsv, type StagingStatus } from './csv-pipeline';

// Las categorías del CSV solo traen código; el nombre legible se asigna acá
// (supuesto ya documentado en ia/planes/00-hallazgos-revision-inicial.md).
const CATEGORY_NAMES: Record<string, string> = {
  BEB: 'Bebidas',
  LAC: 'Lácteos',
  SNK: 'Snacks',
  PAN: 'Panadería',
  LIM: 'Limpieza',
};

const SEED_USERS = [
  { email: 'admin@prueba.local', password: 'Admin123!', role: 'admin' },
  { email: 'manager@prueba.local', password: 'Manager123!', role: 'manager' },
] as const;

const STATUS_ORDER: StagingStatus[] = [
  'OK',
  'DUPLICADO_EXACTO',
  'UPC_CONFLICTO',
  'ERROR_FORMATO',
  'ERROR_VALIDACION',
];

async function main() {
  const csvPath = path.resolve(process.cwd(), '..', 'data', 'productos.csv');
  const csvText = fs.readFileSync(csvPath, 'utf-8');
  const { totalDataRows, staging, products } = processCsv(csvText);

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  try {
    // 1) 100% de las filas a staging, upsert por source_line (idempotente).
    for (const row of staging) {
      await prisma.productStaging.upsert({
        where: { sourceLine: row.sourceLine },
        create: {
          sourceLine: row.sourceLine,
          rawContent: row.rawContent as never,
          status: row.status,
          reason: row.reason,
          lastProcessedAt: new Date(),
        },
        update: {
          rawContent: row.rawContent as never,
          status: row.status,
          reason: row.reason,
          lastProcessedAt: new Date(),
        },
      });
    }

    // 2) Solo las filas OK entran al catálogo, upsert por código/UPC natural.
    for (const product of products) {
      const categoria = await prisma.categoria.upsert({
        where: { code: product.categoryCode },
        create: { code: product.categoryCode, name: CATEGORY_NAMES[product.categoryCode] ?? product.categoryCode },
        update: { name: CATEGORY_NAMES[product.categoryCode] ?? product.categoryCode },
      });

      const subcategoria = await prisma.subcategoria.upsert({
        where: { code: product.subCategoryCode },
        create: { code: product.subCategoryCode, categoriaId: categoria.id },
        update: { categoriaId: categoria.id },
      });

      await prisma.producto.upsert({
        where: { upcCode: product.upcCode },
        create: {
          upcCode: product.upcCode,
          upcDescription: product.upcDescription,
          subcategoriaId: subcategoria.id,
          sourceId: product.csvId,
          dateAdded: product.dateAdded,
          addedBy: product.addedBy,
          updatedDate: product.updatedDate,
          modifiedBy: product.modifiedBy,
        },
        update: {
          upcDescription: product.upcDescription,
          subcategoriaId: subcategoria.id,
          sourceId: product.csvId,
          dateAdded: product.dateAdded,
          addedBy: product.addedBy,
          updatedDate: product.updatedDate,
          modifiedBy: product.modifiedBy,
        },
      });
    }

    // 3) Usuarios de HU-03, upsert con bcrypt (releer la contraseña en claro nunca es una opción).
    for (const user of SEED_USERS) {
      const passwordHash = await bcrypt.hash(user.password, 10);
      await prisma.usuario.upsert({
        where: { email: user.email },
        create: { email: user.email, passwordHash, role: user.role },
        update: { passwordHash, role: user.role },
      });
    }

    // 4) Resumen (HU-01 criterio 4).
    const countByStatus = new Map<StagingStatus, number>();
    for (const row of staging) {
      countByStatus.set(row.status, (countByStatus.get(row.status) ?? 0) + 1);
    }
    const [categoriasCount, subcategoriasCount, productosCount] = await Promise.all([
      prisma.categoria.count(),
      prisma.subcategoria.count(),
      prisma.producto.count(),
    ]);

    console.log('--- Resumen de la carga ---');
    console.log(`Filas leídas del CSV: ${totalDataRows}`);
    for (const status of STATUS_ORDER) {
      console.log(`  ${status}: ${countByStatus.get(status) ?? 0}`);
    }
    console.log(`Categorías en catálogo: ${categoriasCount}`);
    console.log(`Subcategorías en catálogo: ${subcategoriasCount}`);
    console.log(`Productos en catálogo: ${productosCount}`);
    console.log(`Usuarios listos para login: ${SEED_USERS.map((u) => u.email).join(', ')}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('La carga inicial falló:', error);
  process.exitCode = 1;
});
