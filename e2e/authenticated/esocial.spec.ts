import { test, expect, type Page } from '@playwright/test';

// P5-088: E2E — eSocial compliance
// Cobertura: dashboard, filtro de status, timeline e reenvio de evento com erro.
// Cada teste tem asserção de efeito: onde falta o dado, o teste é SKIPPED com motivo —
// nunca mais aprovado por `if (isVisible)` + catch vazio no fim do expect.

/** Linhas de evento: cada linha tem um checkbox próprio, além do "Selecionar Todos". */
const contarLinhas = async (page: Page) => Math.max(0, (await page.getByRole('checkbox').count()) - 1);

const semEventos = async (page: Page) => page.getByText(/nenhum evento registrado/i).isVisible();

test.describe('Módulo eSocial', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/esocial');
    await expect(page.getByRole('heading', { name: /esocial/i }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('renderiza dashboard esocial com contadores de status', async ({ page }) => {
    // O rótulo "Enviados" (<p>) é estático — visível já durante o loading.
    // O valor do contador só existe quando o Skeleton resolve (.text-3xl) —
    // assim verificamos a contagem de fato, não o placeholder.
    const sentCounter = page
      .locator('p', { hasText: /^Enviados$/i })
      .locator('..')
      .locator('.text-3xl')
      .first();
    await expect(sentCounter).toBeVisible({ timeout: 8_000 });
    await expect(sentCounter).toHaveText(/^\d+$/);
  });

  test('filtra eventos por status', async ({ page }) => {
    if (await semEventos(page)) test.skip(true, 'empresa sem eventos eSocial — nada a filtrar');
    const total = await contarLinhas(page);
    test.skip(total === 0, 'empresa sem eventos eSocial — nada a filtrar');

    await page
      .getByRole('combobox')
      .filter({ hasText: /status/i })
      .click();
    await page.getByRole('option', { name: /com erro/i }).click();
    await page.waitForLoadState('networkidle');

    const filtradas = await contarLinhas(page);
    // Filtro nunca aumenta a lista.
    expect(filtradas, 'o filtro de status devolveu mais linhas que o total').toBeLessThanOrEqual(total);
    // E toda linha visível tem de pertencer ao status escolhido. O botão "Reenviar"
    // só existe para `status === 'erro'` (ESocialPage), então a contagem dele é a
    // prova de que a lista foi filtrada de fato — status mistos reprovam aqui.
    const reenviarVisiveis = await page.getByRole('button', { name: /reenviar/i }).count();
    expect(reenviarVisiveis, 'há linha sem o status escolhido na lista filtrada').toBe(filtradas);
  });

  test('exibe linha do tempo de envio (timeline)', async ({ page }) => {
    // A timeline mora na aba "Timeline" — na aba default (Eventos) o seletor
    // antigo nunca existia e o teste passava sem olhar nada.
    await page.getByRole('tab', { name: /timeline/i }).click();
    await expect(page.getByText(/histórico de eventos & transmissões/i)).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText(/rastreabilidade completa/i)).toBeVisible();
  });

  test('retry de evento com erro — fluxo completo', async ({ page }) => {
    await page.goto('/esocial?status=erro');
    await page
      .getByRole('combobox')
      .filter({ hasText: /status/i })
      .click();
    await page.getByRole('option', { name: /com erro/i }).click();
    await page.waitForLoadState('networkidle');

    const reenviar = page.getByRole('button', { name: /reenviar/i }).first();
    test.skip(!(await reenviar.isVisible()), 'nenhum evento com erro nesta empresa — nada a reenviar');
    await expect(page.getByRole('button', { name: /reenviar/i }).first()).toBeEnabled({ timeout: 8_000 });
    await page
      .getByRole('button', { name: /reenviar/i })
      .first()
      .click();
    // O hook useESocial sempre mostra toast (sucesso, simulação repetida ou erro).
    await expect(page.locator('[data-sonner-toast]').first()).toContainText(/reenviad|simulaç|erro/i, {
      timeout: 15_000,
    });
  });

  test('proteção: rota esocial requer autenticação', async ({ page, context }) => {
    // Mesmo mecanismo de session-expiration.spec.ts (provado em CI): limpa a
    // sessão sb-* no MESMO contexto. Um browser.newContext() paralelo fica
    // preso no spinner de auth-init (contenção de navigator.locks do
    // supabase-js entre contextos da mesma origem).
    await context.clearCookies();
    await page.evaluate(() => {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('sb-') || k.includes('supabase'))
        .forEach((k) => localStorage.removeItem(k));
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('sb-') || k.includes('supabase'))
        .forEach((k) => sessionStorage.removeItem(k));
    });
    await page.goto('/esocial');
    await expect(page).toHaveURL(/\/login/i, { timeout: 15_000 });
  });
});
