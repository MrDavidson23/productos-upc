'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RouteGuard } from '../../../components/RouteGuard';
import { ApiError } from '../../../lib/api-client';
import { getCurrentUser } from '../../../lib/auth';
import { getProduct, type Product } from '../../../lib/products-api';

function ProductDetailContent() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = getCurrentUser()?.role === 'admin';

  useEffect(() => {
    const id = Number(params.id);
    getProduct(id)
      .then(setProduct)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.'));
  }, [params.id]);

  if (error) {
    return <p className="form-error">{error}</p>;
  }
  if (!product) {
    return <p className="muted">Cargando…</p>;
  }

  return (
    <>
      <div className="page-header">
        <h1>{product.upcDescription}</h1>
        {isAdmin && (
          <Link href={`/products/${product.id}/edit`} className="btn">
            Editar
          </Link>
        )}
      </div>

      <dl className="detail-grid">
        <dt>UPC</dt>
        <dd>{product.upcCode}</dd>
        <dt>Categoría</dt>
        <dd>{product.categoryCode}</dd>
        <dt>SubCategoría</dt>
        <dd>{product.subCategoryCode}</dd>
        <dt>Fecha de alta</dt>
        <dd>{product.dateAdded}</dd>
        <dt>Dado de alta por</dt>
        <dd>{product.addedBy}</dd>
        <dt>Fecha de modificación</dt>
        <dd>{product.updatedDate}</dd>
        <dt>Modificado por</dt>
        <dd>{product.modifiedBy}</dd>
      </dl>

      <p style={{ marginTop: 24 }}>
        <Link href="/products">← Volver al listado</Link>
      </p>
    </>
  );
}

export default function ProductDetailPage() {
  return (
    <RouteGuard>
      <ProductDetailContent />
    </RouteGuard>
  );
}
