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
    // A tela confere o ano em vigor e o seguinte, que podem ainda não ter tabela oficial. Por isso
    // são duas provas: a tela consulta a edge com sucesso, e a mesma sessão recebe a tabela de 2026.
    const anoEmVigor = new Date().getFullYear();
    const respondidas = new Set<string>();
    let consulta: { url: string; headers: Record<string, string> } | undefined;
    page.on('response', async (r) => {
      const pedido = r.request();
      if (!r.url().includes('/functions/v1/tabelas-dominio') || pedido.method() !== 'POST') return;
      const { type, ano } = pedido.postDataJSON() as { type: string; ano?: number };
      console.log(`[prova] tabelas-dominio ${type}/${ano}: HTTP ${r.status()}`);
      if (!r.ok()) return;
      consulta ??= { url: r.url(), headers: await pedido.allHeaders() };
      respondidas.add(`${type}/${ano}`);
    });

    await page.goto('/folha');

    await expect
      .poll(() => [...respondidas], { timeout: 30_000 })
      .toEqual(expect.arrayContaining([`inss/${anoEmVigor}`, `irrf/${anoEmVigor}`]));

    const { url, headers } = consulta!;
    for (const type of ['inss', 'irrf']) {
      const resposta = await page.request.post(url, {
        headers: { apikey: headers.apikey, authorization: headers.authorization },
        data: { type, ano: 2026 },
      });
      const { data } = (await resposta.json()) as { data?: unknown[] };
      console.log(`[prova] tabelas-dominio ${type}/2026: HTTP ${resposta.status()}, ${data?.length ?? 0} linhas`);
      expect(data?.length ?? 0, `${type}/2026`).toBeGreaterThan(0);
    }
  });
});
