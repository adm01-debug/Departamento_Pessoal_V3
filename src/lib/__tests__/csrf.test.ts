import { afterEach, describe, expect, it, vi } from 'vitest';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, csrfHeaders, getCsrfToken } from '@/lib/csrf';

function cookieValue(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

describe('lib/csrf', () => {
  afterEach(() => {
    document.cookie = `${CSRF_COOKIE_NAME}=; Path=/; Max-Age=0`;
    vi.restoreAllMocks();
  });

  it('cria o cookie csrf_token SameSite=Strict ao ser emitido pela primeira vez', () => {
    const setter = vi.spyOn(document, 'cookie', 'set');
    const token = getCsrfToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(cookieValue(CSRF_COOKIE_NAME)).toBe(token);
    expect(setter.mock.calls[0]?.[0]).toContain('SameSite=Strict');
    expect(setter.mock.calls[0]?.[0]).toContain('Path=/');
  });

  it('reaproveita o token existente em vez de gerar outro', () => {
    document.cookie = `${CSRF_COOKIE_NAME}=token-existente; Path=/`;
    const setter = vi.spyOn(document, 'cookie', 'set');

    expect(getCsrfToken()).toBe('token-existente');
    expect(setter).not.toHaveBeenCalled();
  });

  it('devolve o header x-csrf-token igual ao cookie', () => {
    document.cookie = `${CSRF_COOKIE_NAME}=par-igual; Path=/`;
    expect(csrfHeaders()).toEqual({ [CSRF_HEADER_NAME]: 'par-igual' });
  });
});
