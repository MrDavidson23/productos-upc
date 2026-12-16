import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.categoria.findMany({
      select: { code: true, name: true },
      orderBy: { code: 'asc' },
    });
  }

  async findSubcategories(categoryCode: string) {
    // Los códigos se guardan en mayúsculas (mismo trim+upper del seed, ver
    // ia/planes/01-analisis.md §3.2); normalizamos el parámetro de entrada
    // para que /categories/beb/subcategories encuentre lo mismo que /BEB.
    const normalizedCode = categoryCode.trim().toUpperCase();
    const categoria = await this.prisma.categoria.findUnique({
      where: { code: normalizedCode },
      select: { id: true },
    });
    if (!categoria) {
      throw new NotFoundException(`No existe la categoría "${categoryCode}".`);
    }

    return this.prisma.subcategoria.findMany({
      where: { categoriaId: categoria.id },
      select: { code: true },
      orderBy: { code: 'asc' },
    });
  }
}
