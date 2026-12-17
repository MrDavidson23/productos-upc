import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload } from '../auth/jwt-payload.interface';
import { ProductsService } from './products.service';

// Forma plana, no la clase CreateProductDto: acá solo nos interesan los
// datos, no instanciar la clase (evita spreads sobre una "instancia").
interface ProductInput {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
}

// Mock mínimo de PrismaService: solo los modelos/métodos que usa
// ProductsService, nada de conexión real a Postgres.
function createPrismaMock() {
  return {
    categoria: { findUnique: jest.fn() },
    subcategoria: { findUnique: jest.fn() },
    producto: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };
}

type PrismaMock = ReturnType<typeof createPrismaMock>;

const CURRENT_USER: JwtPayload = { sub: 2, username: 'admin@prueba.local', role: 'admin' };
const CATEGORIA_BEB = { id: 10, code: 'BEB', name: 'Bebidas' };
const SUBCATEGORIA_BEB_ENE = { id: 20, code: 'BEB-ENE', categoriaId: 10 };
// Pertenece a otra categoría (LAC, id 11) a propósito, para el caso de error.
const SUBCATEGORIA_LAC_LEC = { id: 21, code: 'LAC-LEC', categoriaId: 11 };

const VALID_INPUT: ProductInput = {
  upcCode: '036000291452',
  upcDescription: 'Producto de prueba',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-ENE',
};

function buildProducto(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    upcCode: VALID_INPUT.upcCode,
    upcDescription: VALID_INPUT.upcDescription,
    dateAdded: new Date('2026-01-01T00:00:00Z'),
    addedBy: 'admin@prueba.local',
    updatedDate: new Date('2026-01-01T00:00:00Z'),
    modifiedBy: 'admin@prueba.local',
    subcategoria: { code: 'BEB-ENE', categoria: { code: 'BEB' } },
    ...overrides,
  };
}

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [ProductsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(ProductsService);
  });

  describe('create', () => {
    it('lanza ConflictException (409) si el upcCode ya existe', async () => {
      prisma.categoria.findUnique.mockResolvedValue(CATEGORIA_BEB);
      prisma.subcategoria.findUnique.mockResolvedValue(SUBCATEGORIA_BEB_ENE);
      prisma.producto.findUnique.mockResolvedValue(buildProducto()); // ya hay uno con ese UPC

      await expect(service.create(VALID_INPUT, CURRENT_USER)).rejects.toBeInstanceOf(ConflictException);
    });

    it('lanza BadRequestException si la subcategoría no pertenece a la categoría', async () => {
      prisma.categoria.findUnique.mockResolvedValue(CATEGORIA_BEB);
      prisma.subcategoria.findUnique.mockResolvedValue(SUBCATEGORIA_LAC_LEC);

      await expect(
        service.create({ ...VALID_INPUT, subCategoryCode: 'LAC-LEC' }, CURRENT_USER),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('calcula dateAdded/addedBy/updatedDate/modifiedBy del usuario del token y la hora del servidor', async () => {
      prisma.categoria.findUnique.mockResolvedValue(CATEGORIA_BEB);
      prisma.subcategoria.findUnique.mockResolvedValue(SUBCATEGORIA_BEB_ENE);
      prisma.producto.findUnique.mockResolvedValue(null); // no existe todavía
      prisma.producto.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve(buildProducto(data)),
      );

      const before = Date.now();
      await service.create(VALID_INPUT, CURRENT_USER);
      const after = Date.now();

      const createData = prisma.producto.create.mock.calls[0][0].data;
      expect(createData.addedBy).toBe(CURRENT_USER.username);
      expect(createData.modifiedBy).toBe(CURRENT_USER.username);
      expect((createData.dateAdded as Date).getTime()).toBeGreaterThanOrEqual(before);
      expect((createData.dateAdded as Date).getTime()).toBeLessThanOrEqual(after);
      expect(createData.dateAdded).toEqual(createData.updatedDate);
    });
  });

  describe('update', () => {
    it('lanza ConflictException (409) si el upcCode choca con OTRO producto', async () => {
      prisma.producto.findUnique
        .mockResolvedValueOnce(buildProducto({ id: 5 })) // producto que se está editando
        .mockResolvedValueOnce(buildProducto({ id: 99 })); // otro producto, ya tiene ese upcCode
      prisma.categoria.findUnique.mockResolvedValue(CATEGORIA_BEB);
      prisma.subcategoria.findUnique.mockResolvedValue(SUBCATEGORIA_BEB_ENE);

      await expect(service.update(5, VALID_INPUT, CURRENT_USER)).rejects.toBeInstanceOf(ConflictException);
    });

    it('no es conflicto consigo mismo si el producto conserva su propio upcCode', async () => {
      const existing = buildProducto({ id: 5 });
      prisma.producto.findUnique.mockResolvedValueOnce(existing).mockResolvedValueOnce(existing);
      prisma.categoria.findUnique.mockResolvedValue(CATEGORIA_BEB);
      prisma.subcategoria.findUnique.mockResolvedValue(SUBCATEGORIA_BEB_ENE);
      prisma.producto.update.mockResolvedValue(existing);

      await expect(service.update(5, VALID_INPUT, CURRENT_USER)).resolves.toBeDefined();
    });
  });
});
