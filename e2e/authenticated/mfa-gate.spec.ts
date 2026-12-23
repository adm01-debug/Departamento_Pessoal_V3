import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';

/**
 * Etapa 282 do QA (achado TS-14) — o portão de MFA precisa ser exercitado.
 *
 * O job autenticado roda com `VITE_E2E_BYPASS_MFA=true`, que desliga o segundo
 * fator no próprio app (`src/lib/e2eBypassMfa.ts` → `bypassMfaAtivo()`, lido por
 * `MfaGate` e `ProtectedRoute`). Se o MFA deixar de ser exigido nas rotas
 * `/admin/*`, nenhum dos outros testes percebe — este é o único que percebe.
 *
 * Como a spec não pode depender do bypass, ela roda no projeto `mfa-gate`, que
 * aponta para um SEGUNDO dev server (porta 4174) subido por `playwright.config.ts`
 * com `VITE_E2E_BYPASS_MFA` removida do ambiente. `import.meta.env` é fixado no
 * boot, então um segundo servidor é o único caminho — trocar a variável em
 * runtime não é possível.
 *
 * Prova forte nas rotas `/admin/*`: `ProtectedRoute` já é fail-open em erro de
 * consulta (`.catch(() => setMfaGate('ok'))`), então a prova tem de ser no
 * `AdminRoute` → `MfaGate`, que é fail-closed para quem tem fator inscrito.
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const EMAIL = process.env.E2E_USER_EMAIL;
const PASSWORD = process.env.E2E_USER_PASSWORD;
const TOTP_SECRET = process.env.E2E_TOTP_SECRET;

/** TOTP RFC 6238 (SHA-1, 30s, 6 dígitos) — mesma implementação do auth.setup. */
function totpCode(seed: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const c of seed.replace(/=+$/, '').toUpperCase()) {
    const idx = alphabet.indexOf(c);
    if (idx === -1) throw new Error('E2E_TOTP_SECRET não é base32 válido');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  const counter = Math.floor(Date.now() / 30_000);
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  msg.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac('sha1', Buffer.from(bytes)).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

/** Espera janela TOTP fresca para o código não expirar em trânsito. */
async function waitForFreshTotpWindow(minRemainingMs = 4_000): Promise<void> {
  const msToNextWindow = 30_000 - (Date.now() % 30_000);
  if (msToNextWindow < minRemainingMs) {
    await new Promise((r) => setTimeout(r, msToNextWindow + 250));
  }
}

async function lerSessao(page: Page): Promise<{ key: string; session: Record<string, unknown> } | null> {
  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
    return key ? { key, raw: localStorage.getItem(key) ?? '' } : null;
  });
  if (!stored) return null;
  return { key: stored.key, session: JSON.parse(stored.raw) as Record<string, unknown> };
}

function nivelDaSessao(accessToken: string): string | undefined {
  const claims = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString()) as {
    aal?: string;
  };
  return claims.aal;
}

/**
 * Faz login real pela UI e FORÇA a sessão a ficar em aal1, que é o estado de
 * quem acabou de digitar usuário e senha e tem TOTP inscrito. Sem esse passo a
 * sessão viria em aal2 (o app completa o desafio no login) e o portão não
 * teria o que provar.
 */
async function loginEmAal1(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto('/login');
  await page.evaluate(() => localStorage.setItem('dp-tour-completed', 'true'));

  await page.getByLabel(/e-?mail/i).first().fill(EMAIL!);
  await page.getByLabel(/senha|password/i).first().fill(PASSWORD!);
  await page.getByRole('button', { name: /entrar|login|acessar/i }).first().click();

  // Ou o app pede o código (sessão aal1), ou já entra (aal2 por login recente).
  const campoCodigo = page.locator('#totp');
  await Promise.race([
    campoCodigo.waitFor({ state: 'visible', timeout: 25_000 }).catch(() => undefined),
    page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 25_000 }).catch(() => undefined),
  ]);

  const s = await lerSessao(page);
  expect(s, 'login não gravou sessão no localStorage').not.toBeNull();
  const token = String(s!.session.access_token ?? '');
  expect(token, 'sessão sem access_token').not.toBe('');

  const aal = nivelDaSessao(token);
  if (aal !== 'aal1') {
    // Sessão veio em aal2: troca o token pelo de aal1, que é o estado logo
    // depois do /token?grant_type=password antes do desafio. O GoTrue emite
    // aal1 no login com senha; se a sessão atual está em aal2, o app já
    // completou o desafio, então refazemos só o grant de senha.
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    const nova = (await resp.json()) as Record<string, unknown>;
    if (nova.access_token) {
      await page.evaluate(
        ([k, v]) => localStorage.setItem(k as string, v as string),
        [s!.key, JSON.stringify(nova)]
      );
    }
  }

  return page;
}

test.describe('Portão de MFA nas rotas administrativas (etapa 282)', () => {
  test.skip(!TOTP_SECRET, 'Requer E2E_TOTP_SECRET — sem fator TOTP inscrito não há portão a exercitar.');
  test.skip(!EMAIL || !PASSWORD || !SUPABASE_URL || !SUPABASE_KEY, 'Requer as credenciais E2E completas.');

  test('sessão aal1 com TOTP inscrito não entra em /admin/* e entra depois do código', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const page = await loginEmAal1(context);
    await expect(page.locator('#totp')).toBeVisible({ timeout: 20_000 });

    // 1) Sessão em aal1 → /admin/* é barrada pelo MfaGate.
    await page.goto('/seguranca');
    const tituloDesafio = page.getByRole('heading', { name: /Verificação em Dois Fatores/i });
    await expect(tituloDesafio).toBeVisible({ timeout: 25_000 });

    // 2) A tela administrativa NÃO pode ter sido montada atrás do portão.
    await expect(page.getByRole('heading', { name: /segurança/i }).first()).toHaveCount(0);

    // 3) Completa o TOTP → entra.
    await waitForFreshTotpWindow();
    await page.locator('#totp-code').fill(totpCode(TOTP_SECRET!));
    await page.getByRole('button', { name: /verificar/i }).first().click();
    await expect(tituloDesafio).toBeHidden({ timeout: 25_000 });

    const s = await lerSessao(page);
    expect(nivelDaSessao(String(s?.session.access_token ?? ''))).toBe('aal2');

    await context.close();
  });
});
