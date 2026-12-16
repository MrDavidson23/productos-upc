import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/jwt-payload.interface';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

// `id` no numérico -> 400, con el mismo mensaje en los tres endpoints que lo usan.
const parseProductId = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('id debe ser un número.'),
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Roles('admin', 'manager')
  @Get()
  findAll() {
    return this.productsService.findAll();
  }

  @Roles('admin', 'manager')
  @Get(':id')
  findOne(@Param('id', parseProductId) id: number) {
    return this.productsService.findOne(id);
  }

  @Roles('admin')
  @Post()
  create(@Body() dto: CreateProductDto, @CurrentUser() user: JwtPayload) {
    return this.productsService.create(dto, user);
  }

  @Roles('admin')
  @Put(':id')
  update(@Param('id', parseProductId) id: number, @Body() dto: UpdateProductDto, @CurrentUser() user: JwtPayload) {
    return this.productsService.update(id, dto, user);
  }

  @Roles('admin')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', parseProductId) id: number) {
    return this.productsService.remove(id);
  }
}
