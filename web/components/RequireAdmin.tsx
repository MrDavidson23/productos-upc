'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getCurrentUser } from '../lib/auth';

/**
 * Va adentro de un RouteGuard (ya exige sesión iniciada). Si el usuario
 * logueado no es admin — p. ej. un manager entra directo a la URL de crear
 * o editar — lo manda de vuelta al listado. Es solo UX: la API ya rechaza
 * esas operaciones con 403 aunque alguien llegue al formulario igual.
 */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (getCurrentUser()?.role !== 'admin') {
      router.replace('/products');
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el rol solo se puede leer en el cliente (localStorage).
    setAllowed(true);
  }, [router]);

  if (!allowed) {
    return null;
  }

  return <>{children}</>;
}
