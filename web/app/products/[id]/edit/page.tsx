'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProductForm } from '../../../../components/ProductForm';
import { RouteGuard } from '../../../../components/RouteGuard';
import { ApiError } from '../../../../lib/api-client';
import { getProduct, updateProduct, type Product, type ProductInput } from '../../../../lib/products-api';

function EditProductContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Number(params.id);

  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getProduct(id)
      .then(setProduct)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.'));
  }, [id]);

  async function handleSubmit(input: ProductInput) {
    await updateProduct(id, input);
    router.push(`/products/${id}`);
  }

  if (error) {
    return <p className="form-error">{error}</p>;
  }
  if (!product) {
    return <p className="muted">Cargando…</p>;
  }

  return (
    <>
      <h1>Editar producto</h1>
      <ProductForm initialValue={product} submitLabel="Guardar cambios" onSubmit={handleSubmit} />
    </>
  );
}

export default function EditProductPage() {
  return (
    <RouteGuard>
      <EditProductContent />
    </RouteGuard>
  );
}
