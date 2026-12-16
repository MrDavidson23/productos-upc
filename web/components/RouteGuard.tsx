'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getToken } from '../lib/token-storage';
import { Navbar } from './Navbar';

/**
 * Envuelve toda página que exige sesión iniciada. Si no hay token en
 * localStorage, redirige a /login. La única autorización real la hace la
 * API (guards de JWT/roles); esto solo evita mostrar pantallas vacías.
 */
export function RouteGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    // localStorage no existe en el servidor: hay que leerlo recién acá, en
    // el cliente, después del montaje — no es un derivado de props/estado
    // que se pueda calcular en el render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAuthorized(true);
  }, [router]);

  if (!authorized) {
    return null;
  }

  return (
    <>
      <Navbar />
      <main>{children}</main>
    </>
  );
}
