# 01 — INVENTÁRIO (auditoria de QA)

Repositório: `/home/user/Departamento_Pessoal_V3` · auditoria **somente leitura** · consolidado em 2026-11-23.

Este documento é **mapa e registro de cobertura**. A análise dos defeitos está em
`docs/qa/03-ACHADOS.md` (344 achados, 339 válidos) e a matriz de cenários em `docs/qa/02-CENARIOS.md`
(263 cenários em 14 jornadas). Aqui os achados aparecem no máximo como **referência cruzada por id**.

Fontes de cada número, sempre citadas na própria linha:

| Sigla                                | Fonte                                                                                                                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `banco.json`                         | `inventario/estado/banco.json` — medição **real** do banco canônico `frjbfeamybqsejlvmqbl`, papel `ci_auditor` (`papel_ignora_rls: false`), `medido_em: 2026-11-21T19:21:11Z` |
| `rotas.json`                         | `inventario/estado/rotas.json` — gerado por `scripts/inventario/gerar-rotas.mjs`                                                                                              |
| `edges.json`                         | `inventario/estado/edges.json` — `gerado_em: 2026-11-21T19:21:15Z`                                                                                                            |
| `funcionalidades.json`               | `inventario/estado/funcionalidades.json` — 20 funcionalidades, 20 verificadas, 0 regressões                                                                                   |
| `inv-<camada>.md`                    | os 13 relatórios de inventário por camada, em `…/scratchpad/audit/`                                                                                                           |
| `cenarios.json` / `consolidado.json` | matriz de cenários e achados consolidados da auditoria                                                                                                                        |
| comando                              | saída real de comando executado nesta auditoria (seção 7)                                                                                                                     |

---

## 1. O sistema em uma página

**O que é.** Sistema de Departamento Pessoal / RH brasileiro, multiempresa, em produção. Cobre o ciclo
de vida do vínculo (admissão digital com portal público, dossiê do colaborador, movimentações,
desligamento e rescisão), folha de pagamento (cálculo, fechamento, holerite, provisões, 13º, CNAB/PIX,
contabilidade), jornada (ponto por app/quiosque/coletor REP, banco de horas, escalas, feriados,
espelho assinado, AFD/AEJ/AFDT), férias (programação, aprovação, coletivas, reconciliação com a folha),
benefícios e descontos, SST (ASO, EPI, CAT, PGR, extintores, clínicas), obrigações acessórias (eSocial,
FGTS Digital, DCTFWeb, guias), gestão de pessoas (avaliação Nine-Box, PDI, treinamentos, recrutamento,
premiações, pesquisas de clima), e governança (auditoria, LGPD, backup, controle de acesso, canal de ética).

**Quem usa.** Operação de RH/DP de um grupo de empresas (papéis `admin`, `rh`, `gestor`, `user`), o
colaborador pelo portal autenticado (`/portal`, `/holerites`, `/ponto`), e três públicos **não
autenticados** por token em URL: candidato em admissão (`/contratacao`), signatário de contrato
(`/assinar-contrato/:token`, `/verificar-contrato`) e colaborador dando ciência de medida disciplinar
(`/ciencia-medida/:token`). Há ainda um ator máquina: o coletor de ponto AtecSoft
(`tools/coletor-ponto-atecsoft`), que autentica por token de dispositivo.

**Stack real** (versões lidas em `package.json`; `name: departamento-pessoal`, `version: 18.0.1`,
`private: true`, `type: module`, `engines.node: 22.x`, `packageManager: npm@10.x`):

| Camada             | Pacote                                                                                                                        | Versão                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| UI                 | `react` / `react-dom`                                                                                                         | 19.3.1                                                                            |
| Rotas              | `react-router-dom`                                                                                                            | ^7.18.5                                                                           |
| Estado de servidor | `@tanstack/react-query`                                                                                                       | ^5.105.3                                                                          |
| Estado de cliente  | `zustand`                                                                                                                     | ^5.1.0 (1 store)                                                                  |
| Backend SDK        | `@supabase/supabase-js`                                                                                                       | ^2.119.0                                                                          |
| Build              | `vite`                                                                                                                        | ^8.3.7 (+ `@vitejs/plugin-react` 6.3.0)                                           |
| Linguagem          | `typescript`                                                                                                                  | 6.0.3 (**não bumpar para ≥ 6.1** — `AGENTS.md` §8; `dependabot.yml:19-21` ignora) |
| Estilo             | `tailwindcss` ^4.3.0 + `class-variance-authority` ^0.7.0 + `tailwind-merge` ^3.7.0 + shadcn/ui sobre 19 pacotes `@radix-ui/*` |
| Validação          | `zod` ^4.6.5 + `react-hook-form` ^7.91.0                                                                                      |
| Testes             | `vitest` 5.1.0 · `@playwright/test` 1.65.0                                                                                    |
| Observabilidade    | `@sentry/react` 11.11.0                                                                                                       |
| Outros de peso     | `recharts` ^3.10.1 · `date-fns` ^4.4.0 · `jspdf` 4.2.1 · `crypto-js` 4.2.0 · `lucide-react` ^1.67.0                           |
| Lint/format        | `eslint` ^10.14.0 · `prettier` 3.9.10                                                                                         |
| Backend            | Supabase: Postgres **17.6**, PostgREST, Auth (PKCE), Storage, Realtime, Edge Functions **Deno** (`deno-version: v2.x` no CI)  |

Dependências: 61 de produção, 35 de desenvolvimento. Gerenciador **npm único** (`npm ci`; nunca Bun/yarn/pnpm).

**Pontos de entrada.**

| Arquivo                                            | Papel                                                                                                                                                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `index.html` (71 linhas)                           | casca da SPA; CSP restritiva em `<meta http-equiv>` (`index.html:17`), título `Sistema DP - Departamento Pessoal` (`:20`), JSON-LD (`:45-59`)                                                                                                                |
| `src/main.tsx` (≈212 linhas)                       | `Sentry.init` só em `PROD` com `VITE_SENTRY_DSN` (`:13`); árvore de providers em `:190-212` — `ErrorBoundary > HelmetProvider > QueryProvider > BrowserRouter > ThemeProvider > ToastProvider > AuthProvider > NotificationProvider > EmpresaProvider > App` |
| `src/App.tsx` (527 linhas)                         | 116 `<Route>`; lazy em `LazyPage` = `RouteErrorBoundary + Suspense` (`:171-181`); exceção `/contratacao` (`:517-524`), sem boundary                                                                                                                          |
| `src/integrations/supabase/client.ts` (449 linhas) | único `createClient` do projeto; exporta `supabaseBase` (direto) e `supabase` (Proxy que roteia `from`/`rpc` pela edge `external-db-bridge`)                                                                                                                 |
| `supabase/functions/<nome>/index.ts`               | 68 Edge Functions Deno (ver §2.5)                                                                                                                                                                                                                            |

**Como builda.** `npm run build` = `node scripts/check-dependencies.js && node scripts/generate-audit-pdf.js && vite build`
(`package.json`). Dois scripts rodam **antes** do `vite build`: o verificador de dependências e um gerador
de PDF que lê `AUDIT_REPORT.md` e faz `process.exit(1)` em qualquer erro
(`scripts/generate-audit-pdf.js:5,29-31`) — isto é, o build de produção depende de um gerador de PDF de
documentação (`inv-infra-ci.md` §4). Gate de orçamento de bundle: `scripts/.bundle-budget.json`
(`js_total_kb: 7960`, `js_max_chunk_kb: 980`, `css_total_kb: 350`).

**Como faz deploy.** Vercel pela **integração Git**: merge na `main` é produção. Nenhum workflow do
repositório publica o front — busca por `vercel`/`VERCEL` em `.github/workflows/` só devolve URLs
(`inv-infra-ci.md` §4). `deploy.yml` valida vars, roda `npm ci` + `npm run build`, publica `dist/` como
artifact, gera attestation OIDC e roda `check-bundle-budget.mjs` — e **é** um dos 10 checks obrigatórios
(contexto `Build`). `post-deploy-smoke.yml` escuta `deployment_status` com `state=success` e
`environment=Production`, isto é, depende do deployment que a Vercel publica.
Edge Functions e DDL têm caminhos próprios, ambos com `environment: production` no GitHub:
`canonical-edge-functions.yml` e `canonical-migrations.yml` (`validate` → `apply` → `verify`, só a partir
da `main`, com lote hardcoded no YAML em `canonical-migrations.yml:247-253`).

**Ambientes que existem de fato.**

| Ambiente                            | O que é                                                                                                                                                 | Evidência                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Produção                            | Vercel (integração Git, merge na `main`) + banco canônico `frjbfeamybqsejlvmqbl` + Edge Functions do mesmo projeto                                      | `supabase/config.toml:3`; `AGENTS.md` §6                     |
| Preview por PR                      | build/preview da Vercel por pull request; `deploy.yml` roda em `pull_request` (`deploy.yml:3-6`)                                                        | `deploy.yml`                                                 |
| Local                               | `npm run dev` (Vite, porta default 4173 via `VITE_DEV_PORT`, `vite.config.ts:32`); proxy de funções por `VITE_SUPABASE_FUNCTIONS_BASE` (`client.ts:18`) | `package.json`, `vite.config.ts`                             |
| `environment: production` do GitHub | gate de aprovação manual dos workflows canônicos (migrations, edge functions, probes, sql-diag)                                                         | `canonical-migrations.yml:33` etc.                           |
| Sandbox eSocial                     | **não é ambiente de infraestrutura**: é um gate dentro da própria function (`enviar-esocial` responde 503 fora do sandbox e grava `status: 'simulado'`) | `supabase/functions/enviar-esocial/index.ts:145-155,196-222` |

**O banco canônico é único — não existe banco de homologação.** Toda a operação (produção, preview por
PR e a suíte E2E autenticada) aponta para `frjbfeamybqsejlvmqbl`. O próprio E2E valida isso antes de
rodar (`e2e.yml:66` e `:204`: `test "$VITE_SUPABASE_URL" = 'https://frjbfeamybqsejlvmqbl.supabase.co'`) e
a suíte **escreve e apaga** nesse banco (`e2e/cleanup/seed-cleanup.spec.ts:71-72` faz `DELETE` em
`folhas_pagamento` e `colaboradores` filtrado pelo CNPJ sintético; `e2e.yml:224-231` recria as fixtures
a cada execução). Não há `supabase/config.toml` apontando para um segundo projeto, nem workflow de
migration para outro ref. Consequência metodológica: **não existe lugar seguro para ensaiar DDL**, e o
ledger de migrations não é legível pelo papel de auditoria (`banco.json` → `coleta.secoes_indisponiveis`:
`permission denied for schema supabase_migrations`).

**Governança de merge.** `main` squash/rebase, histórico linear, **10 checks obrigatórios e 0 aprovações**
(`infra/github/ruleset-main.json:21,35-45`), code owner só nos caminhos de `.github/CODEOWNERS`
(23 linhas, **sem regra `*`** — declarado em `CODEOWNERS:3`). Há 1 bypass actor com `bypass_mode: always`
(`ruleset-main.json:47`).

---

## 2. Inventário por camada

### 2.1 Páginas, rotas e guardas de acesso

Fonte: `inv-rotas.md` (leitura linha a linha de `src/App.tsx`, `ProtectedRoute.tsx`, `AdminRoute.tsx`,
`PermissionRoute.tsx`, `MfaGate.tsx`, `AppSidebar.tsx`, `MainLayout.tsx`, `MobileBottomNav.tsx`) cruzado
com `rotas.json`.

| Métrica                                             | Valor                                                                                  | Como foi medido                                                 |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `<Route>` declarados em `App.tsx`                   | **116** (115 URLs distintas + `index`)                                                 | parser próprio; confere com `rotas.json → resumo.urls: 116`     |
| Arquivos `src/pages/*.tsx`                          | **110**                                                                                | `ls src/pages/*.tsx \| wc -l`; `rotas.json → resumo.telas: 110` |
| Páginas em `src/pages/` não importadas em `App.tsx` | **0**                                                                                  | laço de `grep` sobre os 110 arquivos                            |
| Itens de menu em `AppSidebar`                       | **91** (90 em `menuGroups` + `portalItem`)                                             | `grep -c "path: '"`; `rotas.json → resumo.itens_de_menu: 91`    |
| Itens `adminOnly: true`                             | **21**                                                                                 | `AppSidebar.tsx:140…314`                                        |
| Rotas sob `AdminRoute` (admin + MFA)                | **22**                                                                                 | `rotas.json → resumo.urls_admin: 22`                            |
| Rotas sob `PermissionRoute`                         | **1** (`/auditoria`, `auditoria.read`)                                                 | `App.tsx:291-298`                                               |
| Rotas públicas (sem guarda)                         | **7**                                                                                  | `rotas.json → resumo.urls_publicas: 7`                          |
| Rotas protegidas só por `ProtectedRoute`            | **86**                                                                                 | 116 − 22 − 1 − 7                                                |
| Rotas sem item de menu                              | **12**, das quais **2 órfãs de fato** (`/design-system`, `/avaliacao/ninebox-preview`) | `rotas.json → rotas_sem_item_de_menu`, conferida uma a uma      |
| Itens de menu apontando para rota inexistente       | **0**                                                                                  | cruzamento menu × rotas                                         |
| Hooks distintos citados pelas telas                 | **160**                                                                                | `rotas.json → resumo.hooks_distintos`                           |
| `problemas` reportados pelo gerador                 | **0** (escopo estreito — só `menu_aponta_rota_admin`, e só no `AppSidebar`)            | `gerar-rotas.mjs:371-372`                                       |

**O que cada guarda valida de fato:**

| Guarda            | Arquivo                                      | Valida                                                                                                                           | Falha ao verificar                                                                       |
| ----------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `ProtectedRoute`  | `src/components/ProtectedRoute.tsx` (232 l.) | sessão autenticada + MFA próprio (2ª cópia da máquina TOTP, `:16-91`,`:173-229`). **Não** olha papel, permissão nem `empresa_id` | **FAIL-OPEN** — `.catch(() => setMfaGate('ok'))` (`:56-59`)                              |
| `AdminRoute`      | `src/components/AdminRoute.tsx` (27 l.)      | `user.roles.includes('admin')` (`AuthContext.tsx:396`) → `MfaGate`                                                               | fail-closed, mas **não distingue** "não é admin" de "não consegui ler os papéis" (`:24`) |
| `PermissionRoute` | `src/components/PermissionRoute.tsx` (58 l.) | `isAdmin \|\| pode(resource, action)` sobre `public.permissions` → `MfaGate`                                                     | distingue: `ErroVerificacaoPermissao` (`:49-51`)                                         |
| `MfaGate`         | `src/components/MfaGate.tsx` (253 l.)        | claim `aal2` do JWT                                                                                                              | **FAIL-CLOSED** (`:135-141`)                                                             |
| Bypass de MFA     | `VITE_E2E_BYPASS_MFA === 'true'`             | lido em `ProtectedRoute.tsx:23,32` e `MfaGate.tsx:96,106`, **sem amarra a `import.meta.env.DEV`**                                | valor efetivo em produção **não verificado**                                             |

**Superfícies de navegação** (4, só 2 filtram por admin): `AppSidebar.tsx:624-632` (filtra),
`MobileBottomNav.tsx:23` (filtra), `command-palette.tsx` (**não** filtra; expõe `/auditoria`, `/usuarios`,
`/backup`, `/configuracoes`), `MobileQuickActions.tsx:104` e `user-profile-menu.tsx:106,116` (**não** filtram).

**As 7 rotas públicas:** `/login`, `/auth/callback`, `/assinar-contrato/:token`, `/verificar-contrato`,
`/verificar-contrato/:hash`, `/ciencia-medida/:token`, `/contratacao`.

**As 22 rotas sob `AdminRoute`:** `/lgpd` · `/seguranca` · `/backup` · `/usuarios` · `/configuracoes` ·
`/configuracoes/contratos-templates` · `/contratos-gerados` · `/controle-acesso` · `/admin/telemetria` ·
`/admin/idempotencia` · `/admin/operacao` · `/admin/security` · `/admin/ponto/divergencias` ·
`/admin/diagnostico-migracao` · `/admin/sst/dashboard` · `/admin/sst/clinicas` · `/admin/sst/agendamentos` ·
`/admin/sst/aso` · `/admin/sst/epis` · `/admin/sst/extintores` · `/admin/sst/cat` · `/admin/sst/regimento`.
(`/seguranca` e `/backup` não têm item de menu, mas têm link em `user-profile-menu.tsx:116` e `command-palette.tsx:267`.)

#### Tabela completa — 116 rotas

| #   | rota                                 | App.tsx | componente                   | guarda efetiva                                                                 | item de menu                                                     |
| --- | ------------------------------------ | ------- | ---------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| 1   | `/login`                             | :194    | LoginPage                    | nenhuma (pública)                                                              | —                                                                |
| 2   | `/auth/callback`                     | :195    | AuthCallbackPage             | nenhuma (pública)                                                              | —                                                                |
| 3   | `/ponto/kiosk`                       | :197    | PontoKioskPage               | ProtectedRoute (direta, fora do MainLayout)                                    | —                                                                |
| 4   | `/assinar-contrato/:token`           | :204    | AssinarContratoPage          | nenhuma (pública)                                                              | —                                                                |
| 5   | `/verificar-contrato`                | :205    | VerificarContratoPage        | nenhuma (pública)                                                              | —                                                                |
| 6   | `/verificar-contrato/:hash`          | :206    | VerificarContratoPage        | nenhuma (pública)                                                              | —                                                                |
| 7   | `/ciencia-medida/:token`             | :207    | CienciaMedidaPage            | nenhuma (pública)                                                              | —                                                                |
| 8   | `/`                                  | :210    | Navigate                     | ProtectedRoute (pai, :212)                                                     | —                                                                |
| 9   | `/ (index)`                          | :217    | Navigate → dashboard         | ProtectedRoute                                                                 | —                                                                |
| 10  | `/dashboard`                         | :218    | DashboardPage                | ProtectedRoute                                                                 | Dashboard (:100)                                                 |
| 11  | `/dashboard-executivo`               | :219    | DashboardExecutivoPage       | ProtectedRoute                                                                 | Dashboard Executivo (:101)                                       |
| 12  | `/colaboradores`                     | :222    | ColaboradoresPage            | ProtectedRoute                                                                 | Colaboradores (:103)                                             |
| 13  | `/colaboradores/novo`                | :223    | ColaboradorFormPage          | ProtectedRoute                                                                 | —                                                                |
| 14  | `/colaboradores/editar/:id`          | :224    | ColaboradorFormPage          | ProtectedRoute                                                                 | —                                                                |
| 15  | `/colaboradores/:id`                 | :225    | ColaboradorDetalhesPage      | ProtectedRoute                                                                 | —                                                                |
| 16  | `/admissoes`                         | :228    | AdmissoesPage                | ProtectedRoute                                                                 | Admissões (:114)                                                 |
| 17  | `/afastamentos`                      | :229    | AfastamentosPage             | ProtectedRoute                                                                 | Afastamentos (:150)                                              |
| 18  | `/desligamentos`                     | :230    | DesligamentosPage            | ProtectedRoute                                                                 | Desligamentos (:116)                                             |
| 19  | `/ferias`                            | :231    | FeriasPage                   | ProtectedRoute                                                                 | Férias (:149)                                                    |
| 20  | `/ferias/programacao`                | :232    | FeriasProgramacaoPage        | ProtectedRoute                                                                 | — (link `<a href>` em FeriasPage.tsx:186)                        |
| 21  | `/ponto`                             | :233    | PontoPage                    | ProtectedRoute                                                                 | Ponto (:136)                                                     |
| 22  | `/faltas`                            | :234    | FaltasPage                   | ProtectedRoute                                                                 | Faltas (:154)                                                    |
| 23  | `/beneficios`                        | :235    | BeneficiosPage               | ProtectedRoute                                                                 | Benefícios (:166)                                                |
| 24  | `/beneficios/novo`                   | :236    | BeneficioFormPage            | ProtectedRoute                                                                 | —                                                                |
| 25  | `/beneficios/:id/editar`             | :237    | BeneficioFormPage            | ProtectedRoute                                                                 | —                                                                |
| 26  | `/folha`                             | :240    | FolhaPage                    | ProtectedRoute                                                                 | Folha de Pagamento (:165)                                        |
| 27  | `/folha/calcular`                    | :241    | FolhaPagamentoPage           | ProtectedRoute                                                                 | —                                                                |
| 28  | `/folha/compliance`                  | :242    | FolhaCompliancePage          | ProtectedRoute                                                                 | Compliance Folha (:175)                                          |
| 29  | `/rubricas`                          | :243    | RubricasPage                 | ProtectedRoute                                                                 | Rubricas (:173)                                                  |
| 30  | `/provisoes`                         | :244    | ProvisoesPage                | ProtectedRoute                                                                 | Provisões (:174)                                                 |
| 31  | `/passivo-trabalhista`               | :245    | PassivoTrabalhistaPage       | ProtectedRoute                                                                 | Passivo Trabalhista (:102)                                       |
| 32  | `/financeiro-bancario`               | :246    | FinanceiroBancarioPage       | ProtectedRoute                                                                 | Bancário CNAB/Pix (:169)                                         |
| 33  | `/contabilidade`                     | :247    | ContabilidadePage            | ProtectedRoute                                                                 | Contabilidade (:170)                                             |
| 34  | `/contabilidade/canal`               | :248    | CanalContabilidadePage       | ProtectedRoute                                                                 | Canal Contabilidade (:171)                                       |
| 35  | `/empresas`                          | :251    | EmpresasPage                 | ProtectedRoute                                                                 | Empresas (:192)                                                  |
| 36  | `/empresas/novo`                     | :252    | EmpresaFormPage              | ProtectedRoute                                                                 | —                                                                |
| 37  | `/empresas/editar/:id`               | :253    | EmpresaFormPage              | ProtectedRoute                                                                 | —                                                                |
| 38  | `/cargos`                            | :254    | CargosPage                   | ProtectedRoute                                                                 | Cargos (:193)                                                    |
| 39  | `/cargos-salarios`                   | :255    | PlanoCargosSalariosPage      | ProtectedRoute                                                                 | Cargos & Salários PCS (:194)                                     |
| 40  | `/departamentos`                     | :257    | DepartamentosPage            | ProtectedRoute                                                                 | Departamentos (:195)                                             |
| 41  | `/lotacoes`                          | :258    | LotacoesPage                 | ProtectedRoute                                                                 | Lotações (:127)                                                  |
| 42  | `/locais-trabalho`                   | :259    | LocaisTrabalhoPage           | ProtectedRoute                                                                 | Locais de Trabalho (:197)                                        |
| 43  | `/centros-custo`                     | :260    | CentrosCustoPage             | ProtectedRoute                                                                 | Centros de Custo (:196)                                          |
| 44  | `/times`                             | :261    | TimesPage                    | ProtectedRoute                                                                 | Times (:125)                                                     |
| 45  | `/promo-brindes`                     | :262    | PromoBrindesPage             | ProtectedRoute                                                                 | Promo Brindes (:298)                                             |
| 46  | `/promo-brindes/vinculos`            | :263    | VinculosPromoPage            | ProtectedRoute                                                                 | Vínculos Promo (:299)                                            |
| 47  | `/organograma`                       | :264    | OrganogramaPage              | ProtectedRoute                                                                 | Organograma (:104)                                               |
| 48  | `/avaliacao`                         | :267    | AvaliacaoPage                | ProtectedRoute                                                                 | Avaliação & Performance (:117)                                   |
| 49  | `/avaliacao/ninebox-preview`         | :269    | NineBoxPreviewPage           | ProtectedRoute (**só DEV**, `App.tsx:268`)                                     | — (**órfã**)                                                     |
| 50  | `/treinamentos`                      | :271    | TreinamentosPage             | ProtectedRoute                                                                 | Treinamentos (:120)                                              |
| 51  | `/recrutamento`                      | :272    | RecrutamentoPage             | ProtectedRoute                                                                 | Recrutamento (:121)                                              |
| 52  | `/onboarding`                        | :273    | OnboardingPage               | ProtectedRoute                                                                 | Onboarding (:115)                                                |
| 53  | `/pesquisas-clima`                   | :274    | PesquisasClimaPage           | ProtectedRoute                                                                 | Pesquisas Clima (:122)                                           |
| 54  | `/documentos`                        | :277    | DocumentosPage               | ProtectedRoute                                                                 | Documentos (:206)                                                |
| 55  | `/gerador-documentos`                | :278    | GeradorDocumentosPage        | ProtectedRoute                                                                 | Gerador Docs (:207)                                              |
| 56  | `/assinaturas`                       | :279    | AssinaturasPage              | ProtectedRoute                                                                 | Assinaturas (:208)                                               |
| 57  | `/esocial`                           | :280    | ESocialPage                  | ProtectedRoute                                                                 | eSocial (:209)                                                   |
| 58  | `/obrigacoes-fiscais`                | :281    | ObrigacoesFiscaisPage        | ProtectedRoute                                                                 | Obrigações Fiscais (:178)                                        |
| 59  | `/sst`                               | :282    | SSTPage                      | ProtectedRoute                                                                 | Visão Geral SST (:242) **+ SST (:286) — duplicado**              |
| 60  | `/epis`                              | :283    | EPIsPage                     | ProtectedRoute                                                                 | EPIs (:258)                                                      |
| 61  | `/auditoria`                         | :292    | AuditoriaPage                | ProtectedRoute + **PermissionRoute(`auditoria.read`)** + MFA                   | Auditoria **[adminOnly]** (:210) — menu mais restrito que a rota |
| 62  | `/canal-etica`                       | :299    | CanalEticaPage               | ProtectedRoute                                                                 | Canal Ética (:226)                                               |
| 63  | `/lgpd`                              | :301    | LGPDPage                     | **AdminRoute** + MFA                                                           | LGPD [adminOnly] (:211)                                          |
| 64  | `/seguranca`                         | :309    | SegurancaPage                | **AdminRoute** + MFA                                                           | —                                                                |
| 65  | `/assistente-ia`                     | :318    | AssistenteIAPage             | ProtectedRoute                                                                 | Assistente IA (:105)                                             |
| 66  | `/calculadora-rescisao`              | :319    | CalculadoraRescisaoPage      | ProtectedRoute                                                                 | Rescisão (:287)                                                  |
| 67  | `/importacao`                        | :320    | ImportacaoPage               | ProtectedRoute                                                                 | Importação (:288)                                                |
| 68  | `/backup`                            | :322    | BackupPage                   | **AdminRoute** + MFA                                                           | —                                                                |
| 69  | `/notificacoes`                      | :329    | NotificacoesPage             | ProtectedRoute                                                                 | —                                                                |
| 70  | `/usuarios`                          | :331    | UsuariosPage                 | **AdminRoute** + MFA                                                           | Usuários [adminOnly] (:290)                                      |
| 71  | `/perfil`                            | :338    | PerfilPage                   | ProtectedRoute                                                                 | —                                                                |
| 72  | `/configuracoes`                     | :340    | ConfiguracoesPage            | **AdminRoute** + MFA                                                           | Configurações [adminOnly] (:294)                                 |
| 73  | `/admin/telemetria`                  | :350    | AdminTelemetriaPage          | **AdminRoute** + MFA                                                           | Telemetria [adminOnly] (:301)                                    |
| 74  | `/admin/idempotencia`                | :358    | AdminIdempotenciaPage        | **AdminRoute** + MFA                                                           | Idempotência [adminOnly] (:302)                                  |
| 75  | `/admin/operacao`                    | :366    | AdminOperacaoPage            | **AdminRoute** + MFA                                                           | Operação (Painel) [adminOnly] (:303)                             |
| 76  | `/admin/security`                    | :374    | AdminSecurityPage            | **AdminRoute** + MFA                                                           | Segurança (Alertas) [adminOnly] (:307)                           |
| 77  | `/admin/ponto/divergencias`          | :382    | AdminPontoDivergenciasPage   | **AdminRoute** + MFA                                                           | Divergências de Ponto [adminOnly] (:140)                         |
| 78  | `/admin/sst/clinicas`                | :390    | AdminClinicasPartnersPage    | **AdminRoute** + MFA                                                           | Clínicas Parceiras [adminOnly] (:246)                            |
| 79  | `/admin/sst/agendamentos`            | :398    | AdminAgendamentoExamesPage   | **AdminRoute** + MFA                                                           | Agendamento de Exames [adminOnly] (:253)                         |
| 80  | `/admin/sst/aso`                     | :406    | AdminAsoWorkflowPage         | **AdminRoute** + MFA                                                           | ASO Workflow [adminOnly] (:257)                                  |
| 81  | `/admin/sst/epis`                    | :414    | AdminEpisFichasPage          | **AdminRoute** + MFA                                                           | Fichas de EPI [adminOnly] (:259)                                 |
| 82  | `/admin/sst/extintores`              | :422    | AdminExtintoresPage          | **AdminRoute** + MFA                                                           | Extintores NR-23 [adminOnly] (:263)                              |
| 83  | `/admin/sst/dashboard`               | :430    | AdminSstDashboardPage        | **AdminRoute** + MFA                                                           | Dashboard SST [adminOnly] (:238)                                 |
| 84  | `/admin/sst/cat`                     | :438    | AdminCatPage                 | **AdminRoute** + MFA                                                           | CAT Eletrônica [adminOnly] (:267)                                |
| 85  | `/admin/sst/regimento`               | :446    | AdminRegimentoInternoPage    | **AdminRoute** + MFA                                                           | Regimento Interno [adminOnly] (:271)                             |
| 86  | `/admin/diagnostico-migracao`        | :454    | AdminDiagnosticoMigracaoPage | **AdminRoute** + MFA                                                           | Diagnóstico Migração [adminOnly] (:314)                          |
| 87  | `/horas-extras`                      | :463    | HorasExtrasPage              | ProtectedRoute                                                                 | Horas Extras (:144)                                              |
| 88  | `/feriados`                          | :464    | FeriadosPage                 | ProtectedRoute                                                                 | Feriados (:155)                                                  |
| 89  | `/jornadas`                          | :465    | JornadasPage                 | ProtectedRoute                                                                 | Jornadas (:145)                                                  |
| 90  | `/turnos`                            | :466    | TurnosPage                   | ProtectedRoute                                                                 | Turnos & Escalas (:148)                                          |
| 91  | `/escalas`                           | :467    | EscalasPage                  | ProtectedRoute                                                                 | Escalas (:146)                                                   |
| 92  | `/comunicacao-interna`               | :468    | ComunicacaoInternaPage       | ProtectedRoute                                                                 | Comunicação (:289)                                               |
| 93  | `/despesas`                          | :469    | DespesasPage                 | ProtectedRoute                                                                 | Despesas (:168)                                                  |
| 94  | `/controle-acesso`                   | :471    | ControleAcessoPage           | **AdminRoute** + MFA                                                           | Controle Acesso [adminOnly] (:156)                               |
| 95  | `/medidas-disciplinares`             | :478    | MedidasDisciplinaresPage     | ProtectedRoute                                                                 | Medidas Disciplinares (:123)                                     |
| 96  | `/movimentacoes`                     | :479    | MovimentacoesPage            | ProtectedRoute                                                                 | Movimentações (:124)                                             |
| 97  | `/sindicatos`                        | :480    | SindicatosPage               | ProtectedRoute                                                                 | Sindicatos (:126)                                                |
| 98  | `/planos-saude`                      | :481    | PlanosSaudePage              | ProtectedRoute                                                                 | Planos de Saúde (:181)                                           |
| 99  | `/convenios`                         | :482    | ConveniosPage                | ProtectedRoute                                                                 | Convênios (:179)                                                 |
| 100 | `/seguros-vida`                      | :483    | SegurosVidaPage              | ProtectedRoute                                                                 | Seguros de Vida (:182)                                           |
| 101 | `/pensoes`                           | :484    | PensoesPage                  | ProtectedRoute                                                                 | Pensões (:183)                                                   |
| 102 | `/vales`                             | :485    | ValesPage                    | ProtectedRoute                                                                 | Vales (:180)                                                     |
| 103 | `/descontos`                         | :486    | DescontosPage                | ProtectedRoute                                                                 | Descontos & Consignados (:167)                                   |
| 104 | `/exames`                            | :487    | ExamesPage                   | ProtectedRoute                                                                 | Exames (:275)                                                    |
| 105 | `/holerites`                         | :488    | HoleritesPage                | ProtectedRoute                                                                 | Holerites (:172)                                                 |
| 106 | `/portal`                            | :489    | PortalPage                   | ProtectedRoute                                                                 | Meu Portal (:322)                                                |
| 107 | `/workflows`                         | :490    | WorkflowsPage                | ProtectedRoute                                                                 | Workflows (:285)                                                 |
| 108 | `/design-system`                     | :491    | DesignSystemPage             | ProtectedRoute                                                                 | — (**órfã**, nenhum link)                                        |
| 109 | `/integracoes`                       | :492    | IntegracoesPage              | ProtectedRoute                                                                 | Integrações (:300)                                               |
| 110 | `/banco-horas`                       | :493    | BancoHorasPage               | ProtectedRoute                                                                 | Banco de Horas (:147)                                            |
| 111 | `/relatorios`                        | :494    | RelatoriosPage               | ProtectedRoute                                                                 | Relatórios (:284)                                                |
| 112 | `/premiacoes`                        | :496    | PremiacoesPage               | ProtectedRoute                                                                 | Premiações 10/10 (:118)                                          |
| 113 | `/configuracoes/contratos-templates` | :498    | ContratoTemplatesPage        | **AdminRoute** + MFA                                                           | Templates de Contrato [adminOnly] (:222)                         |
| 114 | `/contratos-gerados`                 | :506    | ContratosGeradosPage         | **AdminRoute** + MFA                                                           | Contratos Gerados [adminOnly] (:215)                             |
| 115 | `/*`                                 | :513    | NotFoundPage                 | ProtectedRoute (catch-all **dentro** do pai protegido)                         | —                                                                |
| 116 | `/contratacao`                       | :518    | ContratacaoPage              | nenhuma (pública); único lazy fora de `LazyPage`, **sem `RouteErrorBoundary`** | —                                                                |

Nota sobre `rotas.json`: a parte estrutural (`urls`, `menu`, `telas`, `problemas`) bate exatamente com o
gerador reexecutado, mas `node scripts/inventario/gerar-rotas.mjs --check` sai com **exit 1** — a
divergência está só em `telas[].edges/tabelas/arquivos_lidos` (84 das 110 telas), por causa da edge
`fgts-digital` criada após a última regeneração. O gate de CI compara só a parte estrutural
(`scripts/tests/inventario-rotas.test.mjs:178-188`). O JSON **não** tem campo para `PermissionRoute`
(`gerar-rotas.mjs:30`), logo `/auditoria` é registrada como `{"protegida":true,"admin":false}`.

### 2.2 Componentes de UI (`src/components`)

Fonte: `inv-componentes.md` (grafo de imports resolvendo `@/`, relativo, barris e `import()` dinâmico).

| Fatia                                               | Arquivos                               | Como foi medido                                                            |
| --------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- |
| Total `.ts`/`.tsx` em `src/components`              | **1010**                               | `find src/components -type f \( -name '*.ts' -o -name '*.tsx' \) \| wc -l` |
| Testes (`**/__tests__/**`)                          | **376**                                | mesmo `find`                                                               |
| Componentes `.tsx` de produção                      | **537**                                |                                                                            |
| Módulos `.ts` de lógica pura dentro de `components` | **97** (≈13.000 linhas de regra de RH) |                                                                            |
| Alcançáveis por import desde `main.tsx`/`App.tsx`   | **508 de 537**                         | grafo de imports                                                           |
| Componentes grandes (> 600 linhas)                  | **39** (+13 entre 450 e 600)           | `wc -l`                                                                    |

| Subpasta                                                                                 | tsx |  ts | testes | Papel                                                        |
| ---------------------------------------------------------------------------------------- | --: | --: | -----: | ------------------------------------------------------------ |
| `ui`                                                                                     |  67 |   5 |      7 | design system (shadcn/ui sobre Radix + CVA + tailwind-merge) |
| `colaborador-detalhes`                                                                   |  59 |   3 |     10 | ficha do colaborador                                         |
| `avaliacao`                                                                              |  53 |  30 |      0 | desempenho (Nine-Box, feedbacks, PDI, calibração)            |
| `treinamentos`                                                                           |  41 |   6 |     19 | catálogo, turmas, trilhas, certificados                      |
| `layout`                                                                                 |  27 |   1 |      1 | shell (sidebar, header, breadcrumbs)                         |
| `ponto`                                                                                  |  23 |   1 |      0 | registro, espelhos, gráficos                                 |
| `esocial`                                                                                |  21 |   0 |      0 | eventos e viewer                                             |
| `ferias`                                                                                 |  21 |   1 |      0 | programação e gozo                                           |
| `dashboard`                                                                              |  19 |   2 |      0 | dashboard/analytics                                          |
| `folha`                                                                                  |  19 |   2 |      1 | wizard de cálculo, auditoria, relatórios                     |
| `recrutamento`                                                                           |  18 |   8 |     14 | vagas, candidatos, analytics                                 |
| `premiacoes`                                                                             |  16 |   7 |      0 | campanhas, simulador, pagamentos                             |
| `admissoes`                                                                              |  14 |   7 |      0 | admissão digital, kits, kanban                               |
| `desligamentos`                                                                          |  12 |   6 |      0 | rescisão, trilha de auditoria                                |
| `settings`                                                                               |  11 |   0 |      0 | configurações (MFA, IP blocking, benefícios)                 |
| `sst`                                                                                    |  10 |   1 |      0 | incidentes, riscos, PGR                                      |
| `colaboradores` / `medidas-disciplinares`                                                |   8 |   1 |    1/0 | listagem CRUD; advertências                                  |
| `admin` / `organograma`                                                                  |   7 | 0/3 |    1/0 | telemetria/health; organograma                               |
| `afastamentos` / `pcs`                                                                   |   6 |   0 |      0 |                                                              |
| `descontos`, `obrigacoes`, `portal`                                                      |   5 | 0/1 |      0 |                                                              |
| `epis`, `exames`, `forms`, `notifications`, `animate-ui`                                 |   4 | 0/1 |      0 |                                                              |
| `contratos`, `relatorios`                                                                |   3 | 0/2 |      0 |                                                              |
| `admissao`, `beneficios`, `documents`, `workflows`, `kanban`, `seguranca`, `integracoes` | 0–2 | 0–2 |    0–3 | pastas residuais / designer de workflow                      |
| raiz de `src/components`                                                                 |   6 |   1 |      – | guardas de rota + `PageTitle`                                |

Adoção do design system (importadores de produção): `ui/button` 368 · `ui/card` 286 · `ui/badge` 228 ·
`ui/input` 180 · `ui/label` 159 · `ui/dialog` 155 · `ui/select` 131 · `ui/table` 120 · `ui/spinner` 120 ·
`ui/tabs` 50 · `ui/empty-state` 18.

**Os 25 componentes órfãos (≈2.400 linhas)** — nenhum arquivo de produção os importa (nem por barril, nem
por `import()`): `ui/sidebar.tsx` (643 l., o maior) · `avaliacao/NineBoxMatrix.tsx` (171) ·
`admissoes/OnboardingDashboard.tsx` (141) · `layout/Section.tsx` (133) · `ui/form.tsx` (132) ·
`layout/Column.tsx` (122) · `layout/Row.tsx` (110) · `layout/PageContainer.tsx` (107) · `layout/Grid.tsx`
(105) · `layout/Container.tsx` (98) · `layout/NavItem.tsx` (95) · `ui/data-table.tsx` (89) ·
`animate-ui/components/animate/tabs.tsx` (81) · `ponto/PontoLeaderboard.tsx` (75) ·
`layout/SidebarFooter.tsx` (67) · `ui/masked-input.tsx` (55) · `ui/flow-hover-button.tsx` (45) ·
`dashboard/SectionHeader.tsx` (41) · `ui/page-header.tsx` (35) · `notifications/NotificationCenter.tsx`
(34) · `layout/Breadcrumb.tsx` (19) · `layout/Flex.tsx` · `layout/SectionHeader.tsx` · `layout/Stack.tsx` ·
`layout/Footer.tsx`. 13 dos 27 arquivos de `layout/` são órfãos (todo o mini-grid system). Causa
verificável: `layout/index.ts` exporta 5 de 27; `ui/index.ts` exporta 31 de 72.

Importados só pelo barril da própria pasta (barril não consumido): `auth/LoginForm.tsx`,
`ui/stat-card.tsx`, `notifications/NotificationItem.tsx`, `notifications/NotificationList.tsx`.

**Duplicações do design system:** Tabs (4 implementações, 3 em uso) · Toast (`sonner` em 230 arquivos +
`ui/toast`+`ui/toaster`+`hooks/useToast` com 4 consumidores + `ui/use-toast.ts` órfão; os dois sistemas
montados juntos em `ToastProvider.tsx:5`) · Sidebar (2, 1 em uso) · PageHeader (2, 1) · SectionHeader
(2, **0**) · Breadcrumb (2, 1) · NotificationCenter (2, 1) · Dialog em cascata (2, ambas em uso) ·
DataTable (parcial).

**Qualidade mecânica medida:** `on*={() => {}}`/`undefined`/`noop` → **0** ocorrências em 537 arquivos ·
`<form>` sem `onSubmit` → **0** · `<Button>`/`<button>` sem handler e sem `type=submit` → **10**, dos quais
**1 defeito real** (`dashboard/AnalyticsSection.tsx:632`) · TODO/FIXME/WIP em comentário → **0** ·
arrays de seed com dado pessoal → **0** (4 CPFs encontrados são placeholders de input).

**Mock ativo em produção (sem gate de ambiente):** `avaliacao/CicloAtivoPanel.tsx:58`
(`MOCK_VISUAL_TRILHA = true`), consumido por `PerformanceDashboard.tsx:2,55`. Contraste: `nineBoxMock.ts:42-46`
e `pdiProgressoMock.ts:49-50` **têm** gate (`DEV` + `MODE !== 'test'` + flag `VITE_*`).

**Estados de carregamento/erro/vazio:** `Spinner` em 70 arquivos · `Skeleton` 21 · `EmptyState` 5 ·
`SyncErrorState` 4 · `ModuleSkeleton` 0 (seus 17 importadores estão em `src/pages`). **66 componentes
chamam `useQuery(`; 9 nunca mencionam `isLoading/isPending/isError/isFetching`** (ex.: `sst/SSTKPIs.tsx:22`
→ falha de rede/RLS vira KPI "0 incidentes").

**Acesso direto ao banco de dentro de componente:** 65 componentes importam
`@/integrations/supabase/client`; **16 executam `.from(...)` sem nenhuma menção a `empresa_id`**, confiando
só na RLS (lista completa em `inv-componentes.md` §11). As 5 telas de SST compensam no cliente
(`.eq('empresa_id', …)`) tabelas cujas policies **não** citam `empresa_id`.

**Fonte minificada:** 7 primitivos de altíssimo fan-in estão gravados como **uma única linha**:
`ui/table.tsx` (120 importadores), `ui/label.tsx` (159), `ui/switch.tsx`, `ui/avatar.tsx`,
`ui/checkbox.tsx`, `ui/separator.tsx`, `ui/radio-group.tsx`.

### 2.3 Hooks (`src/hooks`)

Fonte: `inv-hooks.md`.

| Métrica                                   | Valor                                     | Comando                                 |
| ----------------------------------------- | ----------------------------------------- | --------------------------------------- |
| Arquivos em `src/hooks`                   | **207**                                   | `find src/hooks -type f \| wc -l`       |
| Hooks de origem (fora de `__tests__`)     | **103**                                   | `find … ! -path '*__tests__*'`          |
| Arquivos de teste                         | **104**                                   |                                         |
| Usam `@tanstack/react-query`              | **63**                                    | `grep -l`                               |
| Importam o client Supabase                | **41**                                    |                                         |
| Arquivos com `useQuery(` / `useMutation(` | **49** / **39**                           |                                         |
| `.channel(` (Realtime)                    | **2** ocorrências, **3 de 3** com cleanup | `grep -rn "\.channel("`                 |
| Hooks órfãos                              | **0**                                     | todos têm ≥1 import fora de `__tests__` |
| Hooks distintos citados pelas telas       | **160**                                   | `rotas.json → resumo.hooks_distintos`   |

Agrupamento por domínio (detalhe hook a hook, com `queryKey`, alvo, invalidações e `onError`, em
`inv-hooks.md` §2): utilitários de UI sem acesso a dados **23** · segurança/sessão **5** · multiempresa
**4** · colaboradores/dossiê **17** · folha e remuneração **7** · férias **10** · ponto **9** ·
admissão/contrato/assinatura **12** · desligamento/afastamento/eSocial **3** · realtime, cache e
plataforma **13**.

Fatos estruturais medidos:

| Fato                                                | Evidência                                                                                                                              |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Não existe `onError` global de mutation             | `src/lib/queryClient.ts:11-13` define só `retry: 0`                                                                                    |
| **44 mutations sem `onError`** e sem handler global | `useColaboradorDetalhes` (19), `useTabelasReferencia` (14), `useNotificacoes` (6), `useJornadaOnboarding` (3), `useColetoresPonto` (2) |
| Atualização otimista                                | **1** hook em toda a camada (`ferias/useProgramacaoFerias.ts:155`), **com** rollback                                                   |
| `useEffect` com deps suspeitas                      | 19 ocorrências de `}, []);` inspecionadas uma a uma → **nada a corrigir**                                                              |
| `catch` que engole erro de verdade                  | **1**: `useDataAccessLog.ts:34-36` (auditoria LGPD de visualização)                                                                    |
| Hooks duplicados                                    | 5 pares (ex.: dois `usePeriodosAquisitivos` com contratos diferentes; mesma `queryKey` com dois `queryFn`)                             |
| Famílias de `queryKey` incompatíveis                | `['cargos:<uuid>']` (hook) × `['cargos', empresaId]` (página) — a invalidação nunca casa                                               |
| Denylist de cache com chaves inexistentes           | 9 das 13 em `useEmpresas.ts:105-123`                                                                                                   |
| Views lidas por hooks                               | 7, todas declaradas `security_invoker` em migration                                                                                    |

### 2.4 Services e clients

Fonte: `inv-services.md`. Escopo: `src/services/**` (198 arquivos = **100 módulos** + 98 testes) e
`src/integrations/**` (11 arquivos = 7 módulos + 4 testes).

**O client.** `src/integrations/supabase/client.ts` (449 l.) é o único `createClient` do projeto.

| Item                       | Evidência                                                                                                                                                                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| URL / chave                | `client.ts:12-13` — `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (anon; **nunca** service_role)                                                                                                                                                                                                                             |
| Fail-fast sem env          | `client.ts:20-25` (`throw`)                                                                                                                                                                                                                                                                                                          |
| Base de funções            | `client.ts:18` — `VITE_SUPABASE_FUNCTIONS_BASE` ou `${URL}/functions/v1`                                                                                                                                                                                                                                                             |
| Sessão                     | `client.ts:48-57` — `persistSession`, `autoRefreshToken`, `detectSessionInUrl`, `flowType: 'pkce'`; storage por `brokeredPreviewStorage()` (`previewAuthStorage.ts:5-101`)                                                                                                                                                           |
| **Dois caminhos de dados** | `supabaseBase` (direto, reexportado por `client.base.ts:9`) e `supabase` = `new Proxy(supabaseBase, dbBridgeProxy)` (`client.ts:446-449`), que intercepta **só** `from` e `rpc` e roteia para a edge `external-db-bridge` (`callBridge`, `:173-273`); `auth`, `storage`, `functions` e `realtime` caem no `Reflect.get` e vão direto |
| Consumo                    | **75** módulos de service importam o client pela ponte; **2** importam `client.base` (`piiAccessLogService.ts:14`, `securityService.ts:5`)                                                                                                                                                                                           |
| Contrato da ponte          | POST `{action, table\|fn, …, trace_id}` com retry `[1s,5s,25s]` e `Idempotency-Key` gerada **fora** do laço, só para writes (`client.ts:81-87,202-214`); `createQueryBuilder` (`:327-430`) reimplementa a API fluente do PostgREST                                                                                                   |

**Totais da camada** (medidos por extração automática sobre os 100 módulos):

| Métrica                                          | Valor                         | Comando                                                               |
| ------------------------------------------------ | ----------------------------- | --------------------------------------------------------------------- |
| Ocorrências de `.from('…')` (sem `storage.from`) | **588**                       | `grep -rn ".from('" src/services --include=*.ts \| grep -v __tests__` |
| Relações distintas acessadas                     | **210** (17 são views `vw_*`) | mesmo grep, `sort -u`                                                 |
| RPCs distintas chamadas                          | **44**                        | `grep -rnoE "\.rpc\(\s*'[^']+'"`                                      |
| Edge Functions referenciadas do frontend         | **46** (das 68 existentes)    | `functions.invoke(` + `handleInvoke(`                                 |
| Buckets de Storage usados                        | **10–11**                     | `grep -rnoE "storage\.from\(..."`                                     |
| Módulos sem nenhuma I/O Supabase                 | 22                            | tabela completa em `inv-services.md` §2                               |

Centralizador de edges: `src/services/edgeFunctionsService.ts` (382 l.) com `handleInvoke` (`:45-99`),
circuit breaker por destino e `EdgeFunctionInvokeError`. **8 métodos seus não têm nenhum consumidor**
(`exportarDados`, `metricas`, `enviarNotificacao`, `gerarHolerite`, `assinaturaDigital`, `criptografia`,
`importacao`, `checkRateLimit`). **30 símbolos exportados de services** não têm consumidor (lista em
`inv-services.md` §6.7), incluindo o módulo inteiro `encryptionService.ts`.

Cruzamentos relevantes já confirmados: **7 tabelas de produção fora do `TABLE_ALLOWLIST` do gateway**
(`colaborador_lotacoes`, `ponto_rep_dispositivos`, `ponto_rep_lotes`, `ponto_rep_funcionarios`,
`ponto_rep_justificativas`, `ponto_espelhos_papel`) → cada `.from()` vira `403 TABLE_NOT_CATALOGED`;
as **44 RPCs** chamadas estão **todas** na `RPC_ALLOWLIST`, e 43 das 44 têm `CREATE FUNCTION` em
migration (a 44ª existe no baseline canônico); **nenhuma** chamada a edge inexistente;
**nenhum segredo de servidor no frontend** (`grep` de `service_role`, `eyJ…`, `sb_secret`, `sk-…` → só
comentários e 0 resultados).

### 2.5 Edge Functions (Deno)

Contagem honesta: `ls supabase/functions/ | wc -l` → **69 diretórios**, dos quais **68 são functions**
(cada uma com `index.ts`: `find supabase/functions -mindepth 2 -maxdepth 2 -name index.ts | wc -l` = 68)
e **1 é `_shared/`**. O briefing da auditoria e `inv-edge-logica.md` falam de "69" contando `_shared`;
`edges.json` diz `total: 67` e **não tem** `ingest-ponto-rep`, que existe em disco com 286 linhas —
o inventário gerado está defasado. Total de código: **27.819 linhas** de `.ts`.

`verify_jwt` é **deny-by-default**: `supabase/config.toml` (64 linhas) declara `verify_jwt = false` para
**7** functions, cada uma com justificativa em comentário; as outras **61** herdam `true` do gateway.

Legenda: `RL` = chama `checkRateLimit`; `AAL2` = `requireAal2`; `Idem` = `beginIdempotency`;
`chamadores` = `src / outras edges / e2e / ci` (de `edges.json`).
`MEMBERSHIP-ONLY` = confirma só que o usuário pertence à empresa, sem checar papel — o anti-padrão que o
próprio repo documenta em `_shared/authz.ts:14-19`.

| #   | Function                       | verify_jwt | Modelo de autorização (evidência em `inv-edge-auth.md` §3)                         | RL      | AAL2    | Idem                    | Chamadores    |
| --- | ------------------------------ | ---------- | ---------------------------------------------------------------------------------- | ------- | ------- | ----------------------- | ------------- |
| 1   | `adiantamento-salarial`        | true       | `requireRh`                                                                        | sim     | —       | —                       | 1/0/0/0       |
| 2   | `admissao-publica`             | **false**  | token de admissão ≥16 chars + não expirado                                         | sim     | —       | —                       | 1/0/0/1       |
| 3   | `alertas-dp`                   | true       | `requireRh`                                                                        | sim     | —       | —                       | 2/0/0/0       |
| 4   | `alertas-preditivos`           | true       | `requireRh`                                                                        | sim     | —       | —                       | 2/0/0/0       |
| 5   | `assinaturaDigital`            | true       | `is_admin` + dono do documento                                                     | sim     | —       | —                       | 3/0/0/0       |
| 6   | `assistente-ia`                | true       | **só autenticado** (sem tenant/papel)                                              | sim     | —       | —                       | 1/0/0/0       |
| 7   | `auditoria`                    | true       | `requireRh`                                                                        | sim     | —       | —                       | 13/9/3/5      |
| 8   | `auth-gov-br`                  | **false**  | JWT opcional; origin + CSRF + rate limit; `state` uuid TTL 10 min                  | sim     | —       | —                       | 2/0/0/1       |
| 9   | `auth-login`                   | **false**  | pré-auth: rate limit IP + e-mail + lockout fail-closed                             | sim     | —       | —                       | 2/0/1/1       |
| 10  | `backup`                       | true       | `user_roles = admin` lido direto com service_role                                  | sim     | **sim** | —                       | 2/0/1/0       |
| 11  | `backup-automatico`            | true       | `is_admin` + pertence à empresa                                                    | sim     | —       | —                       | 1/0/0/0       |
| 12  | `cache`                        | true       | **MEMBERSHIP-ONLY** em `query_cached` (queries com service_role)                   | sim     | —       | —                       | 4/0/0/5       |
| 13  | `calcular-13-salario`          | true       | `requireRh`                                                                        | sim     | —       | caseira                 | 3/0/0/0       |
| 14  | `calcular-ferias`              | true       | `requireRh`                                                                        | sim     | —       | —                       | 1/0/0/0       |
| 15  | `calcular-folha`               | true       | `requireRh`                                                                        | sim     | —       | **sim**                 | 4/1/0/1       |
| 16  | `calcular-provisoes`           | true       | `requireRh`                                                                        | sim     | —       | —                       | 2/0/0/0       |
| 17  | `calcular-rescisao`            | true       | `requireRh`                                                                        | sim     | —       | —                       | 1/0/0/0       |
| 18  | `cnab-remessa`                 | true       | `requireRh`                                                                        | sim     | **sim** | **sim**                 | **0/0/0/0**   |
| 19  | `consultarCEP`                 | true       | só autenticado (consulta externa)                                                  | sim     | —       | —                       | 1/0/0/0       |
| 20  | `consultarCNPJ`                | true       | só autenticado (consulta externa)                                                  | sim     | —       | —                       | 1/0/0/0       |
| 21  | `criptografia`                 | true       | autenticado + AAL2; AAD liga ciphertext ao `userId`                                | sim     | **sim** | —                       | 1/0/0/1       |
| 22  | `dctfweb`                      | true       | `requireRh`                                                                        | sim     | —       | —                       | 1/0/0/0       |
| 23  | `distribuir-holerites`         | true       | `requireRh`                                                                        | sim     | —       | **sim**                 | 1/0/0/0       |
| 24  | `emprestimo-consignado`        | true       | `requireRh`                                                                        | sim     | —       | —                       | **0/0/0/0**   |
| 25  | `enviar-email-admissao`        | true       | `requireRh`                                                                        | sim     | —       | **sim**                 | 3/0/0/0       |
| 26  | `enviar-esocial`               | true       | `requireRh`                                                                        | sim     | **sim** | **sim**                 | 2/0/0/0       |
| 27  | `enviar-relatorio`             | true       | `REPORT_SCHEDULER_SECRET` **ou** `requireRh`                                       | sim     | —       | **sim**                 | 2/1/0/0       |
| 28  | `exportacao`                   | true       | `requireRh` + `is_admin` + AAL2                                                    | sim     | **sim** | —                       | 1/0/0/0       |
| 29  | `external-db-bridge`           | true       | **MEMBERSHIP-ONLY** (`assertTenantScope`) + RLS do JWT no banco externo            | sim     | —       | **sim**                 | 3/0/3/2       |
| 30  | `fechar-folha`                 | true       | `requireRh` + AAL2                                                                 | sim     | **sim** | **sim**                 | 3/0/0/1       |
| 31  | `fgts-digital`                 | true       | `requireRh`                                                                        | sim     | —       | **sim**                 | 1/0/0/0       |
| 32  | `folha-metrics`                | true       | `get_user_roles` direto                                                            | sim     | —       | **sim**                 | 1/0/0/0       |
| 33  | `gerar-aej`                    | true       | `requireRh` (`pode_gerir_rh_para`)                                                 | sim     | —       | **sim**                 | 1/0/0/0       |
| 34  | `gerar-afd`                    | true       | `requireRh` (`pode_gerir_rh_para`)                                                 | sim     | —       | **sim**                 | 1/0/0/0       |
| 35  | `gerar-contrato-pdf`           | true       | `requireRh`                                                                        | sim     | —       | —                       | 1/0/0/0       |
| 36  | `gerar-guias`                  | true       | `requireRh`                                                                        | sim     | —       | —                       | 2/0/0/0       |
| 37  | `gerar-holerite`               | true       | `requireSelfOrRh`                                                                  | sim     | —       | —                       | 1/0/0/0       |
| 38  | `gerar-ltcat-os`               | true       | **MEMBERSHIP-ONLY** (`user_empresas`)                                              | sim     | —       | —                       | 2/0/0/0       |
| 39  | `gerar-medida-disciplinar-pdf` | true       | `requireRh`                                                                        | sim     | —       | —                       | 2/0/0/0       |
| 40  | `gerar-pgr`                    | true       | **MEMBERSHIP-ONLY** (`user_empresas`)                                              | sim     | —       | —                       | 1/0/0/0       |
| 41  | `healthcheck`                  | **false**  | nenhuma (público, só status agregado)                                              | sim     | —       | —                       | 3/0/0/10      |
| 42  | `importacao`                   | true       | `requireRh`                                                                        | sim     | —       | —                       | 1/0/1/0       |
| 43  | `ingest-ponto-rep`             | **false**  | token de dispositivo SHA-256 + 2 rate limits; `empresa_id` derivado do dispositivo | sim     | —       | **sim**                 | coletor (M2M) |
| 44  | `integracao`                   | true       | **MEMBERSHIP-ONLY** (`user_belongs_to_empresa`)                                    | sim     | —       | —                       | 1/0/0/0       |
| 45  | `limpeza`                      | true       | `user_roles = admin` direto                                                        | sim     | —       | —                       | 3/0/1/1       |
| 46  | `metricas`                     | true       | **MEMBERSHIP-ONLY**                                                                | sim     | —       | —                       | 3/0/1/1       |
| 47  | `metrics`                      | **false**  | nenhuma (público, Prometheus)                                                      | sim     | —       | —                       | **0/0/0/1**   |
| 48  | `notificacao`                  | true       | **MEMBERSHIP-ONLY**                                                                | sim     | —       | —                       | 1/1/0/0       |
| 49  | `OCR`                          | true       | **só autenticado** (sem tenant/papel)                                              | sim     | —       | —                       | 1/0/0/0       |
| 50  | `pagar-desligamento`           | true       | `requireRh` + revalidação dentro da RPC                                            | sim     | —       | —                       | 2/0/0/0       |
| 51  | `parse-afdt`                   | true       | **MEMBERSHIP-ONLY** (`user_empresas`)                                              | sim     | —       | **sim**                 | 1/0/0/0       |
| 52  | `pix-lote`                     | true       | `requireRh` + AAL2 + dupla aprovação                                               | sim     | **sim** | **sim** (só em `criar`) | **0/0/0/0**   |
| 53  | `process-document-ocr`         | true       | **só autenticado**                                                                 | sim     | —       | —                       | 2/0/0/0       |
| 54  | `processar-agendamentos`       | true       | `CRON_SECRET` em tempo constante **ou** `is_admin` + CSRF                          | sim     | —       | **sim**                 | 1/0/0/0       |
| 55  | `processar-ponto`              | true       | `requireSelfOrRh` / `podeGerirPessoas`                                             | sim     | —       | **sim**                 | 1/1/0/1       |
| 56  | `processar-ponto-offline`      | true       | **MEMBERSHIP-ONLY** + `has_role admin`                                             | sim     | —       | —                       | 1/0/0/0       |
| 57  | `rateLimit`                    | true       | só autenticado (chave própria + self-throttle)                                     | sim     | —       | —                       | 1/0/0/0       |
| 58  | `reabrir-folha`                | true       | `requireRh` + AAL2                                                                 | sim     | **sim** | **sim**                 | 2/1/0/1       |
| 59  | `relatorio`                    | true       | **MEMBERSHIP-ONLY** + queries com service_role                                     | sim     | —       | —                       | 1/0/2/2       |
| 60  | `sincronizar-bitrix`           | true       | `is_admin` + pertence à empresa                                                    | sim     | —       | —                       | 3/0/0/0       |
| 61  | `tabelas-dominio`              | true       | nenhuma própria (código se declara público; gateway exige JWT)                     | sim     | —       | —                       | **0/0/0/0**   |
| 62  | `training-image-dispatch`      | true       | service_role key **ou** `X-Cron-Secret` em tempo constante                         | sim     | —       | **sim**                 | 0/1/0/0       |
| 63  | `training-image-generate`      | true       | JWT + `user_empresas` + papel autorizado                                           | sim     | —       | **sim**                 | 1/1/0/0       |
| 64  | `upload-certificado`           | true       | `requireRh` + AAL2                                                                 | **NÃO** | **sim** | —                       | 2/0/0/0       |
| 65  | `validar-biometria`            | true       | **MEMBERSHIP-ONLY**                                                                | sim     | —       | —                       | 2/0/0/0       |
| 66  | `warmup`                       | true       | só autenticado (no-op)                                                             | sim     | —       | —                       | **0/0/0/0**   |
| 67  | `webhook`                      | **false**  | HMAC SHA-256 + timestamp obrigatório (fail-closed)                                 | sim     | —       | **sim**                 | 1/8/0/2       |
| 68  | `whatsapp-send`                | true       | `requireRh`                                                                        | sim     | —       | —                       | 2/0/0/0       |

**Agregados medidos** (`inv-edge-auth.md` §2-§5, por script sobre os 68 `index.ts`):

| Controle                                                                                 | Adoção                                                                                                                                                       |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `checkRateLimit`                                                                         | **67 de 68** (só `upload-certificado` não tem)                                                                                                               |
| `enforceOrigin`                                                                          | **18 de 68**; `handlePreflight` em 22 — as outras 50 tratam `OPTIONS` à mão ou só com `verifyCsrf`                                                           |
| `createErrorResponse`                                                                    | 38 usam; **30 nunca importam** → **3 formatos de corpo de erro** convivendo                                                                                  |
| CORS estático (`corsHeaders` avaliado no load do módulo, ignora `EXTRA_ALLOWED_ORIGINS`) | **52 de 68**; só 16 usam `getCorsHeaders(req)`                                                                                                               |
| `requireAal2`                                                                            | **9** (folha fechada, PIX, CNAB, backup, exportação de PII, certificado, eSocial, criptografia)                                                              |
| `beginIdempotency`                                                                       | **19 de 68** — ausente em escritas financeiras de `pagar-desligamento`, `adiantamento-salarial`, `emprestimo-consignado`, `calcular-rescisao`, `gerar-guias` |
| Lê `SUPABASE_SERVICE_ROLE_KEY`                                                           | 67 de 68 (só `webhook` não)                                                                                                                                  |
| `withMonitoring`                                                                         | **1** (`webhook`)                                                                                                                                            |

**Módulos compartilhados** (`supabase/functions/_shared/`, 8 auditados sob a lente de auth):
`contract.ts` (allowlist de Origin, `parseJsonBody` com cap de 256 KB, `validateRequest` Zod) ·
`authz.ts` (`requireRh`, `requireSelfOrRh`, `podeGerirRh`, `podeGerirPessoas`, `pertenceAEmpresa`,
`isAdmin`; **fail-closed** em qualquer erro de RPC) · `csrf.ts` · `aal2.ts` · `clientIp.ts` (XFF
**rightmost**) · `rateLimit.ts` (RPC atômica `edge_rate_limit_check` + fallback em memória a 50% do
limite) · `idempotency.ts` · `monitor.ts`. Outros 13 módulos `_shared` existem e não foram auditados
(ver §6).

**Edge Functions sem chamador no repositório.** `edges.json → sem_chamador_no_repo` lista **6**:
`cnab-remessa`, `emprestimo-consignado`, `metrics`, `pix-lote`, `tabelas-dominio`, `warmup` (confirmado
por busca independente em `src/`, `e2e/`, `supabase/migrations/`, `.github/`, `scripts/`).
Por critério mais largo — **nenhuma citação em `src/`** — são **9**: as 6 acima mais `ingest-ponto-rep`
(por desenho, chamada pelo coletor), `training-image-dispatch` e `training-image-generate` (por cron).
Ressalva: `pix-lote` (326 l., dupla aprovação, AAL2) e `cnab-remessa` (remessa bancária, AAL2) são
superfície de pagamento mantida e protegida que **ninguém aciona pela UI** — o caminho real do PIX
insere direto em `pix_lotes` pelo navegador (`src/services/cnabService.ts:810`).

**Nenhuma invocação de function inexistente**: os 6 nomes invocados sem pasta correspondente
(`get-call-recording`, `minha-fn`, `orphan-fn`, `other`, `send-email`, `tick`) são fixtures de teste e
amostras de script.

### 2.6 RPCs e funções do banco

| Métrica                                                                        | Valor                                                                                                        | Fonte                                                |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Funções em `public` (produção)                                                 | **408**                                                                                                      | `banco.json → resumo.funcoes_public`                 |
| Das quais `SECURITY DEFINER`                                                   | **295**                                                                                                      | `banco.json → resumo.funcoes_security_definer`       |
| Ocorrências de `CREATE [OR REPLACE] FUNCTION` nas migrations                   | **705**                                                                                                      | parse de 849 arquivos                                |
| Nomes de função distintos declarados                                           | **465**                                                                                                      | idem                                                 |
| Última definição com `SECURITY DEFINER`                                        | **313** (236 RPC + 77 funções de trigger)                                                                    | idem                                                 |
| Diferença declarado × medido (SECDEF)                                          | 313 × 295 = **18**                                                                                           | hipótese: `DROP` posterior ou migration não aplicada |
| SECDEF **sem** `SET search_path`                                               | **20** (lista nominal em `inv-banco-objetos.md` §2.2)                                                        | parse                                                |
| SECDEF com `search_path` sem `extensions` chamando `digest`/`gen_random_bytes` | **11**, das quais **2** fora de toda lista de remediação (`fn_colab_cpf_hash`, `medida_consultar_por_token`) | parse                                                |
| SECDEF (RPC) **sem sinal de authz interna**                                    | **68 de 236**, das quais **12** com último `GRANT` para `anon`/`authenticated`/`PUBLIC`                      | heurística + leitura dirigida                        |
| RPCs chamadas pelo frontend                                                    | **44**, todas na `RPC_ALLOWLIST`                                                                             | `inv-services.md` §4                                 |
| Tamanho da `RPC_ALLOWLIST` do gateway                                          | **120–135 nomes** (`validation.ts:120-258`)                                                                  | leitura                                              |
| RPCs públicas (sem sessão) permitidas pelo gateway                             | **10** (`external-db-bridge/access.ts:4-22`), todas de token de portal público                               | leitura                                              |
| Funções com `GRANT EXECUTE … TO anon` sem `REVOKE` posterior                   | **31**                                                                                                       | varredura de migrations                              |

Distribuição do `search_path` declarado nas 313 SECDEF: `public` ≈184 · `pg_catalog, public, pg_temp` 44 ·
`public, pg_temp` 22 · `public, extensions` 21 · `public, pg_catalog` 11 · `pg_catalog, public, extensions(, pg_temp)` 5 ·
**sem `SET`** 20. Não há padrão único.

Nenhuma alíquota fiscal é calculada no Postgres: `grep -rniE "calcular_inss|calcular_irrf|fn_inss" supabase/migrations/*.sql`
só devolve seeds de `parametros_fiscais` (dados, não função) — `inv-regras-negocio.md` §0.

### 2.7 Tabelas, RLS e isolamento por `empresa_id`

Todos os números abaixo são **medição real** de 2026-11-21 (`banco.json`); o detalhe por tabela
(`rls`, `policies`, `policy_cita_empresa_id`, `tem_empresa_id`, `triggers`, `bytes`, `uso_no_codigo`)
está no próprio JSON, tabela a tabela, e não é reproduzido aqui.

| Métrica                                                                        | Valor                                                                                                        |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Tabelas em `public`                                                            | **391**                                                                                                      |
| Tabelas **sem** RLS                                                            | **0**                                                                                                        |
| Tabelas com RLS ligada e **zero policy**                                       | **16**                                                                                                       |
| Policies                                                                       | **629**                                                                                                      |
| Tabelas com coluna `empresa_id`                                                | **198**                                                                                                      |
| Tabelas cuja policy cita `empresa_id`                                          | **246**                                                                                                      |
| Tabelas com `empresa_id` cuja policy **não** cita `empresa_id`                 | **24** (o alerta do JSON lista 19)                                                                           |
| Tabelas com `soft_delete`                                                      | 2                                                                                                            |
| Tabelas usadas em `src/` / em edges                                            | 245 / 96                                                                                                     |
| Tabelas sem nenhum uso no código                                               | **120**                                                                                                      |
| Tabelas órfãs pelo critério do gerador (0 linhas + não citada + sem `.from()`) | **0**                                                                                                        |
| Triggers somados por tabela                                                    | 435                                                                                                          |
| Tamanho total (tabelas) / banco                                                | 30,6 MB / 69,8 MB                                                                                            |
| Postgres / `max_connections` / `max_worker_processes`                          | 17.6 / **60** / 6                                                                                            |
| Extensões                                                                      | `pg_cron`, `pg_stat_statements`, `pgaudit`, `pgcrypto`, `pgsodium`, `plpgsql`, `supabase_vault`, `uuid-ossp` |
| Tabelas do `types.ts` presentes no banco                                       | 364 de 365                                                                                                   |

**As 16 tabelas com RLS e zero policy** (alerta `rls_sem_policy`): `cnab_sequencias`,
`colaboradores_pin`, `dp_audit_log_2026_07` … `dp_audit_log_2027_01` + `dp_audit_log_default` (8 partições),
`medidas_ciencia_tokens`, `ninebox_permissoes_homologacao`, `pii_access_alerts`,
`report_dispatch_attempts`, `training_image_requests`, `training_image_settings`.
Veredito por leitura do SQL (`inv-banco-rls.md` §1): **14 das 16 são lockdown intencional e corretamente
fechado por `REVOKE ALL … FROM PUBLIC, anon, authenticated`**, com acesso só por função SECURITY DEFINER
auditada — é o padrão correto da casa. As duas exceções são `colaboradores_pin` (sem `REVOKE` de tabela,
e a RPC `verificar_pin_quiosque` não checa tenant nem papel) e a família `dp_audit_log_*` (fechada hoje,
mas a partição criada pelo cron `dp-partition-monthly` nasce **sem** `ENABLE ROW LEVEL SECURITY` e sem `REVOKE`).

**As 19 tabelas do alerta `empresa_id_fora_das_policies`**: `audit_log_unified`,
`audit_log_unified_archive`, `esocial_transmissao_logs`, `fgts_digital_logs`, `fila_processamento`,
`guias_fgts_digital`, `idempotency_keys`, `logs_sistema`, `ponto_espelhos_assinados`,
`premiacoes_cenarios_simulacao`, `query_telemetry`, `recrutamento_agendamentos`, `sst_incidentes`,
`sst_programas`, `sst_riscos_ambientais`, `treinamento_certificados`, `user_empresas`,
`whatsapp_mensagens_logs`, `whatsapp_templates`.
Classificação por leitura de cada policy (`inv-banco-rls.md` §3): 9 vazamentos cross-tenant confirmados ·
3 falsos positivos fechados por `GRANT`/`service_role` (`query_telemetry`, `idempotency_keys`) ou por
desenho (`user_empresas`) · 2 policies mortas por comparação de identidade errada · 1 furo de escrita
(`logs_sistema`) · 2 por papel global `admin` em log de auditoria · 1 já corrigido no repo em 22/11
(`guias_fgts_digital`) · 1 aceitável por dono-da-linha.

**Modelos de tenant coexistindo** (classificação dos predicados das policies declaradas vivas):
**416** usam `user_empresas` (`get_user_empresas` / `pertence_a_empresa` / `user_belongs_to_empresa` /
`rls_tenant_or_admin`) · **76** usam o claim de JWT (`get_auth_empresa_id()`, uma empresa por token) ·
**144** policies em **93 tabelas** usam **só papel global** (`has_role`/`is_admin`/`user_roles`), sem
tenant · **39 tabelas** têm policies dos dois modelos ao mesmo tempo (policies permissivas combinam por
**OU** → vale a mais larga).

**Declarado × medido** (`inv-banco-rls.md` §4.6): 910 policies declaradas vivas em tabelas existentes ×
602 medidas nessas mesmas tabelas; **152 de 354 tabelas** têm contagem declarada ≠ medida; **21 tabelas**
têm policy em produção e **nenhum** `CREATE POLICY` no repo. O repositório **não é declaração confiável
da RLS de produção**. Ressalva: o lote aplicado é uma lista fixa dentro de
`canonical-migrations.yml:178-182`, não a pasta inteira — a pasta é arquivo histórico + lote pendente.

**213 policies declaradas vivas não têm cláusula `TO`** (127 em tabelas que existem no canônico), logo
nascem `TO public`, incluindo `anon`. Mitigação atual: **nenhum `GRANT` de tabela ou view para `anon` em
todo o repo** (varredura: 0 ocorrências) — a defesa é o privilégio, não a policy.

### 2.8 Views e materialized views

| Objeto             | Declarado nas migrations | Medido no canônico                          |
| ------------------ | ------------------------ | ------------------------------------------- |
| Views              | **55**                   | **53** (`banco.json → resumo.views_public`) |
| Materialized views | **16**                   | não segregado no JSON                       |

- **7 views sem `security_invoker`** em nenhuma declaração nem `ALTER VIEW` → rodam com direitos do owner
  e ignoram RLS: `v_login_anomalies`, `v_login_anomalies_ip`, `v_login_anomalies_email` (as três
  **mitigadas** por `REVOKE SELECT` + `GRANT` só a `service_role` no mesmo arquivo),
  `v_documentos_unificado`, `v_passivo_summary`, `v_dashboard_refresh_status` (estas três **sem nenhum**
  `GRANT`/`REVOKE` em migration alguma).
- O hardening existe mas percorre um array fixo (`20260911180000_p0_views_security_invoker.sql:7-30+`);
  view fora do array ou criada depois escapa. `ALTER DEFAULT PRIVILEGES` **não é retroativa**.
- **13 materialized views sem `REVOKE` de `anon`/`PUBLIC`** localizável: `mv_telemetry_dashboard`,
  `mv_headcount_daily`, `mv_turnover_rate`, `mv_ferias_balance`, `mv_afastamento_summary`,
  `mv_saldo_ferias`, `mv_provisao_13`, `mv_fgts_passivo`, `mv_passivo_trabalhista`,
  `mv_kpi_turnover_absenteismo`, `mv_dashboard_headcount`, `mv_esocial_status`, `mv_absenteismo_mensal`.
  Matview **não respeita RLS em nenhuma hipótese** (não aceita `security_invoker`); o controle só pode ser
  por `GRANT`. Contraste: `mv_folha_summary` **é** protegida.
- Views consumidas pelo código: 17 `vw_*` nos services (das quais `viewsService.ts` expõe 16 métodos e
  **só 2 têm consumidor**) + 7 views lidas por hooks, todas com `security_invoker` declarado.

### 2.9 Triggers

| Métrica                                                           | Valor                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Triggers medidos em `public`                                      | **435** (`banco.json → resumo.triggers_public`)                                |
| `CREATE TRIGGER` localizáveis nas migrations                      | **335**                                                                        |
| **Triggers em produção sem `CREATE TRIGGER` localizável**         | **100**                                                                        |
| Grupos de trigger duplicado (mesma função, mesma tabela, 2 nomes) | **21**, a maioria legítima (par `no_update`/`no_delete` de tabela append-only) |

Duplicações reais: `colaboradores` × `process_audit_log` (`tr_audit_colaboradores` **e**
`trg_audit_colaboradores`; nenhum `DROP TRIGGER trg_audit_colaboradores` existe em migration alguma) →
cada alteração de colaborador tenderia a gravar **duas** linhas em `audit_log`;
`folhas_pagamento` × `impedir_alteracao_folha_fechada` (dois triggers) ·
`folhas_pagamento`/`admissoes`/`admissao_tokens`/`documento_templates`/`emprestimos_consignados`/
`recibos_ferias`/`configuracoes_intervalo`/`configuracoes_esocial`/`provisoes_mensais` ×
`update_updated_at_column` (2 cada).
Os 100 triggers não localizáveis são a maior divergência declarado × real do banco (causas possíveis:
`DO`/`EXECUTE format()` dinâmico, criação fora do fluxo canônico, ou `supabase/baseline`/`rebaseline`).

### 2.10 Índices, FKs e constraints

| Métrica                                                                     | Valor                                         |
| --------------------------------------------------------------------------- | --------------------------------------------- |
| Declarações de FK nas migrations                                            | **860**                                       |
| Chaves de índice distintas (tabela + colunas)                               | **865**                                       |
| Pares `(tabela, 1ª coluna da FK)` **sem** índice correspondente             | **197** (163 em tabelas que existem no banco) |
| Grupos `tabela+colunas` com **mais de um nome** de índice (duplicados)      | **36**                                        |
| Colunas `status`/`situacao` em `text`/`varchar` **sem** CHECK de domínio    | **72** (de 74 candidatos)                     |
| Tabelas com `empresa_id` **nullable** e sem `SET NOT NULL` em migration     | **94**                                        |
| Colunas `uuid` terminadas em `_id` (fora `empresa_id`) **sem** `REFERENCES` | **70**                                        |

FK sem índice em tabelas grandes: `audit_log.usuario_id` (1,2 MB), `auditoria_logs.usuario_id` (680 KB),
`colaboradores.sindicato_id` / `.gestor_id` (auto-FK) / `.jornada_id` (408 KB, as três com **zero**
`CREATE INDEX` em qualquer migration), `asos.created_by`/`.updated_by`, `ferias.aprovado_por`/`.aprovador_id`,
`desligamentos.colaborador_id`, `folha_itens.rubrica_id`, `workflows_execucoes.empresa_id`/`.folha_id`,
`contas_bancarias.colaborador_id`/`.empresa_id`.
Índices duplicados mais graves: `colaboradores(empresa_id)` com **5** nomes concorrentes ·
`registros_ponto(colaborador_id, data)` com 4 · `dependentes(colaborador_id)` com 5 ·
`holerites(folha_id, colaborador_id)` com 3 · `login_attempts(email, created_at)` com 3 (tabela de 1,9 MB).
Tabelas de pagamento (`pix_lotes`, `pix_itens`, `cnab_remessas`, `cnab_itens`, `guias_fgts`, `guias_inss`)
ficaram fora de **todas** as ondas de CHECK de status; as 4 ondas de 2026-10-11 cobriram só invariantes
numéricas e de data (18 constraints, zero com `status` no nome).

### 2.11 Buckets de Storage

| Bucket                                                                                                                                                               | Declarado em migration | Usado no código                                             | Policies em `storage.objects` (contagem por `bucket_id`) |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------- | -------------------------------------------------------- |
| `afastamentos`                                                                                                                                                       | sim                    | `afastamentoService.ts`                                     | 15                                                       |
| `documentos-colaboradores`                                                                                                                                           | sim                    | `relogio/espelhosPapelService.ts:16`                        | 14                                                       |
| `avatars`                                                                                                                                                            | sim                    | 2 refs                                                      | 14                                                       |
| `ponto-biometria`                                                                                                                                                    | sim                    | 1 ref                                                       | 9                                                        |
| `documentos-admissao`                                                                                                                                                | sim                    | 3 refs                                                      | 9                                                        |
| `comprovantes-despesas`                                                                                                                                              | sim                    | `despesaService.ts`                                         | 9                                                        |
| `medidas-disciplinares`                                                                                                                                              | sim                    | `medidasDisciplinaresService.ts`                            | 4                                                        |
| `medidas-contestacoes`                                                                                                                                               | sim                    | `medidasDisciplinaresService.ts:174,220`                    | 3                                                        |
| `ferias-avisos`                                                                                                                                                      | sim                    | 2 refs                                                      | 3                                                        |
| `sst-programas`                                                                                                                                                      | sim                    | 1 ref (`gerar-pgr`)                                         | 2                                                        |
| `contratos-trabalho`                                                                                                                                                 | sim                    | `contratoTemplateService.ts`                                | 2                                                        |
| `documentos`                                                                                                                                                         | sim                    | **edges** `admissao-publica` (escreve) e `OCR` (assina URL) | —                                                        |
| `assinaturas`, `backups`, `contabilidade-anexos`, `contratacao`, `ferias-coletivas-comunicados`, `recrutamento-curriculos`, `relatorios-privados`, `training-images` | sim                    | sem uso em `src/` nesta varredura                           | —                                                        |

20 nomes de bucket aparecem em `bucket_id = '…'` nas migrations. **Nenhum bucket é usado sem declaração.**
Helper único de upload: `documentUploadService.ts:23-37`, com path
`${empresaId}/${colaboradorId}/${categoria}/${uuid}.${ext}` — o isolamento multiempresa do Storage depende
**inteiramente** das policies de `storage.objects` sobre esse prefixo, porque Storage **não** passa pela
ponte (`client.ts:438-444` intercepta só `from` e `rpc`).

### 2.12 Jobs de cron declarados (`pg_cron`)

`pg_cron` está instalado, mas o papel `ci_auditor` **não vê** os jobs: `banco.json → cron_jobs`
= `{"jobs": [], "visivel": false}` com alerta `cron_invisivel_para_o_papel`, e
`cron_execucoes.historico = {bytes: 7290880, linhas: 0}` — 7,2 MB de histórico lidos como zero linha.
**Todo estado de produção desta seção é hipótese**; a declaração na migration é a única fonte.

Declarado: **60** chamadas `cron.schedule` → **47** nomes de job distintos; **37** `cron.unschedule`
(22 nominais); **33 jobs sem `unschedule` posterior**. Lista nominal completa em `inv-banco-objetos.md` §5.1.

Rotinas com **mais de um job agendado para a mesma função**:

| Função / rotina                    | Jobs declarados ativos                            |
| ---------------------------------- | ------------------------------------------------- |
| `purge_expired_idempotency_keys()` | **3** (`15 3 * * *`, `0 3 * * *`, `*/15 * * * *`) |
| `process_lgpd_cleanup_queue()`     | **3** (`15 4 * * *`, `0 2 * * *`, `45 4 * * *`)   |
| refresh de MV de dashboard         | **4**, todos em `0 5 * * *`                       |
| `purge_old_lock_conflicts()`       | 2, **ambos em `15 3 * * *`**                      |
| `purge_expired_security_data()`    | 2 (`0 4 * * *` e `0 * * * *`)                     |
| `cleanup_security_logs()`          | 2 (`30 3 * * *` e `0 */6 * * *`)                  |
| refresh de telemetria              | 2 (`*/5` e `*/30`)                                |

Com `max_worker_processes = 6`, os 4 `REFRESH MATERIALIZED VIEW` do mesmo minuto competem pelo mesmo pool.
Jobs de negócio relevantes: `ferias-atualizar-status-diario`, `ferias_reconciliacao_sla_alert_daily`,
`contrato_lembretes_diario`, `pii-access-anomaly-daily`, `sec-audit-policies-daily`,
`sec-verify-seals-weekly`, `dp-partition-monthly` (cria a partição de `dp_audit_log` — ver §2.7).

### 2.13 Webhooks de entrada e de saída

| Direção     | Nome                                                                      | Caminho                                                                                                                                                                 | Autenticação                                                                                                                                                                                                                   | Estado real                                                                                                                                                                                                                                                                                        |
| ----------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Entrada** | `webhook`                                                                 | `supabase/functions/webhook/index.ts:58` (`verify_jwt = false`)                                                                                                         | HMAC-SHA256 sobre `<ts>.<body>` + timestamp obrigatório, janela 5 min, fail-closed 503 sem `WEBHOOK_SECRET`, rate limit 60/min, Zod, idempotência por `event_id` com índice UNIQUE                                             | **borda bem feita, processamento vazio**: `processWebhookV1`/`V2` (`:185-194`) só fazem `console.log` e devolvem `{status:'processed_v1'}`; a function marca `webhook_logs.status='processed'` e responde `success:true` sem efeito de negócio. É a única function invocada por **8 outras edges** |
| **Entrada** | `ingest-ponto-rep`                                                        | `supabase/functions/ingest-ponto-rep/index.ts:45` (`verify_jwt = false`)                                                                                                | `x-coletor-token` comparado por SHA-256 com `ponto_rep_dispositivos.token_hash` + `ativo`/`revogado_em`; rate limit por IP **antes** de tocar no token e por dispositivo; `empresa_id` derivado do dispositivo, nunca do corpo | **funcional e é o melhor padrão M2M do repo**                                                                                                                                                                                                                                                      |
| **Entrada** | `admissao-publica`, `auth-gov-br`, `healthcheck`, `metrics`, `auth-login` | ver §2.5                                                                                                                                                                | token de admissão / state OIDC / nenhuma / nenhuma / pré-auth                                                                                                                                                                  | —                                                                                                                                                                                                                                                                                                  |
| **Saída**   | tabelas `webhooks`, `webhooks_config`, `webhooks_logs`, `webhook_logs`    | `src/services/integracaoService.ts:80-101`, `src/services/webhookService.ts`, `src/hooks/useWebhooksAvancados.ts`, `src/services/colaboradorDetalhesService.ts:547-572` | coluna `secret` no banco, **nunca lida por código**                                                                                                                                                                            | **não existe nenhum disparador**: é CRUD de tela. A própria UI admite: `integracoes/ConfigPanels.tsx:547` tem botão `disabled` com `title="Disparo de webhooks ainda não implementado"`. As tabelas de log não têm escritor                                                                        |
| **Saída**   | Slack                                                                     | `supabase/functions/folha-metrics/index.ts:94-105`                                                                                                                      | `SLACK_WEBHOOK_URL`                                                                                                                                                                                                            | **funcional** (alerta de folha)                                                                                                                                                                                                                                                                    |
| **Saída**   | Bitrix24                                                                  | `supabase/functions/sincronizar-bitrix/index.ts:117,149,181`                                                                                                            | URL-segredo em `bitrix24_config.webhook_url` (banco)                                                                                                                                                                           | **funcional**, com SSRF guard (tag `webhook`)                                                                                                                                                                                                                                                      |
| **Saída**   | GitHub (`workflow_run`, `deployment_status`)                              | `.github/workflows/notifica-falha-main.yml:11-25`, `post-deploy-smoke.yml:4`                                                                                            | GitHub                                                                                                                                                                                                                         | funcional; `notifica-falha-main` monitora **10** workflows por nome — 10 outros ficam sem sinal, incluindo `gitleaks.yml`                                                                                                                                                                          |

### 2.14 Integrações externas

Levantamento exaustivo de saída HTTP (`grep -rn "safeFetch\|await fetch(\|fetch(\`\|fetch(http" --include=*.ts supabase/functions/`):
**14 Edge Functions** falam com a internet diretamente, **3** falam via `_shared/outboundDelivery.ts`, e há
**1 chamada direta do navegador** (`src/utils/passwordPolicy.ts:51`→`api.pwnedpasswords.com`, sem timeout).
Mapa completo das **32** integrações em `inv-integracoes.md` §2; resumo por estado:

| Estado                                                                       | Integrações                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rede real, funcionando** (13)                                              | gov.br OIDC · Bitrix24 · WhatsApp (Evolution API) · Resend (admissão, relatório agendado, alertas DP, holerites) · OCR DeepSeek (`OCR`, `process-document-ocr`) · biometria facial (DeepSeek) · assistente IA (DeepSeek) · alertas preditivos (AI gateway/OpenAI) · training images (OpenAI) · ViaCEP + BrasilAPI (CEP) · BrasilAPI (CNPJ) · Slack · Sentry · Cloudflare Turnstile · HIBP (do navegador)                    |
| **Entrada real** (3)                                                         | `external-db-bridge` (gateway para Postgres externo) · `webhook` (HMAC) · coletor REP → `ingest-ponto-rep`                                                                                                                                                                                                                                                                                                                  |
| **Sem nenhuma chamada de rede** (declaradas como integração, mas locais) (6) | **eSocial** (`enviar-esocial`: `setTimeout(200)`, protocolo `SANDBOX-PRT-*`, `status: 'simulado'`, 503 fora do sandbox) · **FGTS Digital** (protocolo sintético `FGD-${Date.now()}`) · **DCTFWeb** (insere `status:'gerada'`, nada à RFB) · **PIX em lote** (só grava `pix_lotes`/`pix_itens`) · **CNAB remessa (edge)** (grava tabelas e **não gera o arquivo 240**) · **`integracao`** (hub genérico cujo `sync` é no-op) |
| **Nem é integração** (2)                                                     | "assinatura digital" (`assinaturaDigital`) **não é ICP-Brasil** · `upload-certificado` **não valida o `.pfx`**                                                                                                                                                                                                                                                                                                              |
| **Caminho real fora da edge** (1)                                            | CNAB 240 / PIX gerados **no navegador** por `src/services/cnabService.ts` (1.209 l.: `generateCNAB240:225`, `generatePIXBatch:718`, `generateCNAB400:855`, `parseRetornoCNAB:553`) e trocados por arquivo                                                                                                                                                                                                                   |

Camada de rede compartilhada `_shared/safe-fetch.ts`: timeout por tag (openai 30 s, govbr 10 s,
whatsapp 8 s, webhook 8 s, icpbrasil 60 s, dbbridge 15 s, default 10 s), sempre com `AbortController`;
corpo consumido **dentro** do timeout; guard de SSRF revalidado a cada hop de redirect (`redirect: 'manual'`,
máx. 5); headers de credencial removidos ao cruzar origem. **Limite**: `SSRF_GUARDED_TAGS` tem só
`['webhook','whatsapp']` — hoje cobre os dois destinos vindos do banco, mas é convenção, não imposição.
Três chamadas **sem** `safeFetch` (destino fixo, sem timeout): Turnstile, envelope do Sentry, HIBP.

### 2.15 Variáveis de ambiente (apenas nomes — nenhum valor)

**Declaradas em `.env.example`** (10 ativas): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
`VITE_SUPABASE_FUNCTIONS_BASE`, `VITE_API_URL`, `VITE_AUTH_GOOGLE_ENABLED`, `VITE_SENTRY_DSN`,
`VITE_SENTRY_RELEASE`, `VITE_SENTRY_ORG`, `VITE_SENTRY_PROJECT`, `VITE_TRAINING_IMAGES`.
Comentadas (12): `SENTRY_AUTH_TOKEN`, `OPENAI_API_KEY`, `TRAINING_IMAGE_GENERATION_ENABLED`,
`TRAINING_IMAGE_MODEL`, `TRAINING_IMAGE_SIZE`, `TRAINING_IMAGE_QUALITY`, `TRAINING_IMAGE_TIMEOUT_MS`,
`TRAINING_IMAGE_RATE_LIMIT`, `TRAINING_IMAGE_RATE_LIMIT_EMPRESA`, `TRAINING_IMAGE_AUTOQUEUE_ENABLED`,
`TRAINING_IMAGE_DISPATCH_SECRET`, `TRAINING_IMAGE_DISPATCH_BATCH`.

**Lidas no código e ausentes do `.env.example`** (12):

| Variável                              | Onde é lida                                                                             | Guarda `DEV`? |
| ------------------------------------- | --------------------------------------------------------------------------------------- | ------------- |
| `VITE_E2E_BYPASS_MFA`                 | `ProtectedRoute.tsx:23,32`; `MfaGate.tsx:96,106`; definida em `e2e.yml:146`             | **NÃO**       |
| `VITE_TREINAMENTOS_PREVIEW_PROGRESSO` | `treinamentos/InscricoesPainel.tsx:111`                                                 | **NÃO**       |
| `VITE_NINEBOX_MODO_REAL`              | `avaliacao/nineBoxModo.ts:35`; `nineBoxMock.ts:46`                                      | sim           |
| `VITE_COLABORADORES_MOCK`             | `src/mocks/colaboradoresMock.ts:35`                                                     | sim           |
| `VITE_DESEMPENHO_MOCK`                | `src/mocks/desempenhoMock.ts:57`; `nineBoxMock.ts:45`                                   | sim           |
| `VITE_PDI_MOCK`                       | `avaliacao/pdiProgressoMock.ts:50`                                                      | sim           |
| `VITE_TREINAMENTOS_MOCK`              | `src/mocks/treinamentosMock.ts:40`                                                      | sim           |
| `VITE_HOMOLOG_ORIGEM`                 | `avaliacao/OrigemHomologacao.tsx:40`                                                    | sim           |
| `VITE_GIT_SHA`                        | `vite.config.ts:74`, injetada em `deploy.yml:71`, usada por `scripts/healthcheck.sh:63` | n/a           |
| `VITE_REACT_COMPILER`                 | `vite.config.ts:11,15`                                                                  | n/a           |
| `VITE_DEV_PORT`                       | `vite.config.ts:32` (default 4173)                                                      | n/a           |
| `VITE_SUPABASE_ANON_KEY`              | `scripts/simulacao/run-all.mjs:39-44` (nome legado)                                     | n/a           |

**No `.env.example` e nunca lidas:** `VITE_API_URL` (só a declaração de tipo em `src/vite-env.d.ts:10`).
Tipo morto adicional: `VITE_SUPABASE_PROJECT_ID` (`vite-env.d.ts:9`).

**Segredos de servidor das Edge Functions**: `Deno.env.get()` referencia **60 nomes distintos** em
`supabase/functions/` e **nenhum** está documentado no `.env.example` (fora do bloco comentado de
`TRAINING_IMAGE_*`/`OPENAI_API_KEY`). Os de natureza secreta (18): `AI_GATEWAY_API_KEY`, `CRON_SECRET`,
`DEEPSEEK_API_KEY`, `ENCRYPTION_MASTER_KEY`, `EXTERNAL_DB_KEY`, `EXTERNAL_DB_PUBLISHABLE_KEY`,
`EXTERNAL_DB_URL`, `GOVBR_CLIENT_SECRET`, `OPENAI_API_KEY`, `PONTO_HASH_SECRET`,
`E2E_PONTO_HASH_SECRET`, `REPORT_SCHEDULER_SECRET`, `RESEND_API_KEY`, `SLACK_WEBHOOK_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `TRAINING_IMAGE_DISPATCH_SECRET`, `TURNSTILE_SECRET_KEY`, `WEBHOOK_SECRET`.
Dois segredos vivem **em coluna de banco**, por empresa: `whatsapp_config.api_key` e
`bitrix24_config.webhook_url` (esta **não** está na lista de colunas secretas do gateway).

**Secrets e variables do GitHub consumidos:** `secrets.SUPABASE_DB_URL` (admin; só em workflows com
`environment: production`) · `secrets.SUPABASE_DB_URL_READONLY` (papel `ci_auditor`; secret de repositório
comum, **sem** `environment:`) · `secrets.SUPABASE_ACCESS_TOKEN` · `secrets.E2E_USER_EMAIL/PASSWORD`,
`E2E_NON_ADMIN_*`, `E2E_TOTP_SECRET`, `MAILOSAUR_*` · `vars.VITE_SUPABASE_URL`,
`vars.VITE_SUPABASE_PUBLISHABLE_KEY`, `vars.APP_URL` (variables, não secrets — identificadores públicos).

**Segredo versionado encontrado:** `SECURITY_AUDIT_REPORT.md:373` contém um JWT Supabase legado
(`role: anon`, ref **não canônico** `hncgwjbzdajfdztqgefe`, `exp` 2036), versionado e **não** coberto pelo
`.gitleaksignore`. Nenhum `BEGIN PRIVATE KEY`, nenhum `sb_secret_` real, nenhum `.env`/`.env.local`
versionado. `.gitleaksignore` tem 3 fingerprints, todos de fixture/artefato gerado.

### 2.16 Workflows de CI (21) — classificação BLOQUEIA / AVISA / DECORATIVO

`.github/workflows/` tem **21 arquivos** e **41 jobs** (`grep -c "^    name:"`). O ruleset vivo exige
**10 contextos** (`infra/github/ruleset-main.json:35-45`) e **0 aprovações** (`:21`).
Classificação: **BLOQUEIA** = é um dos 10 contextos obrigatórios · **AVISA** = roda, pode ficar vermelho
sem impedir o merge, e produz sinal (issue, SARIF, relatório, PR) · **DECORATIVO** = roda e o resultado
não impede nem sinaliza nada acionável (soft-fail estrutural, ou só reporta).

| #   | Workflow                                 | Gatilho                                                         | Classificação                                                                                                                                                          |
| --- | ---------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `ci.yml` (646 l., 13 jobs)               | push/PR `main` + dispatch                                       | **BLOQUEIA (6 dos 13 jobs)**; os outros 7 jobs — `changes`, `rls-live`, `lighthouse`, `p0-database-migrations`, `db-integrity-live`, `npm-audit` — **AVISA**           |
| 2   | `deploy.yml` (106 l.)                    | dispatch + PR                                                   | **BLOQUEIA** (contexto `Build`; único gate de bundle que bloqueia)                                                                                                     |
| 3   | `security.yml` (89 l.)                   | push/PR + 2 crons                                               | **BLOQUEIA** só o job `CodeQL & Audit` (CodeQL `security-extended` + `npm audit --omit=dev --audit-level=high`); `OSSF Scorecard` e `SBOM (Syft)` **AVISA**            |
| 4   | `e2e.yml` (314 l.)                       | PR + push `main` + dispatch                                     | `Playwright público (PR)` = **BLOQUEIA**; `Playwright E2E` autenticado (só push `main`/dispatch) = **AVISA** (abre issue própria)                                      |
| 5   | `canonical-migrations.yml` (674 l.)      | **só** dispatch, com `environment: production` e gate de branch | **AVISA** (não roda em PR; é o canal de DDL)                                                                                                                           |
| 6   | `canonical-edge-functions.yml` (388 l.)  | push/PR em `supabase/functions/**` + dispatch                   | **AVISA** (nem o dry-run de PR nem o deploy são contexto obrigatório)                                                                                                  |
| 7   | `canonical-probes.yml` (137 l.)          | cron semanal + `workflow_call` + dispatch                       | **AVISA** (nos 15 últimos runs: 5 cancelled, 5 failure, 5 success; duração mediana 5.411 s, máxima 318.948 s)                                                          |
| 8   | `canonical-sql-diag.yml` (139 l.)        | só dispatch                                                     | **AVISA** (`psql` read-only; o `INSERT` de auditoria tem `\|\| true` em `:127`)                                                                                        |
| 9   | `gitleaks.yml` (31 l.)                   | PR + push `main` + dispatch                                     | **DECORATIVO** — não é contexto obrigatório, **não abre issue** e **não é monitorado** por `notifica-falha-main`                                                       |
| 10  | `healthcheck.yml` (99 l.)                | cron `17 */6 * * *` + dispatch                                  | **AVISA** (abre/fecha issue `healthcheck`)                                                                                                                             |
| 11  | `post-deploy-smoke.yml` (114 l.)         | `deployment_status` (só `success` + `Production`)               | **AVISA** (abre issue; roda depois do merge)                                                                                                                           |
| 12  | `settings-guard.yml` (46 l.)             | cron diário + dispatch                                          | **DECORATIVO** — usa `github.token`, e o próprio comentário declara que branch protection fica **NÃO VERIFICÁVEL** por falta de PAT                                    |
| 13  | `ruleset-sync.yml` (36 l.)               | cron semanal + dispatch                                         | **DECORATIVO** — `:4-6` é explícito: compara e reporta, **não aplica nada**                                                                                            |
| 14  | `branch-hygiene-audit.yml` (240 l.)      | cron semanal + dispatch                                         | **AVISA** (abre issue `[kpi-actions]`); a checagem de toolchain é informativa (`exit 0`)                                                                               |
| 15  | `workflow-lint.yml` (57 l.)              | PR em `.github/**` + dispatch                                   | **DECORATIVO** — `actionlint` falha o job, mas o job inteiro está fora dos 10; e `zizmor` (segurança de workflow) tem `continue-on-error: true` (`:57`), nunca reprova |
| 16  | `workflows-report.yml` (94 l.)           | cron semanal + dispatch                                         | **DECORATIVO** (gera `WORKFLOWS_STATUS.md` e abre PR)                                                                                                                  |
| 17  | `notifica-falha-main.yml` (60 l.)        | `workflow_run` de 10 workflows nomeados                         | **AVISA** (abre/atualiza issue)                                                                                                                                        |
| 18  | `inventario-estado-semanal.yml` (173 l.) | cron semanal + dispatch                                         | **AVISA**; aprovação de checks e `gh pr merge --auto` são `continue-on-error` ("melhor esforço")                                                                       |
| 19  | `contexto.yml` (409 l., 5 jobs)          | ciclo de 10 min                                                 | **DECORATIVO** — graphify com `continue-on-error`, snapshot pulado sai verde sem `SUPABASE_DB_URL_READONLY`, seções com erro saem como `::warning::`                   |
| 20  | `automation-local.yml` (39 l.)           | PR + push `main` + dispatch                                     | **AVISA**                                                                                                                                                              |
| 21  | `ossf-scorecard.yml` (54 l.)             | cron semanal + dispatch                                         | **AVISA** (SARIF)                                                                                                                                                      |

**Os 10 contextos obrigatórios × job que os produz:**

| Contexto                                         | Job                  | Observação                                                                               |
| ------------------------------------------------ | -------------------- | ---------------------------------------------------------------------------------------- |
| `Type Check`                                     | `ci.yml:77-97`       | `typecheck` + `typecheck:tests` + `typecheck:e2e`                                        |
| `Lint`                                           | `ci.yml:99-150`      | `lint:ci` + 7 ratchets/gates                                                             |
| `Unit Tests`                                     | `ci.yml:152-195`     | `npm run test:coverage`; **sem** `RUN_LIVE_RLS_TESTS`                                    |
| `Edge Functions (deno check)`                    | `ci.yml:287-339`     | steps reais só se `needs.changes.outputs.edge == 'true'`; fallback é `echo` (`:337-339`) |
| `Config de segurança (E-077, estático)`          | `ci.yml:341-413`     | 11 scripts `node` + lockfile + python                                                    |
| `Integridade do banco (search_path x extensões)` | `ci.yml:459-482`     | **só** `npm run test:db-audit-contract` — estático                                       |
| `CodeQL & Audit`                                 | `security.yml:17-48` | único `npm audit` bloqueante de produção                                                 |
| `Playwright público (PR)`                        | `e2e.yml:32-106`     | 6 specs de 31                                                                            |
| `Build`                                          | `deploy.yml:16-106`  | único gate de bundle                                                                     |
| `Revisão de dependências (PR)`                   | `ci.yml:629-646`     | `fail-on-severity: high`, denylist GPL                                                   |

**Gates de segurança que NÃO bloqueiam merge:** gitleaks · `npm audit` do `ci.yml` · as 5–6 auditorias de
RLS / SECURITY DEFINER ao vivo · E2E autenticado · simulação de migrations · orçamento de bundle do
`ci.yml` · actionlint/zizmor.

**Soft-fail estrutural mais importante:** os 5 gates de banco (`audit-db-search-path`,
`audit-secdef-authz`, `audit-rls-pii`, `audit-rls-least-privilege`, `audit-rls-tenant-open`) **saem com
código 0 quando não encontram banco** — decisão documentada em `scripts/audit-db-search-path.mjs:28-29`.
São chamados em `ci.yml:548,562,570,579,587`. Se as credenciais faltarem no CI, os cinco aparecem verdes
sem ter verificado nada, e o único sinal é uma linha de log (saídas reais em §7).

**`ci:verify` × CI:** `grep -rn "ci:verify" .github/` → **vazio**. O CI reconstrói a lista etapa por
etapa, o que permite divergência — comprovada: `audit:edge-syntax` está em `ci:verify` e **não** roda em
nenhum workflow. Baselines e orçamentos vivem em `scripts/` (`.bundle-budget.json`,
`.eslint-warnings-budget.json` = `_total: 1`, `.any-baseline.json` = `{"types": 1}`,
`.any-tests-baseline.json`, `.types-drift-baseline.json`, `.bridge-base-baseline.json`) — e
`/scripts/**` **não tem code owner**, isto é, um PR pode afrouxar o próprio gate que o aprova.

**Supply chain:** 100% das actions pinadas por SHA de 40 hex (verificado por `grep -vE "@[0-9a-f]{40}"` →
vazio); tabela offline em `infra/github/action-pins.json`. `persist-credentials: false` ausente em
`gitleaks.yml`, `settings-guard.yml`, `notifica-falha-main.yml` e no job `sbom` de `security.yml`.
`.github/toolchain.json`: node 22, supabase-cli 2.117.0, playwright 1.64.1, actionlint 1.7.7
(**divergente** de `@playwright/test` 1.65.0 no `package.json`). `deno-version: v2.x` é flutuante
(pin revertido por quebrar o type-check, documentado em `ci.yml:307-315`).

**Docker/nginx** existe como caminho alternativo e **não é usado em produção**; está quebrado em quatro
pontos verificados: `nginx.conf` tem só um bloco `server {}` e é copiado para `/etc/nginx/nginx.conf` em
`Dockerfile.prod:12` (incompatível) · `docker-compose.dev.yml:7` referencia `Dockerfile.dev`, que não
existe · o healthcheck `curl -f http://localhost/health` sempre passa porque o SPA responde 200 com HTML ·
os 5 arquivos em `docker/` são YAML genérico de placeholder, não Dockerfile nem nginx.conf.

### 2.17 Testes

| Grupo                                              | Arquivos                                         | Casos                                                                                                            | Como medido                                   |
| -------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Unitários Vitest (`src/**/*.{test,spec}.{ts,tsx}`) | **681**                                          | **7.745** coletados em 680 arquivos (`npx vitest list`) / **7.943 passando** + 10 skipped na execução real de §7 | `find` + `npx vitest list` + `npx vitest run` |
| E2E Playwright (`e2e/**/*.spec.ts`)                | **31** specs + 2 setups                          | 84 `test(` + 7 gerados em loop ≈ **91**                                                                          | `find`, `grep -rho "^\s*test("`               |
| Testes de Edge Function (Deno)                     | **47** arquivos, cobrindo **25 de 68** functions | ≈**217** `Deno.test`                                                                                             | `find supabase/functions -name '*test*.ts'`   |
| Testes de migration (`scripts/tests/*.sh`)         | **39**, dos quais **32** são `migrations-p*.sh`  | —                                                                                                                | `ls`                                          |
| Testes de script `.mjs` em `scripts/tests/`        | **22**                                           | —                                                                                                                | `ls`                                          |
| Testes `*.unit.mjs` (node:test)                    | **11**                                           | —                                                                                                                | `find`                                        |
| Sidecars de migration `.verify.sql`                | **81** para **849** migrations (≈9,5%)           | —                                                                                                                | `ls`                                          |

Distribuição dos unitários (top): `src/components/__tests__/` **316** (84% dos testes de componente num
único diretório plano) · `src/hooks/__tests__/` 98 · `src/services/__tests__/` 81 · `src/pages/__tests__/` 30 ·
`src/utils/__tests__/` 28 · `src/components/treinamentos/` 19 · `src/components/recrutamento/` 13 ·
`src/components/colaborador-detalhes/` 10 · `src/services/trainingImages/` 9 · `src/calculators/__tests__/` 8.
**Sem nenhum teste colocalizado**: `avaliacao` (53 componentes + 30 módulos de lógica), `esocial` (21),
`ferias` (21), `ponto` (23), `dashboard` (19), `premiacoes` (16), `admissoes` (14), `desligamentos` (12),
`settings` (11), `sst` (10).

Configuração: `vitest.config.ts` — `environment: 'jsdom'`, `setupFiles: ['./src/setupTests.ts']`,
`testTimeout/hookTimeout` 10 s, cobertura v8 com gate `lines 72 / functions 57 / branches 61 / statements 68`
(o comentário `:18-20` declara um baseline **abaixo** desses thresholds em todas as 4 métricas — ou o
comentário está obsoleto, ou o gate reprovaria). `src/setupTests.ts:13-16` **mocka globalmente o client
Supabase** para todos os 680 arquivos: nenhum teste unitário toca banco, RLS ou PostgREST real. `msw` está
no `package.json` e **não é usado** — não existe camada de mock HTTP.
`playwright.config.ts`: 8 projetos (`setup`, `setup-mobile`, `setup-non-admin`, `public`, `authenticated`,
`authenticated-non-admin`, `mobile-smoke`, `cleanup`), retries 2 só na `main`, timeout 45 s.

Onde cada suíte roda:

| Suíte                                     | Evento                                                     | Observação                                                                                                                     |
| ----------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Unitários + cobertura                     | PR e push                                                  | `ci.yml:174`                                                                                                                   |
| E2E público (6 specs de 31)               | PR                                                         | `e2e.yml:96` — único gate de navegador que bloqueia                                                                            |
| E2E autenticado / mobile / RBAC / cleanup | **só push na `main`** ou dispatch                          | `e2e.yml:112-116` — regressão em folha, ponto, férias, eSocial e RBAC autenticado só aparece **depois** do merge, que é deploy |
| Smoke RLS/RPC ao vivo                     | **só push na `main`**, job declaradamente "não bloqueante" | `ci.yml:197-201,223`                                                                                                           |
| Edge Functions (Deno)                     | PR só se `supabase/functions/**` mudou                     | `ci.yml:336`, sem `--allow-net`                                                                                                |
| `migrations-p*.sh`                        | PR se `supabase/migrations/**` ou `scripts/tests/**` mudou | `ci.yml:448`, em 3 shards                                                                                                      |

Fatos de qualidade medidos (`inv-testes.md` §4-§5): **0** `it.skip`/`only`/`.todo`/`expect(true)` em `src/` ·
**0** snapshots no projeto · **24 casos de teste de Edge Function permanentemente ignorados em CI**
(concorrência/idempotência de calcular, fechar e reabrir folha, processar ponto, e o timeout do gateway) ·
**11 arquivos de teste nunca executados** por CI nem por script npm · o único arquivo unitário que coleta
**zero** testes é `src/tests/rpc-permissions.test.ts` (o de ACL/isolamento ao vivo) · `src/tests/rls-logic.test.ts`
testa uma **reimplementação local** de policies obsoletas, não o banco · 3 de 5 testes e2e de eSocial e
3 de 4 de contratos **não podem falhar** (`if (await …isVisible())` + `.catch(() => {})`) · **nenhuma
assertiva de valor legal exato de IRRF** entre os 7.745 testes (o INSS e o FGTS têm).

`funcionalidades.json` (gerado em 2026-11-21) reporta **20 funcionalidades verificadas, 0 regressões**:
F-01 Admissão · F-02 E-mail pré-admissão · F-03 Rescisão · F-04 Cálculo de folha · F-05 Fechamento de
folha · F-06 Holerite PDF · F-07 eSocial · F-08 Login Gov.BR · F-09 Férias · F-10 Afastamentos ·
F-11 CNAB/Remessa PIX · F-12 Backup · F-13 Tabelas fiscais INSS/IRRF · F-14 External DB Bridge ·
F-15 AAL2/MFA · F-16 Upload de certificado · F-17 Rotinas agendadas · F-18 Recrutamento ·
F-19 Nine-Box/Desempenho · F-20 Exportação. O critério desse gerador é **existência de tabela com RLS +
existência de edge**, não comportamento — por isso convive com os achados de §5 (ex.: F-07 "verificado"
enquanto `enviar-esocial` não transmite nada).

---

## 3. Atores, papéis e permissões

Fonte: `inv-papeis-jornadas.md` (camada 14/14) + `inv-rotas.md` + `inv-edge-auth.md` + `banco.json`.

### 3.1 Atores

| Ator                                | Como entra                                            | Autenticação                                                       | Evidência                                                                           |
| ----------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Usuário interno (senha)             | `/login`                                              | edge `auth-login` → `setSession`                                   | `LoginPage.tsx:105`; `AuthContext.tsx:207-262`; `auth-login/index.ts:144-157`       |
| Usuário interno (gov.br)            | `/login` → `/auth/callback`                           | edge `auth-gov-br` emite `magiclink` → `verifyOtp`                 | `LoginPage.tsx:69-89`; `AuthCallbackPage.tsx:21-36`; `auth-gov-br/index.ts:254-288` |
| Usuário interno (Google)            | `/login`, só se `VITE_AUTH_GOOGLE_ENABLED === 'true'` | `supabase.auth.signInWithOAuth`                                    | `LoginPage.tsx:50-66`; `src/integrations/lovable/index.ts:9-10`                     |
| Candidato (anônimo)                 | `/contratacao?token=…`                                | token de admissão + RPCs SECURITY DEFINER                          | `App.tsx:518-525`; `ContratacaoPage.tsx:80,123,146,163`                             |
| Signatário de contrato (anônimo)    | `/assinar-contrato/:token`                            | token + `contrato_assinar_por_token`                               | `App.tsx:204`; `AssinarContratoPage.tsx:54,79,114`                                  |
| Colaborador dando ciência (anônimo) | `/ciencia-medida/:token`                              | token de 32 bytes + RPCs SECURITY DEFINER                          | `App.tsx:207`; `CienciaMedidaPage.tsx:107,145`                                      |
| Verificador de contrato (anônimo)   | `/verificar-contrato[/:hash]`                         | hash público                                                       | `App.tsx:205-206`                                                                   |
| Coletor REP (máquina)               | POST `ingest-ponto-rep`                               | `x-coletor-token` → SHA-256 vs `ponto_rep_dispositivos.token_hash` | `ingest-ponto-rep/index.ts:33-67`; `config.toml`                                    |
| Webhook externo (máquina)           | POST `webhook`                                        | HMAC `x-hub-signature-256`, fail-closed                            | `config.toml:60-64`; `webhook/index.ts:68-109`                                      |
| Monitor / uptime                    | `healthcheck`, `metrics`                              | nenhuma (público declarado)                                        | `config.toml:34-41`                                                                 |
| `service_role` (edges)              | —                                                     | atravessa RLS; autorização em `_shared/authz.ts`                   | `_shared/authz.ts:1-25`                                                             |
| `ci_auditor` (CI)                   | SQL read-only                                         | role de login do CI                                                | `20261015170000_ci_auditor_revoke_public_secdef.sql:1-25`                           |

### 3.2 Papéis reais

Enum `public.app_role` tem **6 valores**: `admin`, `gestor`, `rh`, `user`
(`20251220135248_….sql:1-4`) **+ `supervisor` e `coordenador`**, adicionados em
`20261112010000_configuracoes_ponto_corrige_policies_prod.sql:30-31`.

**O papel é global.** `public.user_roles` **não tem `empresa_id`** — medido em `banco.json`
(`user_roles: {tem_empresa_id: false, policies: 5, linhas: 3}`) e confirmado nas duas definições da
tabela no repo (`20251220135248:7-14`, `20260516150858:55-60`), sem nenhum `ALTER TABLE … ADD COLUMN
empresa_id` em migration alguma. Logo `public.has_role(_user_id, _role)`
(`20260516150858:88-103`) responde **"é RH em algum lugar?"**, nunca "é RH nesta empresa".

**Quem filtra de verdade são duas funções:**

| Função                                             | O que responde                                                          | Definição                                                                 |
| -------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `get_user_empresas(uuid)`                          | o conjunto de empresas a que o usuário está vinculado (`user_empresas`) | `20251220140409:47-56`; usada em 416 policies pelo modelo `user_empresas` |
| `pode_gerir_rh(empresa_id)` → `pode_gerir_rh_para` | `is_admin` **OU** (vínculo com a empresa **E** `has_role('rh')`)        | `20260912190000:115-123`; `20261113000000:129-151`                        |
| `pode_gerir_pessoas(empresa_id)` → `_para`         | mesma forma, para `gestor`                                              | `20260912190000:125-133`; `20261113000000:160-185`                        |
| `pertence_a_empresa` / `user_belongs_to_empresa`   | só o vínculo ("trabalha aqui?"), **sem papel**                          | `20260830000001:46`                                                       |

O próprio repo documenta a distinção e o erro recorrente (`_shared/authz.ts:14-19`):
`user_belongs_to_empresa` = "trabalha aqui?" → **sim** para estagiário; `pode_gerir_rh_para` = "é
RH/admin?" → **não** para estagiário; _"checar apenas o primeiro deixa qualquer colaborador
autenticado ler folha, CPF, salário e conta bancária dos colegas"_.

**A matriz fina está vazia em produção.** `public.permissions(role, resource, action, allowed)`
(`20251220135248:92-101`), re-semeada por `20261117190000_permissions_matriz_seed.sql` (43 linhas,
4 papéis, 6 recursos), é medida em `banco.json` com **0 linhas** e 2 policies
(`linhas_exatas: false` — estimativa do planner); a própria migration de seed registra
`SELECT count(*) FROM public.permissions -> 0` conferido em 17/11. Como `usePermissions.pode()`
falha fechado (`usePermissions.ts:84-90`), a única rota por permissão (`/auditoria`) fica
**acessível só a admin** pelo atalho `if (isAdmin) return true` (`usePermissions.ts:86`).

### 3.3 Matriz papel → o que pode → onde isso é verificado

| Papel             | Pode (resumo)                                                                                                                  | Verificado no cliente                                                                                                                | Verificado na edge                                                                                                                                       | Verificado no banco                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin`           | as 22 URLs `/admin*` e administrativas; atalho que libera qualquer `PermissionRoute`; único papel com superfície de UI própria | `AdminRoute.tsx:24-26` (`isAdmin` = `roles.includes('admin')`, `AuthContext.tsx:396`) + `MfaGate`; `usePermissions.ts:86`            | `_shared/authz.ts:74-76,112-113` (`is_admin`)                                                                                                            | `is_admin()` (`20251220135248:49-61`) em policies e RPCs; `admin_set_user_role` (`20260718230000:22-24`); `gerar_token_coletor_ponto` (`20261121220000:34-38`)                    |
| `rh`              | folha, rescisão, PII, remessas bancárias, distribuição de holerite, documentos de terceiros                                    | **nenhuma rota**; só flags locais de UI (`ConfigPanels.tsx:289,676`, `MobileQuickActions.tsx:103`, `PontoInconsistencyPanel.tsx:36`) | `requireRh` em **32 functions** (`_shared/authz.ts:100-122`), ex. `fechar-folha:93`, `calcular-folha:109`, `distribuir-holerites:81`, `reabrir-folha:96` | `pode_gerir_rh` / `pode_gerir_rh_para`; policies `ferias_rh_manage` (`20260924140000:104-107`), `cnab_remessas_rh_manage` (`20261114000600:208-211`)                              |
| `gestor`          | leitura gerencial + aprovação de férias do time + tratar inconsistência de ponto                                               | `PontoInconsistencyPanel.tsx:36`; `GestaoRegistrosPonto.tsx:43`; `FeedbackAcoesRodape.tsx:181,299`                                   | `podeGerirPessoas` (`_shared/authz.ts:85-88`)                                                                                                            | `pode_gerir_pessoas(_para)`; `ferias_gestor_read` (`20260924140000:110-113`), `ferias_gestor_update` (`20261119130000:36-40`), `registros_ponto_write` (`20261024000000:612-620`) |
| `user`            | papel padrão atribuído por trigger no cadastro; portal, próprio ponto, próprio holerite                                        | **nenhuma verificação própria** — as 86 URLs só com `ProtectedRoute` aceitam qualquer autenticado                                    | —                                                                                                                                                        | `handle_new_user_role` (`20251220135248:173-186`); `sou_o_colaborador`; `holerites_self_read` (`20261012120000:188-196`)                                                          |
| `supervisor`      | **só** inserir/alterar `configuracoes_ponto` da própria empresa                                                                | atribuível em `settings/UserRolesTab.tsx:24-30`                                                                                      | —                                                                                                                                                        | `pode_gerir_config_ponto` (`20261112010000:36-50`) + policies `:52-63`                                                                                                            |
| `coordenador`     | idem `supervisor`                                                                                                              | idem                                                                                                                                 | —                                                                                                                                                        | idem                                                                                                                                                                              |
| anônimo com token | ler e escrever **só** o próprio registro apontado pelo token                                                                   | páginas públicas                                                                                                                     | `admissao-publica` (token ≥16 chars + validade)                                                                                                          | 10 RPCs em `PUBLIC_RPCS` (`external-db-bridge/access.ts:4-22`); 31 funções com `GRANT EXECUTE … TO anon`                                                                          |
| `service_role`    | tudo (atravessa RLS)                                                                                                           | —                                                                                                                                    | é o cliente de 67 das 68 functions                                                                                                                       | `GRANT ALL` em tabelas de lockdown                                                                                                                                                |

### 3.4 Decisões de permissão que só existem no cliente

| Verificação                                                                     | Local                                                                                                  | Contraparte no servidor?                                                                                 |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `adminOnly` no menu lateral (21 itens)                                          | `AppSidebar.tsx:602-632`                                                                               | sim, `AdminRoute` — defesa dupla                                                                         |
| `isAdmin ? … : filter('/configuracoes')` na nav mobile                          | `MobileBottomNav.tsx:20-23`                                                                            | sim, `AdminRoute`                                                                                        |
| `podeSolicitarFerias = isAdmin \|\| hasRole('rh')` esconde atalho               | `MobileQuickActions.tsx:103-104`                                                                       | **não é gate** de rota (`/ferias` é só `ProtectedRoute`), mas a escrita é barrada por `ferias_rh_manage` |
| `podeTratar = isAdmin \|\| rh \|\| gestor`                                      | `PontoInconsistencyPanel.tsx:36`                                                                       | sim, `registros_ponto_write`                                                                             |
| `podeBaixarRemessa = isAdmin \|\| rh` (CNAB com CPF/conta/líquido)              | `ConfigPanels.tsx:289,409`                                                                             | sim, `cnab_remessas_rh_manage`                                                                           |
| `podeGerir = isAdmin \|\| rh` (api_key WhatsApp)                                | `ConfigPanels.tsx:676`                                                                                 | sim, `whatsapp_config_admin_rh`                                                                          |
| **`const isAdmin = true` fixo** habilita validar documento de admissão          | `admissoes/DetalhesAdmissaoDialog.tsx:612` (usado em `:1145`) → `admissao/AdmissaoChecklist.tsx:24,80` | **nenhuma no cliente**; depende só da RLS de `documentos_admissao` — não verificado                      |
| `command-palette`, `MobileQuickActions`, `user-profile-menu` expõem rotas admin | `inv-rotas.md` §7                                                                                      | a rota nega (`AdminRoute`) — é furo de consistência de UI, não de autorização                            |

### 3.5 Fatos estruturais de RBAC medidos

| Fato                                                                                                                                                                                                                                                                                  | Evidência                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user_roles` tem **3 linhas**; `permissions`, **0**                                                                                                                                                                                                                                   | `banco.json`                                                                                                                                                                                                                                      |
| Gestão de papéis **só adiciona**: `admin_set_user_role` faz `INSERT … ON CONFLICT DO NOTHING`; não existe `admin_revoke_user_role` nem `DELETE` em migration ou UI                                                                                                                    | `20260718230000:15-38`; `settings/UserRolesTab.tsx:46-66,140-150`. Prova do custo: remover um admin espúrio exigiu migration com `DELETE` manual (`20261116000000_remediate_rbac_e2e_remove_admin.sql:33-40`)                                     |
| `admin_list_user_roles` lista só linhas existentes → usuário sem nenhuma linha nunca aparece na tela                                                                                                                                                                                  | `20260718230000:61-64`                                                                                                                                                                                                                            |
| `/usuarios` é vitrine: exibe `role_display`, criada como _"for display (not for security checks)"_                                                                                                                                                                                    | `UsuariosPage.tsx:18,60`; `20251220135248:169-170`                                                                                                                                                                                                |
| **Impasse de MFA**: o único `mfa.enroll` do repo está em `MFASetup` (`settings/MFASetup.tsx:64`), montado só em `/configuracoes`, que está sob `AdminRoute` → `MfaGate`; sem fator, `MfaGate` manda para `/perfil?tab=seguranca`, que só exibe status e devolve para `/configuracoes` | `App.tsx:340-345`; `MfaGate.tsx:231-249`; `PerfilPage.tsx:54-63,423`. Loop fechado: conta sem TOTP não alcança as 22 rotas admin; `VITE_E2E_BYPASS_MFA` é a única saída                                                                           |
| `sou_o_colaborador` foi **redefinida** e hoje compara `_colaborador_id = auth.uid()` (PK de `colaboradores`), não `colaboradores.user_id`                                                                                                                                             | correta em `20260729151433:50-64`; vigente em `20261024000000_qa_r4_fixes.sql:596-603`. A coluna `user_id` **existe** (`types.ts:3857`) e é usada por `auth-gov-br/index.ts:231`. O repo admite as duas convenções vivas (`20261121222000:44-56`) |
| Admissão concluída cria `colaboradores` **sem `user_id` e sem usuário em `auth.users`** → colaborador admitido não tem login                                                                                                                                                          | `admissaoService.ts:81-101`; o único `signUp` é o de auto-cadastro (`AuthContext.tsx:370`); não há `auth.admin.createUser`/`inviteUserByEmail` em `src/` nem em `supabase/functions/`                                                             |
| `get_user_empresas(uuid)` voltou a ser executável por `anon`                                                                                                                                                                                                                          | revogada em `20260619150655:5` e `20260619153352:6`, **re-concedida** em `20261015170000:71-72`                                                                                                                                                   |
| O gateway permite consultar papéis/empresas de **outro** usuário: `has_role`, `is_admin`, `get_user_roles`, `get_user_empresas` estão na `RPC_ALLOWLIST` com `_user_id` explícito, enquanto `user_roles`/`user_empresas` estão na `TABLE_DENYLIST`                                    | `external-db-bridge/validation.ts:70,120-124`                                                                                                                                                                                                     |
| **Os gates de CI tratam papel global como correlação de tenant**: `audit-rls-tenant-open.mjs:78-101` e `audit-rls-pii.mjs:56-62` aceitam `auth.uid()`, `has_role` e `is_admin` como correlacionadores, e basta **um** casar para a policy passar (`:201-207`)                         | é por isso que `auth.uid() IN (SELECT user_id FROM user_roles WHERE role IN ('admin','gestor','rh'))` — o predicado das 9 tabelas que vazam — passa nos dois gates                                                                                |

---

## 4. Jornadas principais

As 14 jornadas da matriz de cenários (`cenarios.json`: **263 cenários**, 17 executados, 246 rastreados,
166 divergentes). O campo **caminho** abaixo é o de `cenarios.json`, verbatim. O veredito de integração
ponta a ponta vem de `inv-papeis-jornadas.md` §4, onde há equivalente.

| Jornada                                            | Cenários | Divergentes | Executados |
| -------------------------------------------------- | -------: | ----------: | ---------: |
| J-01 Login por senha + lockout                     |       21 |          10 |          1 |
| J-02 Login gov.br                                  |       14 |           8 |          0 |
| J-03 Admissão + portal público `/contratacao`      |       18 |          14 |          1 |
| J-04 Cálculo de folha                              |       22 |          15 |          3 |
| J-05 Fechamento e reabertura de folha              |       22 |           9 |          1 |
| J-06 Emissão e distribuição de holerite            |       16 |           9 |          1 |
| J-07 Marcação de ponto (app, offline, coletor REP) |       23 |          17 |          1 |
| J-08 Fechamento / espelho de ponto                 |       17 |          13 |          3 |
| J-09 Solicitação e aprovação de férias             |       20 |          12 |          1 |
| J-10 Rescisão e pagamento de desligamento          |       23 |          16 |          2 |
| J-11 Envio eSocial                                 |       16 |           8 |          0 |
| J-12 Assinatura de contrato pelo candidato         |       17 |           8 |          0 |
| J-13 Ciência de medida disciplinar                 |       15 |          10 |          0 |
| J-14 Troca de empresa ativa (multi-tenant)         |       19 |          17 |          3 |

**J-01 — Login por senha + lockout** · veredito: **integrada**
`LoginPage.handleSubmit (src/pages/LoginPage.tsx:93) -> AuthContext.signIn (src/contexts/AuthContext.tsx:207) -> POST {FUNCTIONS_BASE}/auth-login (src/contexts/AuthContext.tsx:224) -> supabase/functions/auth-login/index.ts:41 -> _shared/rateLimit.checkRateLimit (auth-login/index.ts:63 IP, :94 e-mail) -> RPC check_account_lockout (auth-login/index.ts:101) -> authClient.auth.signInWithPassword (auth-login/index.ts:146) -> RPC record_login_attempt (auth-login/index.ts:153) -> tabela public.login_attempts -> supabase.auth.setSession (AuthContext.tsx:255) -> mfa.getAuthenticatorAssuranceLevel (AuthContext.tsx:262) -> ProtectedRoute MfaGate (src/components/ProtectedRoute.tsx:22,32)`
Ressalva do próprio código (`AuthContext.tsx:208-213`): o endpoint nativo do Supabase Auth continua
acessível, logo lockout e rate limit são contornáveis chamando o Auth direto — depende de configuração
externa, não verificável aqui.

**J-02 — Login gov.br** · veredito: **funcional no login; o modo "vincular" é inalcançável**
`LoginPage.handleGovBrSignIn (src/pages/LoginPage.tsx:69) -> supabase.functions.invoke('auth-gov-br',{action:'get_auth_url'}) -> supabase/functions/auth-gov-br/index.ts:123-144 (grava govbr_auth_state) -> redirect para GOVBR_AUTH_URL -> AuthCallbackPage (src/pages/AuthCallbackPage.tsx:14-22) -> auth-gov-br action='callback' (index.ts:147) -> safeFetch GOVBR_TOKEN_URL (index.ts:174) -> GOVBR_USERINFO_URL (index.ts:190) -> resolverLogin/validarVinculo (index.ts:233,246) -> auth.admin.generateLink magiclink (index.ts:270) -> supabase.auth.verifyOtp no front (AuthCallbackPage.tsx:29)`
Faltam: o `mode:'link'` (`index.ts:246-251`) exige sessão ativa, mas o único botão gov.br está em
`/login` e não há chamada a `auth-gov-br` em `PerfilPage`/`ConfiguracoesPage`/`settings/*` — a tela que a
mensagem de erro manda usar não existe; e `nivel` é só registrado, com default `'Bronze'` (`index.ts:209`),
sem mínimo de confiabilidade para emitir a sessão.

**J-03 — Admissão de funcionário e portal público `/contratacao`** · veredito: **integrada com 3 lacunas**
`ContratacaoPage (src/pages/ContratacaoPage.tsx:51) -> RPC get_admissao_por_token (ContratacaoPage.tsx:80) -> RPCs admissao_salvar_dados / admissao_marcar_documentos / admissao_assinar_contrato (ContratacaoPage.tsx:123,146,163) -> upload: supabase.functions.invoke('admissao-publica') (ContratacaoPage.tsx:202) -> supabase/functions/admissao-publica/index.ts:27 -> enforceOrigin+verifyCsrf (index.ts:29-32) -> rate limit por IP (index.ts:43) -> SELECT admissao_tokens por token em claro (index.ts:74) -> storage.from('documentos').upload('admissao_<id>/...') (index.ts:86) -> RPC admissao_registrar_documento (index.ts:97); lado interno: AdmissoesPage/useAdmissoes -> admissaoService -> enviar-email-admissao`
Lacunas: (a) o colaborador criado na conclusão não tem `user_id` nem usuário de login (§3.5);
(b) a validação de documento pelo RH roda com `isAdmin` **fixo em `true`** (`DetalhesAdmissaoDialog.tsx:612`);
(c) `ETAPA_FLUXO` tem 8 etapas (`admissoesComum.ts:95-103`), incluindo `esocial`, cujo envio real não existe (J-11).

**J-04 — Cálculo de folha** · veredito: **integrada**
`FolhaPage/CalculoFolhaWizard -> useCalculoFolha -> supabase.functions.invoke('calcular-folha') -> supabase/functions/calcular-folha/index.ts:60 verifyCsrf -> getUser (index.ts:77) -> validateRequest(calcularFolhaSchema) (index.ts:82) -> rate limit calc-folha 20/min (index.ts:98) -> requireRh (index.ts:109) -> beginIdempotency (index.ts:114) -> guarda BLOCKED_STATUSES (index.ts:154-193) -> leitura paginada de colaboradores (index.ts:199,253) -> _shared/inss.ts + _shared/irrf.ts (index.ts:537,540) -> UPDATE/INSERT folhas_pagamento com lock otimista (index.ts:587-628) -> upsert folha_itens onConflict folha_id,colaborador_id (index.ts:657) -> gatilho fn_sync_holerite_from_folha_item (supabase/migrations/20261012120000_holerites_espelho_folha_itens.sql:105-186) -> tabela holerites -> audit_log (index.ts:673)`
Observação: `calcular-folha` **não** chama `requireAal2`, ao contrário de `fechar-folha`, `reabrir-folha`,
`cnab-remessa`, `pix-lote`, `enviar-esocial`, `exportacao`, `backup`, `criptografia` e `upload-certificado`.

**J-05 — Fechamento e reabertura de folha** · veredito: **fechamento integrado; reabertura sem UI**
`FolhaPage -> folhaPagamentoService.fecharFolha (src/services/folhaPagamentoService.ts:175) -> validadorFolha.validarFolha (:177) -> SELECT version/empresa_id/status (:190) -> supabase.functions.invoke('fechar-folha') -> supabase/functions/fechar-folha/index.ts:46 -> handlePreflight/enforceOrigin (:47-48) -> verifyCsrf (:56) -> getUser (:67) -> requireAal2 (:68) -> validateRequest strict (:75) -> rate limit 5/min (:85) -> requireRh (:94) -> SELECT folhas_pagamento (:99) -> verifyFolhaIntegrity (:123 -> _shared/folhaIntegrity.ts:51) -> beginIdempotency (:142) -> UPDATE ... WHERE version=X AND status IN (aberta,calculada) (:157-169) -> audit_log PAYROLL_CLOSE (:211); reabertura: supabase/functions/reabrir-folha/index.ts:56 -> mesmas guardas + ESOCIAL_LOCK (:127) + AUDIT_WINDOW_LOCK 90d (:144) -> UPDATE status='aberta' (:186-199) -> audit_log PAYROLL_REOPEN (:231)`
Confirmado: `folhaPagamentoService.reabrirFolha` (`:244-270`) e a edge `reabrir-folha` **não têm nenhum
chamador na UI** (`grep -rn "reabrirFolha" src` fora de testes só devolve a definição) — a reabertura, com
a regra de `ESOCIAL_LOCK`, só é alcançável por chamada direta à API.

**J-06 — Emissão e distribuição de holerite** · veredito: **parcial**
`HoleritesPage -> folhaPagamentoService.gerarDadosHolerite (src/services/folhaPagamentoService.ts:42) le folha_itens + holerites -> assinarHolerite upsert holerites (:135) -> gatilho enforce_holerite_signed_hash; emissao server-side: supabase/functions/gerar-holerite/index.ts:11 -> verifyCsrf (:16) -> getUser (:32) -> requireSelfOrRh (:66) -> rate limit 30/min (:69) -> audit_log VISUALIZACAO (:74) -> calculo proprio INSS/IRRF (:110-113) -> resposta JSON; distribuicao: supabase/functions/distribuir-holerites/index.ts:25 -> requireRh (:81) -> SELECT holerites (:86) -> dedupe em holerite_distribuicoes (:95) -> beginIdempotency (:134) -> notificacoes/e-mail/WhatsApp; leitura pelo colaborador: src/pages/PortalPage.tsx:73 + policy holerites_self_read (migration 20261012120000:188-196)`
Lacunas: a edge `gerar-holerite` existe, está exposta em `edgeFunctionsService.gerarHolerite:322-323` e
**não tem chamador**; a listagem lê `folha_itens`, não `holerites` (`HoleritesPage.tsx:39-57`); os totais
financeiros de `holerites` "continuam sem ser populados por nenhum fluxo"
(`folhaPagamentoService.ts:125-133`), o que é justamente o que `fechar-folha` compara.

**J-07 — Marcação de ponto (app, offline e coletor REP)** · veredito: **parcial**
`App: PontoPage/PontoClockRegister (src/components/ponto/PontoClockRegister.tsx:308) -> usePontoOffline.addOffline (src/hooks/usePontoOffline.ts:29) -> pontoOfflineService.queueRegistro (localStorage cifrado + fotos em IndexedDB) -> sync (usePontoOffline.ts:60) -> pontoOfflineService.syncOfflineQueue (src/services/pontoOfflineService.ts:139) -> invoke('processar-ponto-offline') -> supabase/functions/processar-ponto-offline/index.ts:35 -> verifyCsrf (:45) -> getUser (:65) -> derivacao de tenant por colaborador (:113-150) -> HMAC opcional PONTO_HASH_SECRET (:170-208) -> dedupe por (colaborador,data,hora,tipo) (:213-228) -> INSERT batidas_ponto (:253-292) -> gatilho enforce_batida_ponto_hash; Coletor REP: POST /ingest-ponto-rep com x-coletor-token -> supabase/functions/ingest-ponto-rep/index.ts:44 -> sha256 token_hash (:62-67) -> upsert ponto_rep_* (:84-225) -> RPC ponto_rep_processar_dias (:230) -> batidas_ponto origem 'relogio'`
Lacunas: **nenhuma tabela `ponto_rep_*` existe na medição de 21/11** (as migrations que as criam são de
21/11 21:00 em diante, posteriores à medição) → aplicação não provada; `exigir_pin_quiosque` nasce `false`
(`20260924160000:10,16`), logo por padrão **a matrícula sozinha registra o ponto**, contrariando o
comentário `PontoKioskPage.tsx:51`, e o único lugar que liga a flag está em `/configuracoes` (bloqueada
pelo impasse de MFA); o autoatendimento depende de `sou_o_colaborador` (§3.5).

**J-08 — Fechamento / espelho de ponto** · veredito: **parcial**
`PontoPage -> AssinarEspelhoDialog (src/components/ponto/AssinarEspelhoDialog.tsx:60) -> RPC assinar_espelho_ponto (supabase/baseline/20260831_canonical/canonical_schema.sql:~985) -> gerar_canonical_espelho_ponto -> SHA-256 -> INSERT ponto_espelhos_assinados (canonical_schema.sql:1019) -> verificacao: RPC verificar_espelho_ponto (canonical_schema.sql:10501) -> AFD/AEJ: GerarAFDDialog/GerarAEJDialog -> supabase/functions/gerar-afd e gerar-aej; importacao AFDT: ImportarAFDTDialog -> supabase/functions/parse-afdt`
Lacunas: `batidasPontoService.fecharPeriodo` grava em `periodos_ponto`, calendário **global sem
`empresa_id`** — o próprio código diz que "um registro 'fechado' vale para todas as empresas"
(`batidasPontoService.ts:97-102`) —, é `INSERT` puro sem dedupe, e **não existe reabertura de período**;
a policy de `ponto_espelhos_assinados` compara `auth.uid() = colaborador_id` (`20260513194306:33`), isto é,
está **morta**: o titular não lê o próprio espelho.

**J-09 — Solicitação e aprovação de férias** · veredito: **parcial — o colaborador não solicita**
`FeriasPage/FeriasProgramacaoPage -> useFerias/useFeriasAprovacao -> feriasService (src/services/feriasService.ts) -> BaseService.getQuery = supabase.from('ferias') (src/services/baseService.ts:63) -> proxy external-db-bridge (src/integrations/supabase/client.ts:45 'Toda I/O de dados vai pela bridge') -> supabase/functions/external-db-bridge/index.ts:560 cliente com o JWT do chamador -> tenant scope (index.ts:583-600) -> UPDATE public.ferias -> gatilhos trg_ferias_status_transition (supabase/migrations/20260713124342:43) e ferias_bloquear_aprovacao_rh_sem_rh (supabase/migrations/20261119140000:40) -> calculo: supabase.functions.invoke('calcular-ferias') -> supabase/functions/calcular-ferias/index.ts:66 -> requireRh (:121) -> UPDATE ferias com os valores (:190-205); cron fn_atualizar_status_ferias_diario (supabase/migrations/20261013140000:8)`
Lacunas: **não existe solicitação pelo colaborador** — nenhuma policy de `INSERT` para o próprio
colaborador em `ferias` (só `ferias_rh_manage`), e a UI só oferece o atalho a admin/RH; o colaborador vê a
tela (rota só protegida) e a escrita é recusada pela RLS. `rejeitar` grava apenas `status='rejeitada'`,
sem motivo (`feriasService.ts:259-262`).

**J-10 — Rescisão e pagamento de desligamento** · veredito: **para na homologação**
`DesligamentosPage/CalculadoraRescisaoPage -> rescisaoService.calcularESalvar (src/services/rescisaoService.ts:109) -> validarTransicao (:80) -> INSERT verbas_rescisorias (:42) + UPDATE desligamentos status='calculado', etapa='homologacao' (:192-199) -> rescisaoService.homologar (:229) -> upsert homologacoes_rescisao (:250) + UPDATE desligamentos (:280-290) -> assinarDigitalmente -> RPC assinar_desligamento (:348) -> processarPagamento (:370) -> supabase.functions.invoke('pagar-desligamento') -> supabase/functions/pagar-desligamento/index.ts:33 -> verifyCsrf (:41) -> getUser (:58) -> requireRh (:69) -> rate limit 10/min (:73) -> RPC pagar_desligamento (supabase/migrations/20261028220000_pagar_desligamento_transacional.sql:32) -> UPDATE desligamentos + colaboradores + audit_log; edge de calculo: supabase/functions/calcular-rescisao/index.ts`
Confirmado por `grep` em todo `src/`: `rescisaoService.processarPagamento` (`:371-405`) e
`rescisaoService.assinarDigitalmente` (`:343-360`) **não têm nenhum chamador** fora de testes — o fluxo de
6 etapas pára na homologação; assinatura digital e pagamento só por chamada direta à API.

**J-11 — Envio eSocial** · veredito: **não transmite (por desenho)**
`ESocialPage -> useESocial -> esocialService -> supabase.functions.invoke('enviar-esocial') -> supabase/functions/enviar-esocial/index.ts:60 -> verifyCsrf (:68) -> getUser -> requireAal2 (:86) -> requireRh (:112) -> guardas de status (:128,:138) -> gate de producao 503 (:145-155) -> beginIdempotency (:162) -> assinarXmlSandboxNaoHomologado (:194) -> protocolo SANDBOX-PRT-* (:201) -> INSERT esocial_transmissao_logs (:207) -> UPDATE esocial_eventos status='simulado' (:221) -> audit_log (:253)`
Sem cliente SOAP e sem assinatura ICP-Brasil; só `S-1000` e `S-2200` têm XML modelado (o resto cai em
`<dados><![CDATA[{json}]]></dados>`, `:328-331`). `esocial_eventos` = **0 linhas** medidas. A UI é honesta
(toasts "Simulação…"). Inconsistência interna: o `audit_log` grava `success: false` (`:243`) enquanto a
resposta HTTP devolve `success: true`.

**J-12 — Assinatura de contrato pelo candidato** · veredito: **entrega do link é manual**
`Geracao: ContratosGeradosPage -> RPC contrato_gerar_token_assinatura (supabase/migrations/20260912204000_p1_admission_esocial_claim.sql:390-414; versao antiga em 20260723145602:140-166) -> contrato_assinatura_tokens (token_hash sha256, cpf_esperado, expira_em <= 30d); Assinatura: AssinarContratoPage (src/pages/AssinarContratoPage.tsx:36 token na URL) -> RPC contrato_consultar_por_token (:79) -> RPC contrato_preview_url_por_token (:54) -> RPC contrato_assinar_por_token (:114 -> supabase/migrations/20261005160000_wave7_audit_fixes.sql:~275 FOR UPDATE, usado_em, expira_em, cpf_esperado, hash de assinatura) -> UPDATE contratos_gerados status='assinado'; verificacao publica: VerificarContratoPage -> RPC contrato_verificar_autenticidade_v2`
Lacuna: nenhum envio automático — `gerarTokenAssinatura` é chamado sem `email`
(`ContratosGeradosPage.tsx:195`) e o link só é **copiado para a área de transferência** (`:194-197`);
revogar/estender token existe, mas em **outra** tela (`/configuracoes/contratos-templates`), enquanto a
tela que gera o link exibe os rótulos `token_revogado`/`token_expiracao_estendida` sem ação correspondente.

**J-13 — Ciência de medida disciplinar** · veredito: **integrada**
`Emissao: MedidasDisciplinaresPage -> medidasDisciplinaresService -> supabase/functions/gerar-medida-disciplinar-pdf -> bucket medidas-disciplinares; token: medidas_ciencia_tokens (token_hash, used_at, expires_at); Ciencia: CienciaMedidaPage (src/pages/CienciaMedidaPage.tsx:83 token na URL) -> RPC medida_consultar_por_token (:107) -> RPC medida_registrar_ciencia_publica (:145 -> supabase/migrations/20260728205814:...:172 check_ciencia_rate_limit, :178 SELECT ... WHERE token_hash AND used_at IS NULL AND expires_at > now() FOR UPDATE, :194 UPDATE token, :204 UPDATE medidas_disciplinares, :213 INSERT workflow_log, :223 INSERT notificacoes)`
`medida_gerar_link_ciencia` exige `has_role(admin|rh)` **e** vínculo em `user_empresas`
(`20260728205814:59-61,72-73`); `medidas_ciencia_tokens` tem RLS e **0 policies**, coerente com acesso
exclusivo por SECURITY DEFINER. Sem passo faltante identificado.

**J-14 — Troca de empresa ativa (multi-tenant)** · veredito: **caminho feliz correto, 2 brechas**
`Seletor no layout -> EmpresaContext.setEmpresaAtual (src/contexts/EmpresaContext.tsx:27) -> useEmpresas.trocarEmpresa (src/hooks/useEmpresas.ts:346) -> useEmpraStore persist 'empresa-storage' no localStorage (src/hooks/useEmpresas.ts:86-98) -> queryClient.invalidateQueries por denylist (useEmpresas.ts:354-356 + GLOBAL_QUERY_KEYS :104-121) -> cada hook refaz a consulta com o novo empresa_id -> external-db-bridge tenant scope (supabase/functions/external-db-bridge/index.ts:583-600) -> RLS por empresa_id nas tabelas`
Brechas medidas (`inv-estado-global.md` §4): mudar o **modo** ('empresa_unica' ↔ 'consolidado') **não
invalida nada** — `setModo` só grava no store, nenhuma `queryKey` inclui `modo`, e o botão "Grupo"
(`EmpresaSwitcher.tsx:117`) chama `setModo` isolado; e a store é exportada e consumida direto por 3
componentes, logo qualquer componente futuro pode trocar a empresa sem invalidar.
Relacionado: existem **dois `QueryClient`** no app — o montado (`providers/QueryProvider.tsx:12`) e um
órfão de módulo (`src/lib/queryClient.ts:3`), e é o **órfão** que o `signOut()` limpa
(`AuthContext.tsx:328`), junto com `useSessionTimeout.ts:81` e `useSecurityMonitor.ts:23`.

---

## 5. Regras de negócio

Fonte: `inv-regras-negocio.md` (camada 11/14). Mapa completo regra a regra lá; aqui o inventário com
**onde está implementada** e **onde deveria estar e não está**.

### 5.1 Onde as regras moram

| Camada                             | Arquivos                                                               | Papel real                                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Motor fiscal (front)               | `src/calculators/impostos.ts`, `src/calculators/tabelas.ts`            | INSS/IRRF/FGTS year-aware; **fonte canônica declarada**                                       |
| Motor fiscal (edge)                | `supabase/functions/_shared/inss.ts`, `_shared/irrf.ts`                | espelho manual year-aware, fail-closed para ano sem tabela                                    |
| **3ª e 4ª implementações de IRRF** | `calcular-ferias/index.ts:20-42`, `calcular-13-salario/index.ts:49-61` | tabelas **2025 hardcoded**, divergem das duas acima                                           |
| Motor de folha (front)             | `src/utils/folhaCalc.ts` + `src/services/folha/calculoLoteService.ts`  | cálculo em lote **no navegador**, grava `folha_itens`                                         |
| Motor de folha (edge)              | `supabase/functions/calcular-folha/index.ts`                           | cálculo autoritativo, grava `folhas_pagamento` + `folha_itens`                                |
| Motor de rescisão (front)          | `src/utils/rescisaoCalc.ts` (`calcularRescisaoCore`)                   | **o único que persiste** (via `rescisaoService.ts`)                                           |
| Motor de rescisão (edge)           | `supabase/functions/calcular-rescisao/motor.ts` (285 l.)               | porte 1:1; **não persiste nada** (só `audit_log`)                                             |
| Shim legado                        | `src/calculators/rescisao.ts`                                          | `@deprecated`; delega ao motor único + funções mortas                                         |
| Banco                              | `supabase/migrations/*.sql`                                            | **nenhuma função de INSS/IRRF/FGTS**; só CHECKs de domínio e triggers de estado/imutabilidade |

### 5.2 Regras encontradas e onde estão implementadas

Tributos e encargos:

| Regra                                                                | Front                                            | Edge                                                                                 | Banco                            | Batem?                                         |
| -------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------- | ---------------------------------------------- |
| INSS progressivo por faixa (BigInt, trunc 2ª casa, IN RFB 2110/2022) | `impostos.ts:23-50`                              | `_shared/inss.ts:47-69`                                                              | —                                | **sim** (base 1.700,50/2026 → 128,73 nos dois) |
| Faixas INSS 2026 e 2025                                              | `tabelas.ts:5-12,17-24`                          | `_shared/inss.ts:10-27`                                                              | —                                | **sim**, valor a valor                         |
| Ano sem tabela INSS homologada                                       | cai na tabela mais próxima (`impostos.ts:26-30`) | **lança erro** (`_shared/inss.ts:38-40`)                                             | —                                | **não** (divergência deliberada e documentada) |
| IRRF progressivo + desconto simplificado                             | `impostos.ts:52-111`                             | `_shared/irrf.ts:46-83`                                                              | —                                | **sim**                                        |
| Tabela IRRF 2026 + redução da Lei 15.270/2025                        | `tabelas.ts:41-62`; `impostos.ts:100-108`        | `_shared/irrf.ts:16-27,74-81`                                                        | —                                | **sim**                                        |
| **IRRF de férias**                                                   | `beneficios.ts:59` (2026 + redução)              | `calcular-ferias/index.ts:23-42` (**tabela 2025, simplificado 564,80, sem redução**) | —                                | **NÃO** — até **R$ 133,83** de diferença       |
| **IRRF de 13º**                                                      | `beneficios.ts:40` (2026 + redução)              | `calcular-13-salario/index.ts:49-61` (**2025 e base já líquida de INSS**)            | —                                | **NÃO** — até **R$ 222,31**                    |
| Dedução por dependente R$ 189,59                                     | `tabelas.ts:65`                                  | `_shared/irrf.ts:39`; `calcular-13-salario:50`                                       | seed `parametros_fiscais` (2024) | sim nos três (3 cópias)                        |
| Pensão alimentícia isenta de IRRF (Lei 7.713/88)                     | `impostos.ts:57,61`                              | sem flag equivalente                                                                 | —                                | parcial                                        |
| FGTS 8% (trunc 2ª casa)                                              | `impostos.ts:113-117`                            | `calcular-folha:541`                                                                 | —                                | sim                                            |
| **FGTS do 13º**                                                      | `beneficios.ts:33,41`                            | **`calcular-13-salario` não calcula**                                                | —                                | **falta na edge**                              |
| Encargos patronais de provisão (regime-aware)                        | `tabelas.ts:99-118` (36,8% / 8% / 31%)           | `calcular-provisoes:25-53` (28,8/0/23 + FGTS 8% em coluna)                           | —                                | **sim**                                        |
| INSS patronal 20% / RAT 3% / Terceiros 5,8%                          | `tabelas.ts:82-87`                               | `calcular-provisoes:26-28`                                                           | —                                | sim                                            |

Verbas trabalhistas (extrato; tabela completa em `inv-regras-negocio.md` §1.2):

| Regra                                                                                                                                                                                                       | Onde está                                                                                                                      | Observação                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Horas extras 50% / 100%                                                                                                                                                                                     | `trabalhista-base.ts:10-20`, `beneficios.ts:75-89`, `folhaCalc.ts:122-128`; edge `calcular-folha:443-444`                      | valores batem                                                                  |
| HE 100% só em DSR/feriado/folga                                                                                                                                                                             | edge `processar-ponto/logica.ts:140-143`                                                                                       | dias úteis sempre 50%                                                          |
| Adicional noturno 20%                                                                                                                                                                                       | **duas fórmulas no front**: `beneficios.ts:97-105` (sem hora reduzida) × `folhaCalc.ts:135-141` (×60/52,5); edge usa a segunda | divergência de **14,3%**; a função de `beneficios.ts` não tem call site        |
| Janela noturna 22h–05h                                                                                                                                                                                      | `processar-ponto/logica.ts:6-26`                                                                                               | só apuração de minutos                                                         |
| DSR sobre variáveis                                                                                                                                                                                         | `trabalhista-base.ts:26-29` (default 26/4); edge `calcular-folha:216-234,446-448` (domingos e feriados reais)                  | o front em lote usa os reais                                                   |
| 13º proporcional por avos                                                                                                                                                                                   | `trabalhista-base.ts:37-47`, `beneficios.ts:13-47`; edge `calcular-13-salario:142-159`                                         | o front **não deriva** avos; a edge deriva                                     |
| 1ª parcela do 13º = 50% sem INSS/IRRF                                                                                                                                                                       | `beneficios.ts:31-35`; edge `:179-181`                                                                                         | batem                                                                          |
| Férias + 1/3 constitucional                                                                                                                                                                                 | `beneficios.ts:49-73`; edge `calcular-ferias:169-185`                                                                          | batem na estrutura; divergem no IRRF e no arredondamento (`trunc2` × `round2`) |
| Abono pecuniário ≤ 10 dias (art. 143)                                                                                                                                                                       | `schemas/ferias.ts:20`; `utils/calculoFerias.ts:29`; edge `:47,57-60`; CHECK `ferias_dias_abono_clt`                           | **três camadas — correto**                                                     |
| Art. 130 — dias de direito por faltas (30/24/18/12/0)                                                                                                                                                       | **banco**: `calcular_dias_direito_ferias()` + trigger (`20260722195737:1-54`); edge lê `periodos_aquisitivos.dias_direito`     | o front não replica                                                            |
| Perda do direito > 32 faltas                                                                                                                                                                                | **só banco** (`20260722195821:39-42`)                                                                                          |                                                                                |
| Salário-família (teto 1.980,38 / R$ 67,54)                                                                                                                                                                  | `tabelas.ts:68-69`, `beneficios.ts:140-143`, `calculoLoteService.ts:392-404`; edge `calcular-folha:28-29,461-469`              | valores batem, **mas entra na base de INSS/IRRF/FGTS** (§5.3)                  |
| Desconto de VT ≤ 6%                                                                                                                                                                                         | `beneficios.ts:117-120`, `calculoLoteService.ts:322-324`; edge `:483,494`                                                      | sem CHECK no banco                                                             |
| Coparticipação VA/VR 20%                                                                                                                                                                                    | `beneficios.ts:122-130`; edge `:500`                                                                                           | `VA_VR_MAX_DESCONTO_PAT` só na função morta                                    |
| Banco de horas (crédito/débito)                                                                                                                                                                             | edge `processar-ponto:386-392`; CHECK `tipo IN ('credito','debito')`                                                           | a edge é a implementação viva                                                  |
| Margem consignável 35%                                                                                                                                                                                      | `rescisao.ts:155-160` (sobre **líquido** + 5% cartão) × edge `emprestimo-consignado:16,140-146` (sobre **base**, sem cartão)   | **bases diferentes**; a edge é a que bloqueia                                  |
| Adiantamento salarial ≤ 40%                                                                                                                                                                                 | **só edge**, e **parametrizável** (`parametros_sistema.ADIANTAMENTO_PCT_MAX`, `adiantamento-salarial:92-111`)                  | único parâmetro de regra fora do código — bom padrão                           |
| Limite total de descontos (70% do bruto)                                                                                                                                                                    | **só no navegador** (`validadorFolha.ts:67-75`, alerta)                                                                        | §5.4                                                                           |
| Insalubridade 10/20/40%, periculosidade 30%, sobreaviso 1/3, prontidão 2/3, adicional de transferência 25%, salário-maternidade 120 dias, auxílio-doença 91%, PLR, seguro-desemprego, multa FGTS, provisões | implementadas em `src/calculators/*`                                                                                           | **0 call sites** — ver §5.5                                                    |

Rescisão: `src/utils/rescisaoCalc.ts` ↔ `calcular-rescisao/motor.ts` é porte linha a linha com **valores
idênticos** em 19 regras verificadas (saldo de salário art. 4º; aviso prévio 30 + 3/ano com teto 90 —
Lei 12.506/2011; avos com fração ≥ 15 dias art. 146; projeção do aviso indenizado OJ 82 SDI-I; desconto do
aviso não cumprido art. 487 §2º; justa causa; culpa recíproca 50% Súmula 14 TST; 1/3 sobre proporcionais e
vencidas; arts. 479/480; FGTS da rescisão; multa FGTS 40%/20% fora do líquido (GRRF); multa art. 477 §8º;
INSS/IRRF separados; saldo devedor; saque do FGTS 80/0/100%; seguro-desemprego).

Validações de identificadores e máquinas de estado: 6 entidades com estado (`folhas_pagamento`, `ferias`,
`desligamentos`, `admissoes`, `registros_ponto`, e o grupo faltas/ajuste/ciclos/PDIs/pesquisas/vagas);
tabela de transições válidas e inválidas em `inv-regras-negocio.md` §1.5.

### 5.3 Divergências numéricas medidas

| #   | Divergência                                                                                                                              | Medida                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | IRRF de férias: edge usa tabela 2025 em competência 2026 **e é quem persiste** (`calcular-ferias:189-206` grava `ferias.descontos_irrf`) | salário 3.000 → front 0,00 × edge **133,83**; 5.000 → 631,54 × 735,25; 8.000 → 1.752,88 × 1.765,60                                                                                                                                   |
| 2   | IRRF de 13º: tabela 2025 **e base já líquida de INSS** (`:185,191`)                                                                      | 5.000 → front 0,00 × edge **222,31**; 8.000 → 1.037,86 × 895,26 (**erra nos dois sentidos**)                                                                                                                                         |
| 3   | Adicional noturno: duas fórmulas no front                                                                                                | salário 3.000, 220 h, 20 h noturnas → 54,54 × 62,34 (**14,3%**)                                                                                                                                                                      |
| 4   | Salário-família entra na base de INSS/IRRF/FGTS (`calcular-folha:461-469` lança como provento `'1010'`; `:532-541` tributa tudo)         | `src/constants/rubricas.ts:25` declara `incide_inss/irrf/fgts: false` — **e com o código `'1007'`, não `'1010'`**. Os flags **não são lidos por nenhum calculador** (único consumidor é o CRUD de tela `RubricasDialog.tsx:108-154`) |
| 5   | Encargos de provisão 36,37% (`rescisao.ts:115,122`) × canônico 36,8% (`tabelas.ts:99-103`)                                               | 0,43 p.p.; ambas as funções estão mortas — a provisão viva é a edge, que confere                                                                                                                                                     |
| 6   | Margem consignável sobre líquido × sobre base                                                                                            | ver §5.2                                                                                                                                                                                                                             |

### 5.4 Onde a regra deveria estar e não está

| Regra                                                               | Onde está hoje                                                                                                                   | Onde falta                                                                                        | Risco                                                                                        |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **DV de CPF** no cadastro de colaborador                            | nenhum caminho do formulário (`schemas/colaborador.ts:7` = `min(11)`)                                                            | front **e** banco (`chk_colaboradores_cpf_formato` só mede comprimento, e é `NOT VALID`)          | eSocial rejeita o S-2200 depois                                                              |
| CPF `111.111.111-11`                                                | `hooks/validators.ts:31-67` **aprova**; `utils/importacao/validators.ts:9` rejeita                                               | unificar                                                                                          | a importação por planilha é **mais estrita** que o formulário                                |
| **DV de CNPJ**                                                      | `hooks/validators.ts:81-84` se declara "validação simplificada" (só comprimento e repetição); `schemas/common.ts:38-40` só regex | front e banco                                                                                     | —                                                                                            |
| **PIS/PASEP mod 11**                                                | **lugar nenhum** (`gerar-afd:142-143` e `gerar-aej:139-140` só contam 11 dígitos)                                                | front, edge e banco                                                                               | AFD/AEJ e eSocial com PIS inválido                                                           |
| Idade mínima 14/16 anos (CF/88 art. 7º XXXIII)                      | só `schemas/esocial/naoPeriodicosValidators.ts:114-126`, e 14–16 é **warning**                                                   | `colaboradores`/`admissoes` (sem CHECK nem trigger); `admissaoSchema` não pede nascimento         | admissão de menor passa                                                                      |
| **Limite de 2h de HE/dia (art. 59 §2º)**                            | **lugar nenhum**                                                                                                                 | apuração (`processar-ponto/logica.ts:145-150`) e folha                                            | horas ilimitadas a 50%                                                                       |
| **Interjornada 11h (art. 66)**                                      | contador de dashboard (`GestaoPontoAnalytics.tsx:119-124`)                                                                       | apuração e banco                                                                                  | **nunca bloqueia**                                                                           |
| Intrajornada (art. 71)                                              | `processar-ponto:37,62,137-143` só desconta o intervalo previsto                                                                 | —                                                                                                 | sem indenização de intervalo suprimido                                                       |
| Teto de 30 dias por período aquisitivo                              | `regrasSolicitacaoFerias.ts:50-52` (navegador)                                                                                   | `validar_split_ferias` soma `v_total_dias` (`20260722195902:28,38`) e **não testa**               | 14+14+14 = **42 dias** passa no banco                                                        |
| Split de férias quando `periodo_aquisitivo_id` é nulo               | —                                                                                                                                | `validar_split_ferias:24-26` retorna `true`                                                       | bypass trivial do art. 134 §1º (o campo é opcional no schema)                                |
| Abono ≤ 1/3 do direito                                              | `regrasSolicitacaoFerias.ts:53-56`                                                                                               | edge e banco                                                                                      | só no navegador                                                                              |
| Aviso de férias 30 dias (art. 135)                                  | `regrasSolicitacaoFerias.ts:77-83`, **não bloqueante**                                                                           | —                                                                                                 | só aviso                                                                                     |
| Período concessivo / férias em dobra (art. 137)                     | **só banco** (`20260722200030:6-27`, `20260722200247:50-70`)                                                                     | front e edge                                                                                      | flag `em_dobra` sem pagamento em dobro                                                       |
| Limite legal de descontos (art. 462) e líquido ≤ 0 e bruto < mínimo | `validadorFolha.ts:55-140`, aplicado em `folhaPagamentoService.ts:184-189` (recusa fechar)                                       | **a edge `fechar-folha` não executa nenhuma dessas regras** — valida só holerites × `folha_itens` | quem chamar a edge direto (ou o gateway) fecha folha com líquido negativo ou desconto de 95% |
| Transições de `folhas_pagamento.status`                             | 3 edge functions                                                                                                                 | **nenhum trigger no banco** (contraste: `ferias`, `desligamentos`, `faltas`, `vagas` têm)         | `paga → calculada` e qualquer escrita por bridge/SQL                                         |
| Transições de `admissoes.etapa`                                     | **só TypeScript** (`admissaoService.ts:67,141-146`)                                                                              | banco                                                                                             | pular etapas de documentos/exame/contrato                                                    |
| Domínio de `registros_ponto.status`                                 | string literal na edge (`processar-ponto:425-427`)                                                                               | CHECK no banco (a coluna não tem)                                                                 | valor arbitrário                                                                             |
| FGTS do 13º                                                         | `beneficios.ts:33,41` (morto)                                                                                                    | `calcular-13-salario` não devolve FGTS                                                            | guia de FGTS do 13º sem base                                                                 |
| Competência com tabela homologada                                   | `holeriteSchema` exige 2025/2026 (`common.ts:44-50`)                                                                             | `calcularFolhaSchema` (`common.ts:52-55`) **não restringe o ano**                                 | 2027 passa no Zod e estoura em `_shared/inss.ts:38` como HTTP 500 genérico                   |

### 5.5 Tabelas de parâmetro e calculadores mortos

- **`parametros_fiscais` é tabela de alíquotas morta com dados de 2024** (`20251216165741:167-186` semeia
  INSS com teto 7.786,02 e `salario_minimo = 1412,00`). Medição: `citada_no_banco: false`,
  `uso_no_codigo: {edges: 0, src: 0}`. Todas as alíquotas estão hardcoded em TypeScript. Ainda assim a
  tabela é exposta na allowlist de cache (`cache/index.ts:47`) e no catálogo do gateway
  (`tableCatalog.ts:62`), com policy de `SELECT` para `authenticated` sem `empresa_id`.
- **16 calculadores com 0 call sites** fora de `src/calculators/**` e `__tests__`:
  `calcularInsalubridade`, `calcularPericulosidade`, `calcularAdicionalNoturno`, `calcularDecimo13`,
  `calcularSalarioFamilia`, `calcularDescontoVT`, `calcularMargemConsignado`, `calcularPLR`,
  `calcularSeguroDesemprego`, `calcularMulta477`, `calcularProvisaoFerias`, `calcularProvisao13`,
  `calcularAvisoPrevioIndenizado`, `calcularMultaFGTS`, `calcularEncargos`, `calcularValeAlimentacao`.
  Só 4 arquivos importam `@/calculators` (`calculoLoteService.ts:4`, `calculoFerias.ts:1`,
  `rescisaoCalc.ts:34-36`, `folhaCalc.ts:2-4`). Insalubridade, periculosidade, PLR, seguro-desemprego,
  multa do FGTS e provisões **não têm caminho de execução no front**.
- **Assimetria de persistência**: na folha, a edge **é** a autoridade (grava `folhas_pagamento` e
  `folha_itens` com lock otimista); na rescisão, a edge **só** calcula e audita, e quem grava
  `desligamentos` e `verbas_rescisorias` é o **navegador** (`rescisaoService.ts:197-207,35-56`) — uma
  divergência no porte manual do motor seria invisível em produção.
- **Duplicação de tabela fiscal**: INSS em 2 cópias; **IRRF em 4**, duas congeladas em 2025; motor de
  rescisão em 3 implementações; salário-família, encargos patronais, dedução por dependente e faixas do
  seguro-desemprego em 2–3 cópias cada; e 12 números mágicos de regra trabalhista embutidos nas edges
  (`inv-edge-logica.md` §2 e §3 item 23).

### 5.6 Guardas de banco que funcionam (contraponto)

`trg_ferias_validar_inicio` (art. 134 §3º — mais completo que o Zod) · `calcular_dias_direito_ferias` +
trigger (art. 130 aplicado no write) · perda do direito > 32 faltas · `trg_periodos_aquisitivos_dobra`
(art. 137) · `proibir_delete_folha_fechada` · `impedir_alteracao_folha_fechada` (versão vigente
`20261027120000:41-64` fechou a brecha da versão anterior) · rescisão paga é definitiva, **inclusive para
admin** (`20260719000000:31-34`) · pagamento exige homologação + 2 assinaturas (`:39-47`) ·
`ferias_bloquear_aprovacao_rh_sem_rh` (`20261119140000`) · 18 CHECKs CLT de domínio
(`20261011170000:19-193`, criados `NOT VALID` — valem para writes novos) · `verifyFolhaIntegrity` no
fechamento · idempotência + lock otimista em `calcular-folha`/`fechar-folha`.
Ressalva honesta: o selo de hash `enforce_folha_pagamento_hash` sela só quando o status é
`fechada/fechado/closed` — **`'paga'` não é selada** — e a transição `paga → aberta/calculada` continua
livre no banco.

---

## 6. REGISTRO DE COBERTURA

Cada tabela abaixo é o campo de cobertura declarado pelo agente da camada, somado e consolidado.
**Revisado** = código efetivamente lido (total ou em faixa dirigida). **Varredura** = coberto por
grep/parser/grafo sobre 100% dos itens, sem leitura do corpo. **Não revisado** = nem lido nem varrido
para a pergunta daquela camada. Nenhum número foi inventado: onde o relatório não dá o número, a célula
diz isso.

### Camada 1/14 — Rotas, páginas e guardas (`inv-rotas.md` §10)

| Grupo                                                                             | Total |                                                                                                  Revisado |                  Não revisado | Motivo                                                |
| --------------------------------------------------------------------------------- | ----: | --------------------------------------------------------------------------------------------------------: | ----------------------------: | ----------------------------------------------------- |
| `src/App.tsx` + as 3 guardas + `MfaGate`                                          |     5 |                                                                                     **5** (linha a linha) |                             0 | —                                                     |
| Config de menu e lógica de visibilidade do `AppSidebar`                           |     1 |                                                                                 1 (a config e `:624-632`) | o resto das 831 linhas de JSX | fora do recorte (autorização de rota)                 |
| Shell (`MainLayout`, `MobileBottomNav`)                                           |     2 |                                                                                                         2 |                             0 | —                                                     |
| Superfícies de navegação extras                                                   |     4 | 4 (amostragem dirigida: `command-palette`, `MobileQuickActions`, `user-profile-menu`, `QuickActionsGrid`) |                             0 | —                                                     |
| Rotas                                                                             |   116 |                                                     **116** (varredura + conferência da guarda uma a uma) |                             0 | —                                                     |
| Itens de menu                                                                     |    91 |                                                                          **91** (cruzamento menu × rotas) |                             0 | —                                                     |
| **Conteúdo das 110 telas**                                                        |   110 |                                                                                                         0 |                       **110** | cada tela é outra camada (componentes/hooks/services) |
| Testes de rota (`__tests__/{ProtectedRoute,AdminRoute,PermissionRoute}.test.tsx`) |     3 |                                                                                                         0 |                             3 | **não lidos nem executados**                          |
| `PageTransition`, `Header`, `Breadcrumb*`                                         |    3+ |                                                                                                         0 |                            3+ | fora do recorte                                       |
| Verificação em navegador                                                          |     — |                                                                                                     **0** |                         todas | **nenhuma rota foi aberta de fato**                   |

### Camada 2/14 — Componentes (`inv-componentes.md` §13)

| Grupo                                   |   Total |                 Revisado |                                                          Varredura |     Não revisado | Motivo                                                 |
| --------------------------------------- | ------: | -----------------------: | -----------------------------------------------------------------: | ---------------: | ------------------------------------------------------ |
| Componentes `.tsx` de produção          | **537** |      ~35 (linha a linha) | 537 (grafo de imports, `wc -l`, parser de botões, greps dirigidos) |                0 | leitura integral de 502 arquivos não cabe no orçamento |
| Módulos `.ts` de lógica em `components` |      97 | contados e dimensionados |                                                                 97 | corpo das regras | a análise da regra é a camada 11                       |
| Arquivos de teste                       | **376** |                        0 |                                       376 (contagem e agrupamento) |   376 (conteúdo) | camada 10                                              |
| Render real / verificação visual        |       — |                        0 |                                                                  0 |             tudo | **nenhuma execução de app, Playwright ou screenshot**  |
| Acessibilidade, i18n, responsividade    |       — |                        0 |                                                                  0 |             tudo | **não auditados**                                      |
| Props drilling, re-render, performance  |       — |                        0 |                                                                  0 |             tudo | **não medidos**                                        |
| `src/pages` (consumidora)               |     110 |                        0 |                                                                  0 |              110 | outra camada                                           |

### Camada 3/14 — Hooks (`inv-hooks.md` §5-§6)

| Grupo                                       |   Total |                        Revisado |                                                                                                                         Varredura | Não revisado | Motivo                                                                      |
| ------------------------------------------- | ------: | ------------------------------: | --------------------------------------------------------------------------------------------------------------------------------: | -----------: | --------------------------------------------------------------------------- |
| Hooks de origem                             | **103** |                          **48** | **103** (queryKey, `.from/.rpc/.functions.invoke`, contagem de `invalidateQueries`/`onError`/`catch`/`useEffect []`/`.subscribe`) |   55 (corpo) | varredura estruturada em vez de leitura integral                            |
| Arquivos de teste                           |     104 | 1 (`empresaQueryScope.test.ts`) |                                                                                                                                 0 |      **103** | fora do escopo desta camada                                                 |
| Hooks fora de `src/hooks`                   |      ≥1 |                               0 |                                                                                                                                 0 |           ≥1 | ex.: `dashboard/useMorningBriefing.ts` — a camada designada era `src/hooks` |
| Alvo final dos ~30 hooks que chamam service |       — |                               — |                                                                                                                                 — | tabela final | `src/services/**` é a camada 4                                              |
| Policies das tabelas escritas por `id`      |       — |                               0 |                                                                                                                                 0 |        todas | exige ler o SQL — camada 7                                                  |

### Camada 4/14 — Services e clients (`inv-services.md` §7)

| Grupo                                       |         Total |                             Revisado |                                                                                           Varredura | Não revisado | Motivo                                                       |
| ------------------------------------------- | ------------: | -----------------------------------: | --------------------------------------------------------------------------------------------------: | -----------: | ------------------------------------------------------------ |
| Módulos de service                          |       **100** |           **30** (total ou em faixa) | **100** (extração de `.from`, `.rpc`, `.storage.from`, `functions.invoke`, `handleInvoke`, `wc -l`) |  ~70 (corpo) | orçamento; a extração cobriu 100%                            |
| Módulos de `src/integrations`               |             7 | 7 (`client.ts` 449 l. integralmente) |                                                                                                   7 |            0 | —                                                            |
| Arquivos de teste de service / integrations |        98 + 4 |                                    0 |                                                                                                   0 |      **102** | camada 10                                                    |
| `src/integrations/supabase/types.ts`        | 25.509 linhas |                  40 linhas + 1 bloco |                                       **parseado programaticamente** (221 tabelas com `empresa_id`) |      o resto | arquivo gerado                                               |
| Texto das 629 policies                      |           629 |                                    0 |                                                                                                   0 |      **629** | usados só os alertas agregados de `banco.json`; é a camada 7 |
| Edge Functions por dentro                   |            68 |   6 arquivos do `external-db-bridge` |                                                                                                   0 |           62 | tratadas como nomes a cruzar; camadas 5 e 6                  |
| Realtime nos services                       |             — |   confirmado que não existe (`grep`) |                                                                                                   — |            — | —                                                            |

### Camada 5/14 — Edge Functions: auth/authz (`inv-edge-auth.md` §1)

| Grupo                                                                                                                                                                                       |  Total |                Revisado em profundidade | Classificado por grep + leitura do bloco de auth | Não revisado | Motivo                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -----: | --------------------------------------: | -----------------------------------------------: | -----------: | ------------------------------------------------------------------------------- |
| Módulos `_shared/` de segurança                                                                                                                                                             |      8 |                                   **8** |                                                — |            0 | `rateLimit.ts:120-188` (caminho RPC) e o corpo de `idempotency.ts` ficaram fora |
| Edge functions                                                                                                                                                                              | **68** | **28** (trecho relevante de auth/authz) |                                           **40** |            0 | 100% classificadas                                                              |
| `supabase/config.toml`                                                                                                                                                                      |      1 |                           1 (64 linhas) |                                                — |            0 | —                                                                               |
| `edges.json`                                                                                                                                                                                |      1 |                                       1 |                                                — |            0 | —                                                                               |
| Outros módulos `_shared` (`safe-fetch`, `ssrf-guard`, `outboundDelivery`, `sentry`, `trace`, `folhaIntegrity`, `inss`, `irrf`, `integrityHash`, `cache`, `aiProvider`, `rpc-error-logging`) |     13 |                          0 nesta camada |                                                0 |           13 | não são o eixo auth/authz (vários cobertos nas camadas 6, 11 e 13)              |
| Lógica de negócio de cada function                                                                                                                                                          |     68 |                                       0 |                                                0 |           68 | camada 6                                                                        |
| Policies RLS e funções SECDEF citadas                                                                                                                                                       |      — |                                       0 |                                                0 |        todas | camadas 7 e 8                                                                   |
| **O que está publicado em produção**                                                                                                                                                        |      — |                                       0 |                                                0 |         tudo | nenhum MCP da sessão aponta para o canônico                                     |

### Camada 6/14 — Edge Functions: lógica e robustez (`inv-edge-logica.md` §4)

| Grupo                                                                                                                                                                                                                         |  Total |                                                                                                                                                                    Revisado |                                        Não revisado | Motivo                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | --------------------------------------------------: | ---------------------------------------------------------------------------------------------- |
| Functions de negócio (mapeadas uma a uma: escrita, transacionalidade, idempotência, chamada externa, erro parcial)                                                                                                            | **27** |                                                                                                                                                                      **27** |                                                   0 | —                                                                                              |
| Functions fora da lista de negócio                                                                                                                                                                                            | **41** |                                                                                                                                                       0 (só greps pontuais) |                                                  41 | fora do recorte de lógica de negócio (várias cobertas nas camadas 5 e 13)                      |
| Corpo das RPCs em PL/pgSQL que são a parte transacional de 5 functions (`replace_monthly_provisions`, `pagar_desligamento`, `ponto_rep_processar_dias`, `next_cnab_sequencial`, `drenar_fila_limpeza_lgpd`, `run_lgpd_purge`) |      6 |                                                                                                                                                                       **0** |                                                   6 | camada de banco; **hipótese** de que sejam atômicas e idempotentes como os comentários afirmam |
| Middle das functions grandes                                                                                                                                                                                                  |      — | faixas lidas em `processar-ponto` (1-60, 440-552), `ingest-ponto-rep` (1-60, 120-230), `processar-agendamentos` (230-327), `backup-automatico` (80-180), `limpeza` (60-170) | a aritmética de minutos de `processar-ponto:60-440` | orçamento                                                                                      |
| Execução                                                                                                                                                                                                                      |      — |                                                                                                                                                                       **0** |                                                tudo | sessão somente leitura                                                                         |

### Camada 7/14 — Banco: tabelas, RLS e policies (`inv-banco-rls.md` §6)

| Grupo                                                                                 |         Total |                                                                Revisado | Varredura |                      Não revisado | Motivo                                             |
| ------------------------------------------------------------------------------------- | ------------: | ----------------------------------------------------------------------: | --------: | --------------------------------: | -------------------------------------------------- |
| Tabelas em `public`                                                                   |       **391** |                                391 (contadores e flags de `banco.json`) |       391 | corpo das policies de 356 tabelas | foco nas tabelas de risco                          |
| Tabelas com RLS e zero policy                                                         |            16 |                                          **16** (SQL e `GRANT` de cada) |        16 |                                 0 | —                                                  |
| Tabelas do alerta `empresa_id_fora_das_policies`                                      |            19 |                                          **19** (policy lida uma a uma) |        19 |                                 0 | —                                                  |
| Policies declaradas no repo                                                           | **910** vivas | extração programática de 100% dos `CREATE/DROP POLICY` dos 849 arquivos |       910 |    texto integral das 629 medidas | o repo não é fonte confiável do estado real        |
| Funções SECURITY DEFINER no caminho das tabelas de risco                              |           295 |                                                                  **12** |         0 |                               283 | varredura completa é das camadas 8 e 5             |
| RLS de `storage.objects` (buckets)                                                    |             — |                                                                       0 |         0 |                              tudo | **não auditada**                                   |
| 53 views + `mv_telemetry_dashboard`                                                   |            54 |            só `GRANT`/`security_invoker` que cruzam as tabelas de risco |         — |                             corpo | camada 8                                           |
| Grants efetivos em produção (`information_schema.table_privileges`, `pg_default_acl`) |             — |                                                                   **0** |         0 |                              tudo | `banco.json` não traz, e não há acesso ao canônico |
| Quais migrations estão aplicadas                                                      |           849 |                                                                   **0** |         0 |                               849 | **impossível**: ledger indisponível ao papel       |
| `cron.job`                                                                            |             — |                                                                       0 |         0 |                              tudo | lista não confiável para o papel                   |

### Camada 8/14 — Banco: funções, triggers, views, índices, cron (`inv-banco-objetos.md` §8)

| Grupo                                                                    |                       Total |                                                 Revisado |           Não revisado | Motivo                                                                                       |
| ------------------------------------------------------------------------ | --------------------------: | -------------------------------------------------------: | ---------------------: | -------------------------------------------------------------------------------------------- |
| Migrations `.sql`                                                        |                     **849** | **849** (parse programático) / **24** (leitura dirigida) |                      0 | —                                                                                            |
| Sidecars `.verify.sql`                                                   |                          81 |                                       81 (só existência) |      **81 (conteúdo)** | fora do escopo desta camada                                                                  |
| Funções SECDEF (última definição)                                        |                     **313** |              313 (análise estática) / **8** (corpo lido) |                      0 | —                                                                                            |
| Funções não-SECDEF                                                       |                         152 |                          152 (só pgcrypto/`search_path`) |     152 (authz/lógica) | fora do escopo                                                                               |
| Triggers                                                                 | 435 (DB) / 335 (declarados) |                                                      335 |                **100** | sem `CREATE TRIGGER` localizável — maior divergência declarado × real                        |
| Views                                                                    |   53 (DB) / 55 (declaradas) |                                                       55 |                      0 | —                                                                                            |
| Materialized views                                                       |                          16 |                                           16 (só grants) |      16 (SQL do corpo) | fora do escopo                                                                               |
| Índices (chaves tabela+colunas)                                          |                         865 |                                                      865 |                      0 | ressalva: o parser lê só o 1º grupo de parênteses — alguns `_cover` podem ser complementares |
| FKs declaradas                                                           |                         860 |                                                      860 |                      0 | —                                                                                            |
| Jobs de cron                                                             |               47 declarados |                                                       47 | **estado em produção** | `cron.job` invisível ao papel `ci_auditor`                                                   |
| Gates `audit-*.mjs` de banco                                             |                           5 |                                           5 (executados) |      **5 (resultado)** | todos saem com código 0 sem banco                                                            |
| `pg_proc`, `pg_trigger`, `pg_index`, `relacl`, `reloptions`, `proconfig` |                           — |                                                    **0** |                   tudo | sem acesso ao canônico                                                                       |
| `supabase/baseline/`, `rebaseline/`, `rollback/`, `seeds/`, `tests/`     |                           — |                                                        0 |                   tudo | podem explicar parte dos 100 triggers órfãos                                                 |

### Camada 9/14 — Infra, CI/CD, deploy e env (`inv-infra-ci.md`)

| Grupo                                                                                     |        Total |                                          Revisado | Não revisado | Motivo                                                                                        |
| ----------------------------------------------------------------------------------------- | -----------: | ------------------------------------------------: | -----------: | --------------------------------------------------------------------------------------------- |
| Workflows                                                                                 |       **21** | **21** (todos mapeados com gatilho, jobs e linha) |            0 | —                                                                                             |
| Jobs declarados                                                                           |       **41** |                                41 (classificados) |            0 | —                                                                                             |
| Contextos obrigatórios do ruleset                                                         |           10 |             10 (cruzados com o job que os produz) |            0 | —                                                                                             |
| `vercel.json`, `nginx.conf`, `Dockerfile*`, `docker-compose*`, `docker/`, `.dockerignore` |          12+ |                                       todos lidos |            0 | —                                                                                             |
| Variáveis `VITE_*`                                                                        |   22 citadas |          todas (cruzadas código × `.env.example`) |            0 | —                                                                                             |
| Segredos de Edge Function (`Deno.env.get`)                                                | **60 nomes** |                     60 (nomes e local de leitura) |  **valores** | por regra: nenhum valor foi lido ou copiado                                                   |
| Baselines e orçamentos em `scripts/`                                                      |            6 |                                                 6 |            0 | —                                                                                             |
| **Headers HTTP no deployment vivo**                                                       |            — |                                             **0** |         tudo | nenhum gate verifica a resposta real; a única checagem compara `vercel.json` com `nginx.conf` |
| **Branch protection efetiva**                                                             |            — |                                                 0 |         tudo | `settings-guard.yml:26-30` declara **NÃO VERIFICÁVEL** por falta de PAT `administration:read` |
| Deploy real na Vercel                                                                     |            — |                                                 0 |         tudo | fora do repositório; sem acesso ao painel                                                     |

### Camada 10/14 — Testes (`inv-testes.md` §6)

| Grupo                      |   Total |                                                    Revisado |                                                 Não revisado | Motivo                                                                                               |
| -------------------------- | ------: | ----------------------------------------------------------: | -----------------------------------------------------------: | ---------------------------------------------------------------------------------------------------- |
| Arquivos unitários Vitest  | **681** |                      **12** lidos + padrões grepados em 681 |                                  **669** (qualidade interna) | orçamento; a qualidade dos 669 é **não verificada**                                                  |
| Specs E2E Playwright       |      31 |                               **10** (integral ou em parte) |                                                           21 | os 21 só por contagem de `test(`/`expect(`                                                           |
| Arquivos de teste Deno     |      47 |                           **2** + `grep ignore:` nos demais |                                                           45 | as ~193 assertivas ativas **não foram avaliadas**                                                    |
| Scripts `migrations-p*.sh` |      32 |                                                       **0** |                                                           32 | **não se sabe** se o SQL que afirmam verificar corresponde às migrations reais                       |
| Execução da suíte          |       — | a suíte unitária **foi executada** na auditoria global (§7) | `test:coverage`, `test:e2e`, `migrations-p*.sh`, `deno test` | **não há número real de cobertura**, nem confirmação de que o gate de `vitest.config.ts:21-26` passa |
| Flakiness histórica        |       — |                                                           0 |                                                         tudo | exigiria ler runs do GitHub Actions                                                                  |

### Camada 11/14 — Regras de negócio (`inv-regras-negocio.md` §5)

| Grupo                                                                                                     | Total |                                                                                                                        Revisado | Não revisado | Motivo                                                                                         |
| --------------------------------------------------------------------------------------------------------- | ----: | ------------------------------------------------------------------------------------------------------------------------------: | -----------: | ---------------------------------------------------------------------------------------------- |
| `src/calculators/*.ts`                                                                                    |     8 |                                                                                                                           **8** |            0 | —                                                                                              |
| `src/constants/*.ts`                                                                                      |     4 |                                                                                                                               3 |            1 | `tooltips.ts` é texto de UI                                                                    |
| `src/schemas/**/*.ts`                                                                                     |    25 |                                                                                                                           **7** |           18 | lidos os de regra de negócio; os demais são CRUD/listagem (`tableColumns.ts` tem 4.040 linhas) |
| `src/utils/**/*.ts`                                                                                       |    36 |                                                                                                                           **8** |           28 | lidos os de cálculo/regra; o resto é PDF, máscara, upload, data                                |
| Edges `calcular-*` + `fechar-folha` + `reabrir-folha`                                                     |     7 |                                                                                                                           **7** |            0 | —                                                                                              |
| `_shared` fiscal (`inss.ts`, `irrf.ts`)                                                                   |     2 |                                                                                                                           **2** |            0 | —                                                                                              |
| Outras edges de regra (`processar-ponto` + `logica.ts`, `adiantamento-salarial`, `emprestimo-consignado`) |     4 |                                                                                                                           **4** |            0 | —                                                                                              |
| Serviços de folha/rescisão                                                                                |     4 |                                                                                                                           **4** |            0 | —                                                                                              |
| Migrations                                                                                                |   849 | **14** (busca dirigida por CHECK de status, `status_transition`, `dias_direito`, `concessivo`, `cpf`, alíquotas, imutabilidade) |      **835** | **sem leitura exaustiva** — pode haver CHECK/trigger de regra que o grep dirigido não alcançou |
| Sidecars `.verify.sql`                                                                                    |    81 |                                                                                                                           **0** |           81 | não foi conferido se as triggers citadas estão realmente aplicadas                             |
| `src/hooks/validators.ts`                                                                                 |     1 |                                                                                                                               1 |            0 | —                                                                                              |
| `src/schemas/esocial/**` além de `naoPeriodicosValidators.ts`                                             |     — |                                                                                                                               0 |         tudo | regras de layout do eSocial são da camada de integração                                        |

### Camada 12/14 — Estado global, contextos e providers (`inv-estado-global.md` §9)

| Grupo                                                              |                     Total |              Revisado | Não revisado | Motivo                                                                                         |
| ------------------------------------------------------------------ | ------------------------: | --------------------: | -----------: | ---------------------------------------------------------------------------------------------- |
| Contextos (`AuthContext`, `EmpresaContext`, `NotificationContext`) |                         3 | **3** (integralmente) |            0 | —                                                                                              |
| Providers (`QueryProvider`, `ThemeProvider`, `ToastProvider`)      |                         3 |                 **3** |            0 | —                                                                                              |
| Stores Zustand                                                     | **1** (`useEmpresaStore`) |                     1 |            0 | única store do projeto; nenhum Redux/Jotai/Valtio/MobX                                         |
| `QueryClient` em uso                                               |   2 (1 montado + 1 órfão) |                     2 |            0 | —                                                                                              |
| Chaves de `localStorage`/`sessionStorage` com dado sensível        |                         8 |                     8 |            0 | —                                                                                              |
| `src/components/MfaGate.tsx`                                       |                         1 |    **0 nesta camada** |            1 | a afirmação "fail-closed" vinha de comentário; **lida depois** na camada 1 (`inv-rotas.md` §2) |
| RPCs do banco (`get_my_user_empresas`, `get_user_roles`)           |                         2 |                     0 |            2 | o par cliente↔RPC/RLS é de outra camada                                                        |
| Gateway `external-db-bridge`                                       |                         1 |        0 nesta camada |            1 | coberto nas camadas 4, 5 e 13                                                                  |
| Testes de contexto                                                 |                         3 |              1 trecho |            3 | sem revisão de cobertura                                                                       |
| Execução                                                           |                         — |                 **0** |         tudo | nenhum teste foi executado nesta camada                                                        |

### Camada 13/14 — Integrações externas, webhooks e coletor (`inv-integracoes.md` §10)

| Grupo                                                                                                   |                 Total |                                                                      Revisado |                                               Não revisado | Motivo                                                                      |
| ------------------------------------------------------------------------------------------------------- | --------------------: | ----------------------------------------------------------------------------: | ---------------------------------------------------------: | --------------------------------------------------------------------------- |
| Integrações mapeadas (direção, rede real, auth, segredo, assinatura, timeout, retry, idempotência, log) |                **32** |                                                                        **32** |                                                          0 | varredura exaustiva de `fetch`/`safeFetch` em todo `supabase/functions/`    |
| Controles do `external-db-bridge` conferidos linha a linha                                              |                    17 |                                                                        **17** |                                                          0 | —                                                                           |
| RPCs da allowlist do gateway com checagem interna verificada no SQL                                     |               **120** | **3** (`admin_set_user_role`, `admin_list_user_roles`, `registrar_auditoria`) |                                                    **117** | a autorização real vive dentro de 295 funções SECDEF — amostragem explícita |
| `_shared/safe-fetch.ts`                                                                                 |                     1 |                                                                             1 |                                                          0 | —                                                                           |
| Coletor `tools/coletor-ponto-atecsoft`                                                                  | 2 arquivos principais |                                        `coletor.py` (498 l.) + `instalar.bat` | `fb15_client.py` (446 l.) e a redação do log linha a linha | orçamento                                                                   |
| **Agendamento ativo** de qualquer integração periódica                                                  |                     — |                                                                             0 |                                                       tudo | `cron.job` invisível ao papel                                               |
| **Quais functions estão publicadas**                                                                    |                     — |                                                                             0 |                                                       tudo | `banco.json → edge_functions.publicadas` é `null`                           |
| Comportamento do coletor em Windows com banco real                                                      |                     — |                                                                             0 |                                                       tudo | só alegado no README (que, aliás, está desatualizado)                       |
| Exploração real do alcance de `bitrix24_config.webhook_url`/`whatsapp_config` via bridge                |                     — |                                                                             0 |                                                       tudo | depende das 629 policies — camada 7                                         |

### Camada 14/14 — Atores, papéis, permissões e jornadas (`inv-papeis-jornadas.md` §5)

| Grupo                                                                                           |                       Total |                                                                                                                                                                                                                                                                   Revisado |                                                       Não revisado | Motivo                                                                    |
| ----------------------------------------------------------------------------------------------- | --------------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | -----------------------------------------------------------------: | ------------------------------------------------------------------------- |
| Guardas de rota + `MfaGate` + `AuthContext` + `usePermissions` + nav                            |                           8 |                                                                                                                                                                                                                                                                      **8** |                                                                  0 | —                                                                         |
| `_shared/authz.ts` e `supabase/config.toml` (`verify_jwt`)                                      |                           2 |                                                                                                                                                                                                                                                                      **2** |                                                                  0 | —                                                                         |
| Papéis do enum `app_role`                                                                       |                           6 |                                                                                                                                                                                                                  **6** (definição, atribuição e onde cada um é verificado) |                                                                  0 | —                                                                         |
| Jornadas ponta a ponta (página → hook → serviço → edge/RPC → tabela)                            | **12** pedidas nesta camada |                                                                                                                                                                                                                                                                     **12** | 2 das 14 da matriz (J-08 espelho de ponto e J-14 troca de empresa) | cobertas por `cenarios.json`, `inv-estado-global.md` e `inv-banco-rls.md` |
| Migrations de RBAC/identidade                                                                   |                           — |                                                                                                                                                                                                                                                         as citadas em §3.5 |                                                            o resto | busca dirigida                                                            |
| Edge functions com autorização inspecionada uma a uma **nesta camada**                          |                          68 | **13** (`auth-login`, `auth-gov-br`, `admissao-publica`, `ingest-ponto-rep`, `calcular-folha`, `fechar-folha`, `reabrir-folha`, `distribuir-holerites`, `gerar-holerite`, `enviar-esocial`, `limpeza`, `folha-metrics`, `training-image-generate`) + a allowlist do bridge |                                                                 55 | **cobertas pela camada 5**, que classificou as 68                         |
| RLS linha a linha das 391 tabelas                                                               |                         391 |                                                                                                                                                                                                                                                             0 nesta camada |                                                                391 | só contadores e alertas de `banco.json`; camada 7                         |
| Estado efetivo de GRANTs no canônico                                                            |                           — |                                                                                                                                                                                                                                                                          0 |                                                               tudo | essa dimensão não existe em `banco.json`                                  |
| Se `colaboradores.id = auth.users.id` nas linhas reais (decide o achado de `sou_o_colaborador`) |                           — |                                                                                                                                                                                                                                                                      **0** |                                                               tudo | exige consulta ao banco ao vivo                                           |
| Se as migrations de 21/11 21:00+ e 23/11 foram aplicadas                                        |                           — |                                                                                                                                                                                                                                                                          0 |                                                               tudo | a medição é de 21/11 19:21                                                |
| Execução                                                                                        |                           — |                                                                                                                                                                                                                                                                      **0** |                                                               tudo | sem navegador, sem RPC, sem edge, sem banco                               |

### Matriz de achados por camada (referência cruzada)

`consolidado.json`: **344 achados**, **339 válidos** (5 `REFUTADO`).
Por status: 65 `CONFIRMADO` · 61 `PROCEDE_COM_RESSALVA` · **213 `NAO_VERIFICADO`** · 5 `REFUTADO`.
Por severidade final: 9 crítica · 82 alta · 182 média · 70 baixa · 1 n/a.

| Prefixo | Camada                                | Achados |
| ------- | ------------------------------------- | ------: |
| `CEN`   | cenários (transversal às 14 jornadas) |      41 |
| `TR`    | transversais                          |      34 |
| `UI`    | UI incompleta                         |      31 |
| `CI`    | infra/CI                              |      30 |
| `ER`    | edge: robustez                        |      30 |
| `RN`    | regras de negócio                     |      30 |
| `IN`    | integrações                           |      30 |
| `TS`    | testes                                |      25 |
| `DB`    | banco: objetos                        |      25 |
| `HK`    | hooks e estado                        |      23 |
| `EA`    | edge: authz                           |      18 |
| `FA`    | front: authz                          |      17 |
| `RLS`   | banco: RLS                            |      10 |

Que **213 dos 344 achados estejam `NAO_VERIFICADO`** é consequência direta dos limites listados abaixo:
a maioria depende de banco ao vivo, de invocar uma edge ou de abrir o navegador.

### 6.1 O que NÃO foi coberto na auditoria inteira

| #     | Não coberto                                                                                                                                                                                                                                                                                                                                                                                        | Motivo                                                                           | Consequência                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **a** | **O banco de produção não foi consultado ao vivo em nenhum momento.** Nenhum MCP desta sessão aponta para `frjbfeamybqsejlvmqbl` (os MCPs Supabase disponíveis são de outros produtos: "Gestão de Clientes", "Gestão de Produtos", "Zapp Web V2", "Promo Champions", "Promo Finance"), e o único MCP de schema (`plugin:rls-schema-explorer:supabase`) **falhou ao conectar** (`ERR_PROXY_TUNNEL`) | ambiente                                                                         | **todo achado de banco vale para o SQL declarado nas migrations e para a medição de 2026-11-21T19:21:11Z — não para o estado de agora.** 391 tabelas, 629 policies, 408 funções, 435 triggers e 53 views são o retrato daquele instante. Qualquer migration aplicada depois (há migrations de 21/11 21:00, 22/11 e 23/11 no repo) é invisível                                                                                             |
| **b** | **Nenhuma Edge Function foi invocada.** Zero chamadas às 68 functions; nenhum 2xx/4xx real observado                                                                                                                                                                                                                                                                                               | proibido invocar função de produção                                              | o comportamento das functions é **inferido do código**: autorização, rate limit, idempotência, CORS e formato de erro não foram exercidos. Também não se sabe **quais functions estão publicadas** (`banco.json → edge_functions.publicadas` é `null`)                                                                                                                                                                                    |
| **c** | **O navegador não foi aberto e o E2E não rodou.** `npx playwright test --list` devolveu **0 testes** por falta de segredo                                                                                                                                                                                                                                                                          | sem `E2E_*`/`MAILOSAUR_*`/`vars` no ambiente                                     | nenhuma das 116 rotas foi renderizada; nenhuma jornada foi percorrida em UI real; nenhum estado de loading/erro/vazio foi visto; nenhum header HTTP de produção foi conferido                                                                                                                                                                                                                                                             |
| **d** | **`deno` não está instalado no ambiente**, logo os testes das Edge Functions não rodaram                                                                                                                                                                                                                                                                                                           | ambiente                                                                         | os 47 arquivos de teste Deno (~217 `Deno.test`, cobrindo 25 das 68 functions) não foram executados — e 24 desses casos estão **permanentemente ignorados** também no CI                                                                                                                                                                                                                                                                   |
| **e** | **`docker` sem daemon**                                                                                                                                                                                                                                                                                                                                                                            | ambiente                                                                         | nada do caminho Docker/nginx foi exercido; os defeitos apontados em `Dockerfile.prod`, `nginx.conf`, `docker-compose.dev.yml` e `docker/` são de leitura de arquivo. Também não foi possível subir um Postgres local (`initdb` não roda como root e o caminho de socket do scratchpad excede 107 bytes), o que deixou duas hipóteses de RLS sem medição                                                                                   |
| **f** | **O estado real do `pg_cron`, do ledger de migrations e do Storage não é visível ao papel de auditoria**                                                                                                                                                                                                                                                                                           | privilégio do papel `ci_auditor`                                                 | `cron.job` vem vazio com `visivel: false` (os 47 jobs declarados **não** foram confirmados como ativos, nem as 7 duplicações de rotina); `supabase_migrations` dá `permission denied` (**não se sabe quais das 849 migrations estão aplicadas**, e o sidecar `.verify.sql` cobre só 81); e não há inventário de objetos do Storage nem das policies efetivas de `storage.objects` (os 20 buckets foram levantados do SQL, não do serviço) |
| g     | Grants efetivos (`information_schema.table_privileges`, `pg_default_acl`, `pg_class.relacl`, `reloptions`, `proconfig`)                                                                                                                                                                                                                                                                            | não existem em `banco.json` e exigem banco ao vivo                               | tudo que depende de privilégio — as 213 policies sem `TO`, as 13 matviews sem `REVOKE`, as 3 views sem `security_invoker` e sem grant, a trava de `ALTER DEFAULT PRIVILEGES` — fica como hipótese                                                                                                                                                                                                                                         |
| h     | Os 5 gates de banco do CI (`audit-db-search-path`, `audit-secdef-authz`, `audit-rls-pii`, `audit-rls-least-privilege`, `audit-rls-tenant-open`)                                                                                                                                                                                                                                                    | saem com código 0 sem banco                                                      | **rodaram e não verificaram nada** (saídas em §7)                                                                                                                                                                                                                                                                                                                                                                                         |
| i     | Texto integral das 629 policies e corpo das 295 funções SECURITY DEFINER                                                                                                                                                                                                                                                                                                                           | orçamento + ausência de banco                                                    | foram lidas 12 funções no caminho das tabelas de risco e as policies de 35 tabelas (16 + 19); 117 das 120 RPCs da allowlist do gateway não tiveram a checagem interna verificada                                                                                                                                                                                                                                                          |
| j     | Corpo das 6 RPCs PL/pgSQL que são a parte transacional de 5 edge functions                                                                                                                                                                                                                                                                                                                         | camada de banco                                                                  | a atomicidade e a idempotência que os comentários afirmam são **hipótese**                                                                                                                                                                                                                                                                                                                                                                |
| k     | Conteúdo dos 81 sidecars `.verify.sql` e dos 32 scripts `migrations-p*.sh`                                                                                                                                                                                                                                                                                                                         | fora do escopo das camadas                                                       | não se sabe se provam o que prometem                                                                                                                                                                                                                                                                                                                                                                                                      |
| l     | 100 triggers em produção sem `CREATE TRIGGER` localizável nas migrations                                                                                                                                                                                                                                                                                                                           | parser não pega `DO`/`EXECUTE format()`; podem vir do baseline                   | maior divergência declarado × real do banco                                                                                                                                                                                                                                                                                                                                                                                               |
| m     | Acessibilidade, i18n, responsividade, performance de render, props drilling                                                                                                                                                                                                                                                                                                                        | não auditados                                                                    | nenhuma varredura foi feita                                                                                                                                                                                                                                                                                                                                                                                                               |
| n     | Valores de qualquer segredo (`VITE_E2E_BYPASS_MFA`, `VITE_TRAINING_IMAGES`, `ESOCIAL_SIMULATE`, secrets da Vercel e do GitHub)                                                                                                                                                                                                                                                                     | por regra da auditoria e por falta de acesso ao painel                           | não se sabe, por exemplo, se o bypass de MFA está ligado em produção                                                                                                                                                                                                                                                                                                                                                                      |
| o     | Branch protection efetiva do GitHub                                                                                                                                                                                                                                                                                                                                                                | `settings-guard.yml:26-30` declara NÃO VERIFICÁVEL sem PAT `administration:read` | o ruleset lido é o arquivo `infra/github/ruleset-main.json`, não necessariamente o vivo                                                                                                                                                                                                                                                                                                                                                   |
| p     | Flakiness histórica e runs do GitHub Actions                                                                                                                                                                                                                                                                                                                                                       | exigiria ler o histórico de execuções                                            | só o dado que os próprios workflows já traziam em comentário                                                                                                                                                                                                                                                                                                                                                                              |
| q     | Concorrência real (duas requisições simultâneas)                                                                                                                                                                                                                                                                                                                                                   | raciocinada pelo código, **não medida**                                          | os cenários de "dois usuários ao mesmo tempo" indicam onde falta `UNIQUE`/`FOR UPDATE`/`version`, sem prova de execução                                                                                                                                                                                                                                                                                                                   |
| r     | Jornadas fora das 14 da matriz: 13º salário, provisões, adiantamento/consignado, benefícios, SST/ASO/CAT, recrutamento, avaliação de desempenho, LGPD/backup, importação em massa, canal de ética                                                                                                                                                                                                  | escopo declarado                                                                 | aparecem só como referência cruzada quando tocam uma das 14                                                                                                                                                                                                                                                                                                                                                                               |

**Nenhuma camada ficou sem relatório.** Os 14 relatórios de inventário foram concluídos
(`inv-papeis-jornadas.md`, a camada 14/14, chegou por último e está incorporada em §3 e §4).

---

## 7. O que foi executado de verdade nesta auditoria

Esta seção separa o que foi **medido** do que foi **lido**. Todo comando abaixo rodou neste repositório, no
commit `127ccc8` da `main`, e o resultado é o que está transcrito. Nada aqui é inferência.

### 7.1 Gates do projeto — passaram

| Comando                        | Resultado                                         | Observação                                                                                                                             |
| ------------------------------ | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                       | exit 0                                            | dependências instaladas do `package-lock.json` (Node 22.23.5, npm 10.9.9)                                                              |
| `npm run typecheck`            | **exit 0 — 0 erros**                              | `tsc --noEmit` sobre o `tsconfig.json` da raiz (o mesmo do CI)                                                                         |
| `npm run typecheck:tests`      | exit 0                                            | `tsconfig.tests.json`                                                                                                                  |
| `npm run typecheck:e2e`        | exit 0                                            | `tsconfig.e2e.json`                                                                                                                    |
| `npm run lint:ci`              | **exit 0 — 1 warning**                            | `@typescript-eslint/no-explicit-any` em `src/types/uiRecord.ts:14`. O limite é `--max-warnings=1`: o gate passa **exatamente no teto** |
| `npm run format:check:changed` | exit 0                                            | `[format:check:changed] no changed source files vs origin/main — OK.`                                                                  |
| `npx vitest run`               | **exit 0 — 680 arquivos e 7.943 testes passando** | 1 arquivo e 10 testes **ignorados**; 381 s. O arquivo ignorado é justamente o de isolamento entre empresas (achado `TS-01`)            |

### 7.2 Auditores internos do projeto — passaram, mas vários sem olhar o banco

Os 12 scripts do `ci:verify` mais `typecheck:edge` e `test:rebaseline` rodaram. **Todos saíram com código 0.**
O que importa é _por que_ alguns saíram com 0:

| Comando                                                                                                                                                                                                                        | Saída                                                                                                                                      | Verificou algo?                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `audit:plan50`, `audit:canonical-project`, `audit:bridge-contract`, `audit:edge-audit-log`, `audit:edge-syntax`, `typecheck:edge`, `audit:ratchet-any`, `audit:ratchet-any-tests`, `audit:ratchet-warnings`, `test:rebaseline` | exit 0                                                                                                                                     | **sim**                                                                                                  |
| `audit:types-drift`                                                                                                                                                                                                            | `✅ Drift de tipos sob controle: 72/444 tabela(s) sem tipo (72 no baseline).`                                                              | sim — mas o baseline **é o próprio débito**: tolera 72 tabelas sem tipo gerado (achados `TS-17`/`CI-29`) |
| `audit:embeds`                                                                                                                                                                                                                 | `[embed-hints] AVISO — banco inacessível (sem PGHOST/DATABASE_URL). 26 dica(s) de relacionamento NÃO foram verificadas.`                   | **não** — e ainda assim exit 0                                                                           |
| `audit:rls-pii`                                                                                                                                                                                                                | `[rls-pii] Banco indisponível neste ambiente — verificação ignorada. / [rls-pii] Defina PGHOST/PG* ou DATABASE_URL para habilitar o gate.` | **não**                                                                                                  |
| `audit:rls-least-privilege`                                                                                                                                                                                                    | mesma mensagem, com o prefixo `[rls-least-privilege]`                                                                                      | **não**                                                                                                  |
| `audit:rls-tenant-open`                                                                                                                                                                                                        | mesma mensagem, com o prefixo `[rls-tenant-open]`                                                                                          | **não**                                                                                                  |
| `audit:search-path`                                                                                                                                                                                                            | `[search-path] Banco indisponível neste ambiente — verificação ignorada.`                                                                  | **não**                                                                                                  |
| `audit:secdef-authz`                                                                                                                                                                                                           | `[secdef-authz] Defina PGHOST/PG* ou DATABASE_URL para habilitar o gate.`                                                                  | **não**                                                                                                  |

Os cinco últimos são exatamente os gates que protegem dado pessoal (CPF, salário, conta bancária) e
privilégio no banco. Localmente eles são _fail-open_; a verificação adversarial confirmou que **no CI eles
falham fechado** quando a credencial existe mas é inalcançável, e que o problema real é outro: **nenhum
deles reprova o merge** (achados `CI-05`/`TS-15`). O script `scripts/tests/db-audit-fail-closed.sh`, que dá
nome ao check obrigatório "Integridade do banco", também foi executado: **sai com 0 sem abrir conexão.**

### 7.3 Ferramentas que não estavam disponíveis

| Ferramenta                                   | O que aconteceu                                                                                           | O que ficou sem medição                                                                                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Banco canônico `frjbfeamybqsejlvmqbl`        | nenhum MCP da sessão aponta para ele; o MCP de schema falhou com `ERR_PROXY_TUNNEL`                       | estado real de RLS, policies, índices, constraints, `pg_cron` e ledger de migrations                                                                                     |
| `deno`                                       | não instalado                                                                                             | os ~217 `Deno.test` das Edge Functions                                                                                                                                   |
| `docker`                                     | sem daemon                                                                                                | imagem de produção, `nginx -t`, Postgres local para provar policy                                                                                                        |
| `npx playwright test --list`                 | `Total: 0 tests in 0 files`                                                                               | os 103 testes E2E — falta `E2E_NON_ADMIN_PASSWORD`; o erro de coleta é indistinguível de "nenhum teste" (achado `TS-13`)                                                 |
| `graphify`                                   | `npm error could not determine executable to run`                                                         | o grafo de código existe em `graphify-out/` mas a CLI não roda neste container; a navegação foi por `grep`/`sed` dirigidos e por parsers próprios escritos no scratchpad |
| Supabase Management API (`api.supabase.com`) | responde, mas a credencial do proxy pertence a **outra** organização (lista apenas o projeto `Fuxico_V2`) | não serve para este sistema                                                                                                                                              |

### 7.4 Execução no banco: zero

Nenhum `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE` ou DDL foi executado. Nenhuma migration foi aplicada.
Nenhuma Edge Function foi invocada. Nenhum arquivo foi enviado ou apagado no Storage. Nenhum serviço
externo (gov.br, eSocial, FGTS Digital, Resend, Evolution API, DeepSeek, Bitrix) foi chamado.

A única escrita desta auditoria no repositório são os seis arquivos de `docs/qa/`.

### 7.5 Como os 124 achados "EXECUTADO" foram apurados

Dos 339 achados válidos, **124 estão marcados `EXECUTADO`** e **215 `RASTREADO`**. Como o banco e o
navegador não estavam disponíveis, "executado" aqui significa uma destas quatro coisas, todas reprodutíveis
neste container:

1. **Teste do próprio projeto rodado** (`npx vitest run <arquivo>`) — foi assim que se provou, por exemplo,
   que o par canônico de tabelas de INSS e IRRF é idêntico número por número (`RN-04`), e que as três cópias
   locais divergem em reais (`RN-01`, `RN-02`, `RN-03`).
2. **Harness próprio em Vitest**, escrito no scratchpad, importando os módulos reais de `src/calculators` e
   de `supabase/functions/_shared` — usado para comparar saídas de cálculo lado a lado.
3. **Script de varredura próprio** (Node ou Python, no scratchpad) rodado sobre a árvore de arquivos — usado
   para contar e cruzar: componentes órfãos, `queryKey` sem `empresa_id`, mutations sem `onError`, botões sem
   `disabled`, consultas sem `.limit()`, FKs sem índice, migrations sem sidecar, policies vivas por tabela.
   Foi um desses cruzamentos que corrigiu três contagens infladas na verificação adversarial (129→24 FKs sem
   índice, 132→79 colunas de status sem CHECK, 469→374 consultas sem limite).
4. **Comando de leitura do repositório** (`grep -rn`, `git grep`, `git ls-files`, `npm audit`,
   `npx vitest list`) com a saída transcrita no achado.

Tudo que dependia de rodar contra o banco, contra uma Edge Function publicada ou contra a interface no
navegador está marcado **`RASTREADO`** e traz, no campo `Como confirmar` do achado, o comando, a consulta SQL
ou o request que o executor deve usar para medir. Nenhum achado `RASTREADO` é descrito como testado.
