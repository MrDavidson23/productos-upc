import { apiFetch } from './api-client';
import { clearToken, getToken, setToken } from './token-storage';

export interface SessionUser {
  sub: number;
  username: string;
  role: string;
}

/**
 * Decodifica el payload del JWT **solo para la UI** (mostrar el usuario,
 * ocultar botones de admin). No es una verificación: la única autorización
 * real la hace la API con el guard de JWT/roles.
 */
export function getCurrentUser(): SessionUser | null {
  const token = getToken();
  if (!token) {
    return null;
  }
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json) as SessionUser;
  } catch {
    return null;
  }
}

export async function login(username: string, password: string): Promise<void> {
  const { accessToken } = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setToken(accessToken);
}

export function logout(): void {
  clearToken();
  // Recarga completa a propósito (ver el mismo comentario en api-client.ts):
  // deja cualquier página en el estado inicial, no solo navega.
  window.location.assign('/login');
}
