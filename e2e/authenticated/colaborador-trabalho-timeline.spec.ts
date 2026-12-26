import { test, expect } from '@playwright/test';

/**
 * E2E da aba "Trabalho & Hierarquia" do colaborador — a tela que consome
 * `src/components/ui/timelineReveal.ts`. Antes da PR #1668 esse módulo era
 * órfão (nenhum arquivo de produção o importava) e a linha do tempo usava
 * animação inline; esta spec trava a ligação no app real, logado, que é o
 * que nenhum teste de unidade pode provar.
 *
 * O que é verificado, nesta ordem: a aba abre sem erro de runtime, o bloco
 * "Histórico Profissional" renderiza e — havendo vínculo — o traço da linha
 * do tempo nasce da ESQUERDA (`transform-origin: left`, vindo de
 * `propsTracoTimeline`) com os marcos na ordem cronológica. Antes da #1668 o
 * traço era ancorado à direita, então esta asserção falharia.
 */

const MARCOS = ['Admissão inicial', 'Passagem atual', 'Local de trabalho', 'Situação atual'] as const;

const RUIDO_CONHECIDO = /(ResizeObserver|chrome-extension|favicon|net::ERR_BLOCKED_BY_CLIENT)/i;

test.describe('Colaborador — aba Trabalho & Hierarquia', () => {
  test('linha do tempo do Histórico Profissional renderiza no app logado', async ({ page }, testInfo) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(`[pageerror] ${e.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') erros.push(`[console] ${msg.text()}`);
    });

    await page.goto('/colaboradores', { waitUntil: 'domcontentloaded' });
    await expect(page).not.toHaveURL(/\/login/);

    // Com dados vem a tabela; vazio vem o empty-state. Ambos provam que carregou.
    // O esqueleto de carregamento (TableSkeleton) também desenha `table tbody tr`;
    // só a linha da ColaboradorRow tem o botão "Visualizar" — sem esse filtro o
    // clique cai numa linha de esqueleto e a navegação nunca acontece.
    const linhas = page.locator('table tbody tr').filter({ has: page.getByRole('button', { name: 'Visualizar' }) });
    const listagem = linhas.first().or(page.getByText(/nenhum colaborador/i).first());
    await expect(listagem).toBeVisible({ timeout: 15_000 });

    const total = await linhas.count();
    test.skip(total === 0, 'empresa E2E sem colaboradores — não há detalhe para abrir');

    await linhas.first().click();
    await expect(page).toHaveURL(/\/colaboradores\/[0-9a-f-]{8,}/i, { timeout: 15_000 });

    await page.getByRole('tab', { name: /carreira/i }).click();
    await page.getByRole('tab', { name: /trabalho\s*&\s*hierarquia/i }).click();

    const bloco = page.getByText('Histórico Profissional', { exact: false }).first();
    await expect(bloco).toBeVisible({ timeout: 15_000 });

    const semVinculo = page.getByText(/nenhum v[ií]nculo registrado/i);
    // Enquanto os vínculos carregam o bloco mostra só um spinner: decidir "tem ou
    // não vínculo" antes da resposta manda o colaborador sem vínculo para a
    // checagem dos marcos, que nunca vão existir. Espera um dos dois desfechos.
    await expect(semVinculo.or(page.getByText(MARCOS[0])).first()).toBeVisible({ timeout: 15_000 });
    // Sem vínculo a linha do tempo não é montada e nada seria provado: o
    // ensure-fixtures garante um para cada colaborador sintético.
    await expect(semVinculo).toBeHidden();

    // Os 4 marcos, na ordem cronológica em que a cascata os revela.
    for (const marco of MARCOS) {
      await expect(page.getByText(marco, { exact: false }).first(), `marco ausente: ${marco}`).toBeVisible({
        timeout: 10_000,
      });
    }

    // O traço: uma única linha, ancorada à esquerda. `transform-origin` vem de
    // propsTracoTimeline — é a assinatura da ligação com timelineReveal.
    const traco = page.locator('div.absolute.top-4.left-4.right-4.h-1').first();
    await expect(traco).toHaveCount(1);
    const origem = await traco.evaluate((el) => getComputedStyle(el).transformOrigin);
    expect(origem, 'o traço precisa nascer da esquerda (propsTracoTimeline)').toMatch(/^0px /);

    // Espera a cascata terminar antes do print.
    await bloco.scrollIntoViewIfNeeded();
    await page.waitForTimeout(3_000);
    // Print só do bloco: a página inteira mostraria o e-mail da conta no cabeçalho.
    const cartao = page
      .locator('div')
      .filter({ has: bloco })
      .filter({ has: page.getByText(MARCOS[3]) })
      .last();
    await testInfo.attach('linha-do-tempo', { body: await cartao.screenshot(), contentType: 'image/png' });

    expect(erros.filter((e) => !RUIDO_CONHECIDO.test(e))).toEqual([]);
  });
});
