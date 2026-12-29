import { test, expect } from '@playwright/test';

test.describe('Tela de Login (público)', () => {
  test('renderiza formulário de login', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByLabel(/e-?mail/i).first()).toBeVisible();
    await expect(page.getByLabel(/senha|password/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /entrar|login|acessar/i }).first()).toBeVisible();
  });

  test('exibe erro com credenciais inválidas', async ({ page }) => {
    // Resposta simulada: esta suíte roda em toda PR contra o serviço publicado, e cada
    // execução gravaria uma tentativa de login. O login de verdade é provado em auth.setup.ts.
    const enviados: unknown[] = [];
    await page.route('**/functions/v1/auth-login', (rota) => {
      enviados.push(rota.request().postDataJSON());
      return rota.fulfill({
        status: 401,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ success: false, error: 'Credenciais inválidas', code: 'INVALID_CREDENTIALS' }),
      });
    });

    await page.goto('/login');
    await page.getByLabel(/e-?mail/i).first().fill('inexistente@teste.local');
    await page.getByLabel(/senha|password/i).first().fill('senha-errada-123');
    await page.getByRole('button', { name: /entrar|login|acessar/i }).first().click();

    await expect(page.getByText('Email ou senha inválidos.').first()).toBeVisible({ timeout: 20_000 });
    expect(enviados).toEqual([{ email: 'inexistente@teste.local', password: 'senha-errada-123' }]);
  });

  test('protege rotas privadas redirecionando para /login', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForURL(/\/login/, { timeout: 10_000 });
    expect(page.url()).toContain('/login');
  });
});
