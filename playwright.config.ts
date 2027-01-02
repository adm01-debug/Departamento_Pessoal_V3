import { defineConfig, devices } from '@playwright/test';

const localE2EUrl = 'http://127.0.0.1:4173';
const baseURL = process.env.E2E_BASE_URL ?? localE2EUrl;

/**
 * Playwright E2E Configuration — V24
 *
 * Estrutura:
 *  - `e2e/auth.setup.ts` autentica uma única vez e persiste storageState em `e2e/.auth/user.json`
 *  - Specs autenticadas reusam essa sessão (projeto `authenticated`)
 *  - Specs públicas rodam sem auth (projeto `public`)
 *
 * Variáveis de ambiente (opcionais — defaults para sandbox local):
 *  E2E_BASE_URL          — URL alvo (default http://127.0.0.1:4173)
 *  VITE_DEV_PORT         — porta do Vite local (default 4173; deve coincidir
 *                          com E2E_BASE_URL para execuções locais)
 *  E2E_USER_EMAIL        — email do usuário de teste
 *  E2E_USER_PASSWORD     — senha do usuário de teste
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // E54: PR=0 retries (flakiness aparece onde é barato corrigir); main=2 (absorve intermitência de infra).
  retries: process.env.CI_BRANCH === 'main' ? 2 : 0,
  // Vite transforma módulos na primeira carga. Limitar a concorrência local
  // evita timeout por contenção de CPU e mantém a mesma ordem de grandeza da
  // execução de CI, sem esconder falhas por retries.
  workers: process.env.CI ? 2 : 4,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: process.env.CI ? [['html', { open: 'never' }], ['github'], ['list']] : [['html'], ['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  projects: [
    // 1) Setup global de autenticação (desktop)
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      grep: /autentica usuário de teste$/,
    },
    // 1b) Setup mobile — sessão Supabase SEPARADA para evitar revogação de token
    // (refresh tokens são single-use; partilhar user.json com mobile-smoke revoga a família)
    {
      name: 'setup-mobile',
      testMatch: /auth\.setup\.ts/,
      grep: /autentica usuário de teste \(mobile\)/,
      // Mesmo usuário e mesmo fator TOTP do 'setup': os dois verify MFA em paralelo
      // davam deadlock no Auth (HTTP 500 em /auth/v1/factors/:id/verify).
      dependencies: ['setup'],
    },
    // 1c) Setup de usuário não-admin (para specs RBAC)
    {
      name: 'setup-non-admin',
      testMatch: /auth-non-admin\.setup\.ts/,
    },
    // 2) Specs públicas (login, contratação externa, API auth errors)
    {
      name: 'public',
      testMatch: /public\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    // 3) Specs autenticadas (reusam storageState admin)
    {
      name: 'authenticated',
      testMatch: /authenticated\/.*\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/user.json',
      },
    },
    // 3a) Specs autenticadas SOMENTE-LEITURA (etapa 269 do QA · achado TS-12).
    // Abrem tela, conferem título/tabela/estado vazio e nunca escrevem. Rodam
    // antes do merge (job `playwright-readonly`, check obrigatório) porque não
    // precisam das credenciais de escrita do canônico.
    {
      name: 'authenticated-readonly',
      testMatch: /authenticated-readonly\/.*\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/user.json',
      },
    },
    // 3b) Specs autenticadas como usuário SEM privilégios (RBAC)
    {
      name: 'authenticated-non-admin',
      testMatch: /authenticated-non-admin\/.*\.spec\.ts/,
      dependencies: ['setup-non-admin'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/user-non-admin.json',
      },
    },
    // 4) Smoke mobile crítico (ponto offline, portal colaborador)
    // Usa storageState próprio: refresh tokens Supabase são single-use.
    // Partilhar user.json com desktop faz o GoTrue revogar a sessão.
    {
      name: 'mobile-smoke',
      testMatch: /mobile\/.*\.spec\.ts/,
      dependencies: ['setup-mobile'],
      use: {
        ...devices['Pixel 7'],
        storageState: 'e2e/.auth/user-mobile.json',
      },
    },
    // 5) Cleanup — logout roda POR ÚLTIMO (depende de authenticated + mobile-smoke).
    {
      name: 'cleanup',
      testMatch: /cleanup\/.*\.spec\.ts/,
      dependencies: ['authenticated', 'authenticated-non-admin', 'mobile-smoke'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/user.json',
      },
    },
  ],
  webServer: {
    // A Edge Function restringe Origin. O proxy Vite aplica a origem de
    // desenvolvimento permitida; sem esta variável o E2E local faria fetch
    // direto e transformaria uma resposta válida em erro de CORS.
    // VITE_PREMIACOES_MOCK liga o dataset fictício de premiações: sem ele o
    // spec `premiacoes-auditoria` procura eventos de auditoria que só existem
    // na vitrine e falha por ausência de dado, não por defeito.
    command:
      'VITE_DEV_PORT=4173 VITE_SUPABASE_FUNCTIONS_BASE=/functions/v1 VITE_DESEMPENHO_MOCK=true VITE_PREMIACOES_MOCK=true npm run dev',
    url: baseURL,
    // Codex review (P1, PR #238): com CI=true, reuseExistingServer=false
    // significa "sempre suba um servidor novo" -- e o Playwright ERRA (não
    // reusa) quando a URL alvo já está respondendo. post-deploy-smoke.yml
    // aponta E2E_BASE_URL para o deployment real (já no ar) com CI=true,
    // então a suíte quebrava sempre, antes de qualquer teste rodar. Quando
    // baseURL não é o endereço local (ou seja, aponta pra fora), reusar é
    // sempre a opção correta -- não existe `npm run dev` local a subir
    // contra uma URL de produção/preview. No CI "normal" (e2e.yml), baseURL
    // continua sendo localE2EUrl e o comportamento antigo (subir servidor
    // novo) é preservado.
    reuseExistingServer: baseURL !== localE2EUrl || !process.env.CI,
    timeout: 120_000,
  },
});
