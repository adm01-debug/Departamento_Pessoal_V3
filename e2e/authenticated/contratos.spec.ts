import { test, expect } from '@playwright/test';

// P5-088: E2E — Contratos gerados
// Cobertura: listagem, badge de status, histórico de eventos do contrato e exportação CSV.
// A assinatura digital NÃO é exercitada aqui: ela vive em AssinarContratoPage e tem
// cobertura própria. A versão anterior deste comentário prometia o que a spec não testava.

const STATUS_LABEL = /rascunho|gerado|enviado|assinado|cancelado/i;

test.describe('Módulo Contratos Gerados', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contratos-gerados');
    await expect(page.getByRole('heading', { name: /contrato/i })).toBeVisible({ timeout: 10_000 });
    // A listagem só renderiza <table> quando há contratos; vazio mostra o
    // empty-state "Nenhum contrato encontrado…" — ambos provam que carregou.
    const loaded = page
      .locator('table, [role="grid"], [data-testid="contratos-list"]')
      .or(page.getByText(/nenhum contrato/i))
      .first();
    await expect(loaded).toBeVisible({ timeout: 8_000 });
  });

  const linhas = (page: import('@playwright/test').Page) => page.locator('tbody tr');

  test('renderiza listagem de contratos', async ({ page }) => {
    // Com dados aparece o cabeçalho da tabela; vazio, o empty-state.
    const listagem = page
      .locator('table thead, [data-testid="contratos-list"]')
      .or(page.getByText(/nenhum contrato/i))
      .first();
    await expect(listagem).toBeVisible({ timeout: 8_000 });
  });

  test('exibe badge de status em cada contrato listado', async ({ page }) => {
    const total = await linhas(page).count();
    test.skip(total === 0, 'empresa sem contratos gerados — não há status a verificar');
    // Toda linha precisa exibir o status: contrato sem status não é auditável.
    for (let i = 0; i < total; i++) {
      await expect(linhas(page).nth(i), `linha ${i} sem badge de status`).toContainText(STATUS_LABEL);
    }
  });

  test('abre o histórico de eventos de um contrato', async ({ page }) => {
    const total = await linhas(page).count();
    test.skip(total === 0, 'empresa sem contratos gerados — não há histórico a abrir');
    await linhas(page)
      .first()
      .getByTitle(/ver histórico/i)
      .click();
    // A trilha de auditoria abre em Sheet (role=dialog). Se ela parar de abrir,
    // este teste reprova — antes o catch vazio no fim do expect escondia isso.
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible({ timeout: 8_000 });
    await expect(drawer.getByText(/histórico de eventos/i).first()).toBeVisible();
    await expect(drawer.getByText(/trilha de auditoria/i)).toBeVisible();
  });

  test('exporta CSV dos contratos listados', async ({ page }) => {
    const total = await linhas(page).count();
    test.skip(total === 0, 'empresa sem contratos gerados — o botão de exportar fica desabilitado');
    const exportar = page.getByRole('button', { name: /exportar csv/i });
    await expect(exportar).toBeEnabled({ timeout: 8_000 });
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 15_000 }), exportar.click()]);
    // Download abortado tem de reprovar: a asserção antiga aceitava `failure()`.
    expect(await download.failure()).toBeNull();
    expect(download.suggestedFilename()).toMatch(/^contratos-.*\.csv$/);
    await expect(page.locator('[data-sonner-toast]').first()).toContainText(/exportado/i, { timeout: 8_000 });
  });
});
