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

    // Outros cards da aba também citam o colaborador: tudo é lido dentro do card do saldo.
    const card = page
      .locator('div')
      .filter({ has: page.getByText('Saldo de Férias por Colaborador') })
      .filter({ has: page.getByRole('table') })
      .last();
    // "de 30 dias" só aparece se o período aquisitivo chegou à tabela (a tela zera a linha se a consulta falhar).
    await expect(card.getByRole('row').filter({ hasText: '[E2E-SEED] Colaborador Um' })).toContainText('de 30 dias', {
      timeout: 20_000,
    });

    // Print só do card: a página inteira mostraria o e-mail da conta no cabeçalho.
    await testInfo.attach('saldo-ferias', { body: await card.screenshot(), contentType: 'image/png' });
  });

  test('faixas de INSS e IRRF do banco chegam ao app pela edge tabelas-dominio', async ({ page }) => {
    // Exercício fixo: é o publicado no banco, e o teste não pode virar vermelho na virada do ano.
    const linhas: Record<string, number> = { 'inss/2026': 0, 'irrf/2026': 0 };
    page.on('response', async (r) => {
      if (!r.url().includes('/functions/v1/tabelas-dominio') || r.request().method() !== 'POST') return;
      const { type, ano } = r.request().postDataJSON() as { type: string; ano?: number };
      const corpo = (await r.json().catch(() => null)) as { data?: unknown[] } | null;
      const total = r.ok() ? (corpo?.data?.length ?? 0) : 0;
      console.log(`[prova] tabelas-dominio ${type}/${ano}: HTTP ${r.status()}, ${total} linhas`);
      const chave = `${type}/${ano}`;
      if (chave in linhas) linhas[chave] = total;
    });

    await page.goto('/folha');

    await expect.poll(() => linhas['inss/2026'], { timeout: 30_000 }).toBeGreaterThan(0);
    await expect.poll(() => linhas['irrf/2026'], { timeout: 30_000 }).toBeGreaterThan(0);
  });
});
