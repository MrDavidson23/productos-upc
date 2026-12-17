'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ProductsTable } from '../../components/ProductsTable';
import { RouteGuard } from '../../components/RouteGuard';
import { ApiError } from '../../lib/api-client';
import { getCurrentUser } from '../../lib/auth';
import { deleteProduct, listProducts, type Product } from '../../lib/products-api';

const TOAST_MESSAGES: Record<string, string> = {
  created: 'Producto creado.',
  updated: 'Producto actualizado.',
};

function ProductsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = getCurrentUser()?.role === 'admin';

  // Lazy initial state (no un efecto): lee el query param una sola vez, en
  // el primer render, para que sobreviva a que más abajo se limpie la URL.
  const [toastMessage] = useState<string | null>(() => {
    const toast = searchParams.get('toast');
    return toast ? (TOAST_MESSAGES[toast] ?? null) : null;
  });

  useEffect(() => {
    if (searchParams.get('toast')) {
      router.replace('/products');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo debe correr una vez, al llegar con el query param.
  }, []);

  function reload() {
    setLoading(true);
    listProducts()
      .then(setProducts)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.'))
      .finally(() => setLoading(false));
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos, no un derivado de props/estado.
  useEffect(reload, []);

  async function handleDelete(id: number) {
    await deleteProduct(id);
    setProducts((current) => current.filter((product) => product.id !== id));
  }

  return (
    <>
      <div className="page-header">
        <h1>Productos</h1>
        {isAdmin && (
          <Link href="/products/new" className="btn btn-primary">
            + Nuevo producto
          </Link>
        )}
      </div>

      {toastMessage && <p className="form-success">{toastMessage}</p>}
      {loading && <p className="muted">Cargando…</p>}
      {error && <p className="form-error">{error}</p>}
      {!loading && !error && <ProductsTable products={products} isAdmin={isAdmin} onDelete={handleDelete} />}
    </>
  );
}

export default function ProductsPage() {
  return (
    <RouteGuard>
      <Suspense fallback={null}>
        <ProductsPageContent />
      </Suspense>
    </RouteGuard>
  );
}
