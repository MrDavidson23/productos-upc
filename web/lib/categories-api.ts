import { apiFetch } from './api-client';

export interface Category {
  code: string;
  name: string;
}

export interface Subcategory {
  code: string;
}

export function listCategories(): Promise<Category[]> {
  return apiFetch<Category[]>('/categories');
}

export function listSubcategories(categoryCode: string): Promise<Subcategory[]> {
  return apiFetch<Subcategory[]>(`/categories/${categoryCode}/subcategories`);
}
