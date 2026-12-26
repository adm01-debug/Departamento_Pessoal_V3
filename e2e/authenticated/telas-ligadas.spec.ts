import { test, expect } from '@playwright/test';

/**
 * Prova, no app logado, duas ligações que só teste de unidade não demonstra:
 * o saldo de férias lendo `periodos_aquisitivos` e as faixas de INSS/IRRF
 * chegando da edge `tabelas-dominio` no início da sessão.
 */
test.describe('Telas ligadas — prova no app logado', () => {
  test('saldo de férias consulta os períodos aquisitivos e desenha a tabela', async ({ page }, testInfo) => {
    const consulta = page.waitForResponse(
      (r) =>
        r.url().includes('/functions/v1/external-db-bridge') &&
        (r.request().postData() ?? '').includes('periodos_aquisitivos'),
      { timeout: 30_000 }
    );
    await page.goto('/ferias');

    const resposta = await consulta;
    expect(resposta.status()).toBe(200);
    console.log(`[prova] periodos_aquisitivos via external-db-bridge: HTTP ${resposta.status()}`);

    const titulo = page.getByText('Saldo de Férias por Colaborador');
    await expect(titulo).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('cell', { name: /\[E2E-SEED\]/ }).first()).toBeVisible({ timeout: 15_000 });

    await titulo.scrollIntoViewIfNeeded();
    await testInfo.attach('saldo-ferias', { body: await page.screenshot(), contentType: 'image/png' });
  });

  test('faixas de INSS e IRRF do banco chegam ao app pela edge tabelas-dominio', async ({ page }) => {
    const linhas: Record<string, number> = { inss: 0, irrf: 0 };
    page.on('response', async (r) => {
      if (!r.url().includes('/functions/v1/tabelas-dominio') || r.request().method() !== 'POST') return;
      const { type, ano } = r.request().postDataJSON() as { type: string; ano?: number };
      const corpo = (await r.json().catch(() => null)) as { data?: unknown[] } | null;
      const total = r.ok() ? (corpo?.data?.length ?? 0) : 0;
      console.log(`[prova] tabelas-dominio ${type}/${ano}: HTTP ${r.status()}, ${total} linhas`);
      if (type in linhas) linhas[type] += total;
    });

    await page.goto('/folha');

    await expect.poll(() => linhas.inss, { timeout: 30_000 }).toBeGreaterThan(0);
    await expect.poll(() => linhas.irrf, { timeout: 30_000 }).toBeGreaterThan(0);
  });
});
