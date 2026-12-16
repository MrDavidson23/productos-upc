'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getCurrentUser, logout, type SessionUser } from '../lib/auth';

export function Navbar() {
  // getCurrentUser() lee localStorage; se difiere al efecto para que el
  // primer render (servidor) y el del cliente coincidan (sin esto, React
  // marca un mismatch de hidratación).
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage solo existe en el cliente.
    setUser(getCurrentUser());
  }, []);

  return (
    <header className="navbar">
      <Link href="/products" className="navbar-brand">
        Catálogo de Productos UPC
      </Link>
      {user && (
        <div className="navbar-user">
          <span>
            {user.username} · {user.role}
          </span>
          <button type="button" className="btn" onClick={logout}>
            Cerrar sesión
          </button>
        </div>
      )}
    </header>
  );
}
