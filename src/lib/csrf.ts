// Etapa 305 — emissão do token de duplo envio (double-submit) consumido por
// `verifyCsrf` em `supabase/functions/_shared/csrf.ts`.
//
// O valor vive em cookie `csrf_token` (legível pelo JS — é o que permite
// devolvê-lo no header `x-csrf-token`) e o servidor compara cookie x header em
// tempo constante. Sem acesso à origem, um site terceiro não lê nem forja o par.

export const CSRF_COOKIE_NAME = 'csrf_token';
export const CSRF_HEADER_NAME = 'x-csrf-token';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function cookieAttributes(): string {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  return `; Path=/; SameSite=Strict; Max-Age=${ONE_YEAR_SECONDS}${secure}`;
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Token atual do cookie csrf_token (existente ou recem-criado). */
export function getCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  const existing = readCookie(CSRF_COOKIE_NAME);
  if (existing) return existing;
  const token = generateToken();
  document.cookie = `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}${cookieAttributes()}`;
  return token;
}

/** Header pronto para injecao (omitido quando nao ha DOM, ex.: testes Node). */
export function csrfHeaders(): Record<string, string> {
  const token = getCsrfToken();
  return token ? { [CSRF_HEADER_NAME]: token } : {};
}
