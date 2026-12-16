import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { toIsoSeconds } from '../common/utils/iso-date.util';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCode } from '../seed/validators';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

type ProductWithCatalog = {
  id: number;
  upcCode: string;
  upcDescription: string;
  dateAdded: Date;
  addedBy: string;
  updatedDate: Date;
  modifiedBy: string;
  subcategoria: { code: string; categoria: { code: string } };
};

const PRODUCT_INCLUDE = {
  subcategoria: { include: { categoria: true } },
} as const;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const productos = await this.prisma.producto.findMany({
      include: PRODUCT_INCLUDE,
      orderBy: { id: 'asc' },
    });
    return productos.map((producto) => this.toResponse(producto));
  }

  async findOne(id: number) {
    const producto = await this.prisma.producto.findUnique({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
    if (!producto) {
      throw new NotFoundException(`No existe un producto con id ${id}.`);
    }
    return this.toResponse(producto);
  }

  async create(dto: CreateProductDto, currentUser: JwtPayload) {
    const categoryCode = normalizeCode(dto.categoryCode);
    const subCategoryCode = normalizeCode(dto.subCategoryCode);
    const subcategoria = await this.assertSubcategoryBelongsToCategory(categoryCode, subCategoryCode);

    const existing = await this.prisma.producto.findUnique({ where: { upcCode: dto.upcCode } });
    if (existing) {
      throw new ConflictException(`Ya existe un producto con upcCode "${dto.upcCode}".`);
    }

    const now = new Date();
    const producto = await this.prisma.producto.create({
      data: {
        upcCode: dto.upcCode,
        upcDescription: dto.upcDescription,
        subcategoriaId: subcategoria.id,
        dateAdded: now,
        addedBy: currentUser.username,
        updatedDate: now,
        modifiedBy: currentUser.username,
      },
      include: PRODUCT_INCLUDE,
    });
    return this.toResponse(producto);
  }

  async update(id: number, dto: UpdateProductDto, currentUser: JwtPayload) {
    const current = await this.prisma.producto.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException(`No existe un producto con id ${id}.`);
    }

    const categoryCode = normalizeCode(dto.categoryCode);
    const subCategoryCode = normalizeCode(dto.subCategoryCode);
    const subcategoria = await this.assertSubcategoryBelongsToCategory(categoryCode, subCategoryCode);

    const conflicting = await this.prisma.producto.findUnique({ where: { upcCode: dto.upcCode } });
    if (conflicting && conflicting.id !== id) {
      throw new ConflictException(`Ya existe otro producto con upcCode "${dto.upcCode}".`);
    }

    const producto = await this.prisma.producto.update({
      where: { id },
      data: {
        upcCode: dto.upcCode,
        upcDescription: dto.upcDescription,
        subcategoriaId: subcategoria.id,
        updatedDate: new Date(),
        modifiedBy: currentUser.username,
        // dateAdded/addedBy no se tocan: son la auditoría de creación
        // original, no de esta edición.
      },
      include: PRODUCT_INCLUDE,
    });
    return this.toResponse(producto);
  }

  async remove(id: number): Promise<void> {
    const existing = await this.prisma.producto.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`No existe un producto con id ${id}.`);
    }
    await this.prisma.producto.delete({ where: { id } });
  }

  private async assertSubcategoryBelongsToCategory(categoryCode: string, subCategoryCode: string) {
    const categoria = await this.prisma.categoria.findUnique({ where: { code: categoryCode } });
    if (!categoria) {
      throw new BadRequestException(`categoryCode "${categoryCode}" no existe.`);
    }
    const subcategoria = await this.prisma.subcategoria.findUnique({ where: { code: subCategoryCode } });
    if (!subcategoria) {
      throw new BadRequestException(`subCategoryCode "${subCategoryCode}" no existe.`);
    }
    if (subcategoria.categoriaId !== categoria.id) {
      throw new BadRequestException(
        `subCategoryCode "${subCategoryCode}" no pertenece a categoryCode "${categoryCode}".`,
      );
    }
    return subcategoria;
  }

  private toResponse(producto: ProductWithCatalog) {
    return {
      id: producto.id,
      upcCode: producto.upcCode,
      upcDescription: producto.upcDescription,
      categoryCode: producto.subcategoria.categoria.code,
      subCategoryCode: producto.subcategoria.code,
      dateAdded: toIsoSeconds(producto.dateAdded),
      addedBy: producto.addedBy,
      updatedDate: toIsoSeconds(producto.updatedDate),
      modifiedBy: producto.modifiedBy,
    };
  }
}
