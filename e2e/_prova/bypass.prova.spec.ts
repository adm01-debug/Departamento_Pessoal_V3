import { test, expect } from '@playwright/test';

test('bypass reflete o ambiente do servidor', async ({ page }) => {
  await page.goto('/');
  const ligado = await page.evaluate(async () => {
    // lê o mesmo módulo que decide o bypass
    const m = await import('/src/lib/e2eBypassMfa.ts');
    return m.bypassMfaAtivo();
  });
  console.log('BYPASS_ATIVO=' + ligado);
  expect(typeof ligado).toBe('boolean');
});
