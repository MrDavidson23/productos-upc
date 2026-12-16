'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { login } from '../../lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      router.push('/products');
    } catch (err) {
      // Mensaje genérico tal cual lo da la API: nunca distingue si el
      // usuario no existe o si la contraseña es incorrecta.
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: 360, margin: '80px auto' }}>
      <h1>Iniciar sesión</h1>
      <form className="form" onSubmit={handleSubmit} noValidate>
        {error && <p className="form-error">{error}</p>}

        <div className="field">
          <label htmlFor="username">Usuario</label>
          <input
            id="username"
            type="email"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Ingresando…' : 'Ingresar'}
          </button>
        </div>
      </form>
    </main>
  );
}
