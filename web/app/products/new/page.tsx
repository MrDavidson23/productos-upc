'use client';

import { useRouter } from 'next/navigation';
import { ProductForm } from '../../../components/ProductForm';
import { RouteGuard } from '../../../components/RouteGuard';
import { createProduct, type ProductInput } from '../../../lib/products-api';

function NewProductContent() {
  const router = useRouter();

  async function handleSubmit(input: ProductInput) {
    const product = await createProduct(input);
    router.push(`/products/${product.id}`);
  }

  return (
    <>
      <h1>Nuevo producto</h1>
      <ProductForm submitLabel="Crear" onSubmit={handleSubmit} />
    </>
  );
}

export default function NewProductPage() {
  return (
    <RouteGuard>
      <NewProductContent />
    </RouteGuard>
  );
}
