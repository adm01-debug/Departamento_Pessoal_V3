import { test, expect } from '@playwright/test';

test.describe('Checklist Operacional e Auditoria de Rotas', () => {
  const ROTAS_ADMIN = ['/usuarios', '/configuracoes', '/auditoria', '/seguranca', '/backup'];

  for (const rota of ROTAS_ADMIN) {
    test(`Acesso administrativo e integridade: ${rota}`, async ({ page }) => {
      await page.goto(rota);

      // Sessão falsa/vencida cai em /login (ProtectedRoute → Navigate) e a
      // página de login não tem <nav>: sem esta checagem o teste mediria a
      // tela de login e passaria mesmo sem permissão (alarme 9339).
      await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });

      // Valida se não há erros 404/500
      const title = await page.title();
      expect(title).not.toContain('404');
      expect(title).not.toContain('Error');

      // Verifica elementos de layout padrão (Header/Sidebar)
      // O layout renderiza 2 <nav> (AppSidebar + MobileBottomNav); .first() pega o sidebar principal
      await expect(page.locator('nav').first()).toBeVisible();

      // Captura console logs para auditoria de erros silenciosos
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          console.error(`ERRO DETECTADO EM ${rota}: ${msg.text()}`);
        }
      });
    });
  }
});
