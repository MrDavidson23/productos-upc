/**
 * Único lugar que toca el token en localStorage. Riesgo aceptado para esta
 * prueba (XSS podría leerlo); lo ideal en producción sería una cookie
 * httpOnly — ver ia/planes/01-analisis.md #16.
 */
const TOKEN_KEY = 'accessToken';

export function getToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}
