'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Product } from '../lib/products-api';
import { ConfirmDialog } from './ConfirmDialog';

interface ProductsTableProps {
  products: Product[];
  isAdmin: boolean;
  onDelete: (id: number) => Promise<void>;
}

function formatDate(iso: string): string {
  // Las fechas ya llegan como YYYY-MM-DDTHH:mm:ssZ (sin milisegundos); se
  // muestran en el formato local del navegador, no se reformatea a mano.
  return new Date(iso).toLocaleString();
}

export function ProductsTable({ products, isAdmin, onDelete }: ProductsTableProps) {
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) {
      return;
    }
    setDeleting(true);
    try {
      await onDelete(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <table className="table">
        <thead>
          <tr>
            <th>Descripción</th>
            <th>UPC</th>
            <th>Categoría</th>
            <th>SubCategoría</th>
            <th>Fecha de alta</th>
            <th>Fecha de modificación</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td>
                <Link href={`/products/${product.id}`}>{product.upcDescription}</Link>
              </td>
              <td>{product.upcCode}</td>
              <td>{product.categoryCode}</td>
              <td>{product.subCategoryCode}</td>
              <td>{formatDate(product.dateAdded)}</td>
              <td>{formatDate(product.updatedDate)}</td>
              <td>
                {isAdmin && (
                  <div className="actions">
                    <Link href={`/products/${product.id}/edit`} className="btn">
                      Editar
                    </Link>
                    <button type="button" className="btn btn-danger" onClick={() => setPendingDelete(product)}>
                      Eliminar
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
          {products.length === 0 && (
            <tr>
              <td colSpan={7} className="muted">
                No hay productos en el catálogo.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {pendingDelete && (
        <ConfirmDialog
          message={`¿Eliminar "${pendingDelete.upcDescription}"? Esta acción no se puede deshacer.`}
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
      {deleting && <p className="muted">Eliminando…</p>}
    </>
  );
}
