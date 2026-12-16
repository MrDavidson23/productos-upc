import { clearToken, getToken } from './token-storage';

// Solo la URL de la API vive acá; nunca un secreto (JWT_SECRET es del
// servidor, el Front nunca lo conoce — ia/planes/01-analisis.md #3).
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const HTTP_NO_CONTENT = 204;

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function extractMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const { message } = body as { message: unknown };
    if (Array.isArray(message)) {
      return message.join(' ');
    }
    if (typeof message === 'string') {
      return message;
    }
  }
  return fallback;
}

/**
 * Único punto de entrada a la API. Siempre manda el token en el header
 * `Authorization: Bearer` (nunca en el body, nunca `X-Jwt-Secret` — el
 * secreto de firma es del servidor). Si una respuesta autenticada da 401 (el
 * token venció o ya no es válido), descarta el token y manda a /login; un
 * 401 sin token previo (p. ej. el propio login con credenciales malas) no
 * redirige, se deja que el que llama muestre el error.
 */
export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (response.status === 401 && token) {
    clearToken();
    if (typeof window !== 'undefined') {
      // Este módulo no es un componente ni un hook (no hay useRouter() acá):
      // una recarga completa a /login también limpia cualquier estado de
      // React que haya quedado de la sesión vencida.
      window.location.assign('/login');
    }
    throw new ApiError('La sesión expiró. Inicie sesión de nuevo.', 401);
  }

  if (response.status === HTTP_NO_CONTENT) {
    return undefined as T;
  }

  const body = await response.json().catch(() => undefined);

  if (!response.ok) {
    throw new ApiError(extractMessage(body, 'Ocurrió un error inesperado.'), response.status);
  }

  return body as T;
}
