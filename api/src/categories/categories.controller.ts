import { Controller, Get, Param } from '@nestjs/common';
import { CategoriesService } from './categories.service';

// Los guards de JWT/roles llegan en el paso 5 (ia/planes/02-plan.md); por
// ahora estos endpoints quedan sin proteger a propósito.
@Controller()
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get('categories')
  findAll() {
    return this.categoriesService.findAll();
  }

  @Get('categories/:categoryCode/subcategories')
  findSubcategories(@Param('categoryCode') categoryCode: string) {
    return this.categoriesService.findSubcategories(categoryCode);
  }
}
