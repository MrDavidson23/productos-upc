'use client';

import { useRouter } from 'next/navigation';
import { ProductForm } from '../../../components/ProductForm';
import { RequireAdmin } from '../../../components/RequireAdmin';
import { RouteGuard } from '../../../components/RouteGuard';
import { createProduct, type ProductInput } from '../../../lib/products-api';

function NewProductContent() {
  const router = useRouter();

  async function handleSubmit(input: ProductInput) {
    await createProduct(input);
    // HU-02 criterio 7: vuelve al listado con una confirmación.
    router.push('/products?toast=created');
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
      <RequireAdmin>
        <NewProductContent />
      </RequireAdmin>
    </RouteGuard>
  );
}
