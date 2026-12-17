'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError } from '../lib/api-client';
import { listCategories, listSubcategories, type Category, type Subcategory } from '../lib/categories-api';
import { listProducts, type Product, type ProductInput } from '../lib/products-api';

interface ProductFormProps {
  initialValue?: Product;
  submitLabel: string;
  onSubmit: (input: ProductInput) => Promise<void>;
}

type FieldErrors = Partial<Record<keyof ProductInput, string>>;

// Mensaje completo por campo (no una plantilla compartida con un solo
// adjetivo): "código" es masculino, "descripción"/"categoría"/"subcategoría"
// son femeninas, así que un solo molde terminaba mal concordado para alguno.
const REQUIRED_FIELD_MESSAGES: Record<keyof ProductInput, string> = {
  upcCode: 'El código UPC es obligatorio.',
  upcDescription: 'La descripción es obligatoria.',
  categoryCode: 'La categoría es obligatoria.',
  subCategoryCode: 'La subcategoría es obligatoria.',
};

export function ProductForm({ initialValue, submitLabel, onSubmit }: ProductFormProps) {
  const router = useRouter();

  const [upcCode, setUpcCode] = useState(initialValue?.upcCode ?? '');
  const [upcDescription, setUpcDescription] = useState(initialValue?.upcDescription ?? '');
  const [categoryCode, setCategoryCode] = useState(initialValue?.categoryCode ?? '');
  const [subCategoryCode, setSubCategoryCode] = useState(initialValue?.subCategoryCode ?? '');

  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [existingProducts, setExistingProducts] = useState<Product[]>([]);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Categorías y el listado completo (para el aviso de UPC duplicado, mejora
  // de UX — HU-02 criterio 5) se cargan una sola vez.
  useEffect(() => {
    listCategories().then(setCategories).catch(() => setCategories([]));
    listProducts().then(setExistingProducts).catch(() => setExistingProducts([]));
  }, []);

  // El efecto SOLO carga las subcategorías de la categoría actual — nunca
  // toca subCategoryCode. Antes limpiaba la selección acá adentro con un
  // useRef para distinguir "primera carga" de "cambio real"; en StrictMode
  // (dev) React monta, desmonta y vuelve a montar el componente para
  // detectar efectos mal escritos, y ese segundo montaje reinicia el
  // useRef — así que en modo edición la limpieza se disparaba igual y la
  // subcategoría guardada se perdía. La limpieza ahora vive en el onChange
  // del select (abajo): es un evento real del usuario, no una carga inicial.
  useEffect(() => {
    if (!categoryCode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- vaciar el select al borrar la categoría, no un fetch.
      setSubcategories([]);
      return;
    }
    listSubcategories(categoryCode)
      .then(setSubcategories)
      .catch(() => setSubcategories([]));
  }, [categoryCode]);

  function handleCategoryChange(event: React.ChangeEvent<HTMLSelectElement>) {
    setCategoryCode(event.target.value);
    setSubCategoryCode('');
  }

  const duplicateUpcWarning = useMemo(() => {
    const normalized = upcCode.trim();
    if (!normalized) {
      return null;
    }
    const match = existingProducts.find((p) => p.upcCode === normalized && p.id !== initialValue?.id);
    return match ? `Ya existe un producto con este UPC: "${match.upcDescription}".` : null;
  }, [upcCode, existingProducts, initialValue?.id]);

  function validate(): FieldErrors {
    const values: ProductInput = { upcCode, upcDescription, categoryCode, subCategoryCode };
    const errors: FieldErrors = {};
    for (const key of Object.keys(values) as (keyof ProductInput)[]) {
      if (!values[key].trim()) {
        errors[key] = REQUIRED_FIELD_MESSAGES[key];
      }
    }
    return errors;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ upcCode, upcDescription, categoryCode, subCategoryCode });
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {formError && <p className="form-error">{formError}</p>}

      <div className="field">
        <label htmlFor="upcCode">Código UPC</label>
        <input
          id="upcCode"
          value={upcCode}
          onChange={(e) => setUpcCode(e.target.value)}
          maxLength={12}
        />
        {fieldErrors.upcCode && <span className="field-error">{fieldErrors.upcCode}</span>}
        {!fieldErrors.upcCode && duplicateUpcWarning && (
          <span className="field-error">{duplicateUpcWarning}</span>
        )}
      </div>

      <div className="field">
        <label htmlFor="upcDescription">Descripción</label>
        <input id="upcDescription" value={upcDescription} onChange={(e) => setUpcDescription(e.target.value)} />
        {fieldErrors.upcDescription && <span className="field-error">{fieldErrors.upcDescription}</span>}
      </div>

      <div className="field">
        <label htmlFor="categoryCode">Categoría</label>
        <select id="categoryCode" value={categoryCode} onChange={handleCategoryChange}>
          <option value="">Seleccione una categoría</option>
          {categories.map((category) => (
            <option key={category.code} value={category.code}>
              {category.name} ({category.code})
            </option>
          ))}
        </select>
        {fieldErrors.categoryCode && <span className="field-error">{fieldErrors.categoryCode}</span>}
      </div>

      <div className="field">
        <label htmlFor="subCategoryCode">SubCategoría</label>
        <select
          id="subCategoryCode"
          value={subCategoryCode}
          onChange={(e) => setSubCategoryCode(e.target.value)}
          disabled={!categoryCode}
        >
          <option value="">Seleccione una subcategoría</option>
          {subcategories.map((subcategory) => (
            <option key={subcategory.code} value={subcategory.code}>
              {subcategory.code}
            </option>
          ))}
        </select>
        {fieldErrors.subCategoryCode && <span className="field-error">{fieldErrors.subCategoryCode}</span>}
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Guardando…' : submitLabel}
        </button>
        <button type="button" className="btn" onClick={() => router.back()}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
