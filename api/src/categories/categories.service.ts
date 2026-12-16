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
    const categoria = await this.prisma.categoria.findUnique({
      where: { code: categoryCode },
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
