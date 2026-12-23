import { expect, test, type Page } from '@playwright/test';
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
 * Prova forte na rota `/usuarios`, que é `AdminRoute` → `MfaGate`: há um texto
 * que só existe na tela de gestão de usuários (o botão "Convidar usuário"). Se o
 * portão sumir, esse texto aparece atrás do desafio e o teste falha.
 * `ProtectedRoute` sozinho não serviria: ele é fail-open quando a consulta de
 * fator falha (`.catch(() => setMfaGate('ok'))`).
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const EMAIL = process.env.E2E_USER_EMAIL;
const PASSWORD = process.env.E2E_USER_PASSWORD;
const TOTP_SECRET = process.env.E2E_TOTP_SECRET;

/** Texto exclusivo da tela de gestão de usuários (`src/pages/UsuariosPage.tsx:100`). */
const MARCA_TELA_ADMIN = /Convidar usuário/i;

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
async function waitForFreshTotpWindow(minRemainingMs = 6_000): Promise<void> {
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
 * Faz login pela UI e garante que a sessão termine em aal1 — o estado de quem
 * digitou usuário e senha e tem TOTP inscrito, que é exatamente o que o portão
 * precisa ver. Sem esse passo a sessão viria em aal2 e não haveria o que provar.
 *
 * A troca para aal1 usa o grant de senha do GoTrue direto na API e grava a
 * resposta no mesmo slot que o `supabase-js` usa, sem depender do formato
 * interno do SDK.
 */
async function loginEmAal1(page: Page): Promise<void> {
  await page.goto('/login');
  await page.evaluate(() => localStorage.setItem('dp-tour-completed', 'true'));
  await page
    .getByLabel(/e-?mail/i)
    .first()
    .fill(EMAIL!);
  await page
    .getByLabel(/senha|password/i)
    .first()
    .fill(PASSWORD!);
  await page
    .getByRole('button', { name: /entrar|login|acessar/i })
    .first()
    .click();
  // O app pode pedir o código ou já entrar; em qualquer caso a sessão é criada.
  await expect.poll(async () => (await lerSessao(page)) !== null, { timeout: 30_000 }).toBe(true);

  const s = (await lerSessao(page))!;
  if (nivelDaSessao(String(s.session.access_token ?? '')) === 'aal1') return;

  const resp = await page.request.post(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    headers: { apikey: SUPABASE_KEY!, 'Content-Type': 'application/json' },
    data: { email: EMAIL, password: PASSWORD },
  });
  expect(resp.ok(), 'grant de senha falhou ao forçar aal1').toBe(true);
  const nova = (await resp.json()) as Record<string, unknown>;
  expect(nivelDaSessao(String(nova.access_token ?? '')), 'GoTrue não devolveu sessão aal1').toBe('aal1');
  await page.evaluate(([k, v]) => localStorage.setItem(k as string, v as string), [s.key, JSON.stringify(nova)]);
}

test.describe('Portão de MFA nas rotas administrativas (etapa 282)', () => {
  test.skip(!TOTP_SECRET, 'Requer E2E_TOTP_SECRET — sem fator TOTP inscrito não há portão a exercitar.');
  test.skip(!EMAIL || !PASSWORD || !SUPABASE_URL || !SUPABASE_KEY, 'Requer as credenciais E2E completas.');

  test('aal1 com TOTP inscrito não vê a tela admin e entra depois do código', async ({ page }) => {
    await loginEmAal1(page);

    // 1) Sessão em aal1 → /usuarios (AdminRoute) cai no desafio do MfaGate.
    await page.goto('/usuarios');
    const tituloDesafio = page.getByRole('heading', { name: /Verificação em Dois Fatores/i });
    await expect(tituloDesafio).toBeVisible({ timeout: 30_000 });

    // 2) A tela administrativa NÃO foi montada atrás do portão. É a asserção
    //    que pega remoção do MfaGate: sem ele, "Convidar usuário" aparece.
    await expect(page.getByRole('button', { name: MARCA_TELA_ADMIN })).toHaveCount(0);

    // 3) Completa o TOTP → o portão abre e a tela admin aparece.
    await waitForFreshTotpWindow();
    await page.locator('#totp-code').fill(totpCode(TOTP_SECRET!));
    await page.getByRole('button', { name: /^verificar$/i }).click();
    await expect(tituloDesafio).toBeHidden({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: MARCA_TELA_ADMIN })).toBeVisible({ timeout: 30_000 });

    // 4) A sessão elevou para aal2 — o portão não só esconde a tela, ele
    //    eleva de fato o nível de garantia da sessão.
    const s = await lerSessao(page);
    expect(nivelDaSessao(String(s?.session.access_token ?? ''))).toBe('aal2');
  });
});
