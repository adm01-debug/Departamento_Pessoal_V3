# Auditoria técnica — 20 dimensões (2026-11-28)

- **Commit auditado:** `068b8bc` (main), em produção na Vercel desde 2026-11-27 00:53 UTC.
- **Método:** 6 auditores em paralelo + conferência direta dos achados críticos no código e no banco de produção
  (`frjbfeamybqsejlvmqbl`), somente leitura (SELECT). Nada foi alterado.
- **Escopo:** as 20 dimensões definidas no roteiro "Auditoria técnica exaustiva — rumo ao 10/10" (o roteiro anuncia 22,
  mas define 20).
- **Nota geral ponderada: 4,9/10** (pesos ×3 Segurança/Autenticação/Autorização/Integridade; ×2
  Banco/Tipagem/Validação/Testes/Arquitetura; ×1 demais). Média simples: 4,85.

> **Repositório público.** Os achados de segurança ainda não corrigidos estão descritos aqui sem o caminho técnico de
> exploração (tabela, coluna, policy ou função). O detalhe completo fica fora do repo até a correção ser aplicada;
> depois disso, esta seção pode ser completada.

## 1. Inventário

| Item            | Valor                                                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack           | React 19.3 + TS 6.0 strict + Vite + Tailwind · Vitest 5.1 · Playwright 1.65 · Supabase Postgres 17.6 + 68 Edge Functions (Deno) · Vercel       |
| Código          | 1.939 arquivos TS/TSX em `src` (~401 mil linhas) · 68 edges (~29 mil linhas)                                                                   |
| Testes          | 744 arquivos Vitest (~8,3 mil casos) · 50 arquivos Deno (~250) · 31 specs E2E                                                                  |
| Banco           | 401 tabelas, 55 views, 6 MVs, 436 funções, 459 triggers, 651 policies, 42 cron jobs, 73 MB                                                     |
| Migrations      | 1.179 no repo · 1.146 no ledger                                                                                                                |
| Telas           | 117 URLs, 111 telas, 92 itens de menu                                                                                                          |
| Integrações     | gov.br SSO · Bitrix24 (será desligado) · Resend · WhatsApp Evolution · OpenAI/DeepSeek · ViaCEP/BrasilAPI · Turnstile · relógio Henry/AtecSoft |
| Não transmitem  | eSocial só simula (`enviar-esocial/index.ts:145`); FGTS Digital e DCTFWeb só geram arquivo                                                     |
| n8n             | nenhum workflow ligado a este sistema                                                                                                          |
| Ambientes       | 1 projeto Supabase (produção). Sem staging: preview, E2E e produção usam o mesmo banco                                                         |
| CI              | 21 workflows · ruleset da main com 10 checks obrigatórios                                                                                      |
| Últimos deploys | Front 2026-11-27 00:53 UTC (`068b8bc`) · edges 2026-11-26 23:14 · migrations 2026-11-26 23:29                                                  |

## 2. Dimensões

### 1. Arquitetura — 5/10

- Organização por tipo (components 1.165 arquivos, hooks 211, services 198, pages 148); não há `src/features`.
- 215 arquivos de `components/` e `pages/` importam o client Supabase direto; nenhuma regra de lint de camada.
- Todo `.from()/.rpc()` passa pelo Proxy → edge `external-db-bridge` (`src/integrations/supabase/client.ts:438-450`):
  dois saltos por consulta e regra de negócio no navegador.
- Dois motores de folha gravam `folha_itens`: navegador (`src/services/folha/calculoLoteService.ts:405-437`) e edge
  (`supabase/functions/calcular-folha/index.ts:656`).
- 1 ciclo de import (`MainLayout ↔ layout/index`); 112 arquivos com mais de 500 linhas.
- ADRs desatualizadas (0001 diz React 18; o padrão `Result` da 0005 não é usado — `src/types/result.ts:3`).
- **Ações:** [A|M] cálculo em lote chama `calcular-folha` e o RLS bloqueia escrita de `folha_itens` pelo cliente ·
  [M|M] `no-restricted-imports` do client em `components/` e `pages/` com baseline de 215.

### 2. Autenticação — 5/10

- Login via edge `auth-login` com rate limit por IP e por e-mail e lockout fail-closed
  (`supabase/functions/auth-login/index.ts:63-135`); cliente com PKCE e refresh automático (`client.ts:48-55`).
- Step-up AAL2 no servidor em PIX, CNAB, fechar/reabrir folha e exportação (`supabase/functions/_shared/aal2.ts:39`).
- A maioria dos administradores não tem MFA; nenhuma policy exige `aal2`; o `ProtectedRoute` comum é fail-open
  (`src/components/ProtectedRoute.tsx:56-58`).
- Proteção de senha vazada desligada no Auth; mínimo de 8 caracteres só no front (`src/utils/passwordPolicy.ts:1`);
  `supabase/config.toml` sem bloco `[auth]`.
- **Achado de segurança aberto (detalhe fora do repo):** permissão indevida permite a um usuário logado afetar o login de
  outros usuários.
- Sessão em localStorage (`previewAuthStorage.ts:24`).
- **Ações:** [A|B] corrigir a permissão do achado acima · [A|M] MFA obrigatório para admins + policy RESTRICTIVE `aal2`
  nas tabelas de papel, folha e dados bancários · [M|B] `[auth]` versionado (senha ≥ 12, HIBP).

### 3. Autorização — 4/10

- RLS em 401/401 tabelas; 314 funções SECURITY DEFINER, todas com `search_path`; nenhuma policy para `anon`; as 32
  policies `USING true` são só leitura de tabelas de referência (CBO, CID-10, faixas INSS/IRRF…).
- **Achado de segurança aberto (detalhe fora do repo):** escalonamento de privilégio que dá a qualquer usuário logado
  acesso de leitura e escrita a dados de ponto de todas as empresas.
- **Achado de segurança aberto (detalhe fora do repo):** colunas de vínculo de conta externa graváveis pelo próprio
  usuário.
- ~12 policies por papel sem filtro de `empresa_id`; `is_admin()` é global, não por empresa.
- CPF, salário, conta e PIX sem restrição por coluna; `user_roles` e `user_empresas` sem trigger de auditoria.
- Gateway `external-db-bridge`: POST-only, CSRF fail-closed, rate limit, allowlist de tabela e RPC
  (`external-db-bridge/index.ts:282-469, 773`).
- **Ações:** [A|B] corrigir os 2 achados acima · [A|M] escopar por empresa as ~12 policies por papel · [M|B] auditoria
  em `user_roles`/`user_empresas` e remover as 7 policies mortas (`auth.jwt()->>'role'`).

### 4. Banco de Dados — 5/10

- Dinheiro 100% `numeric` (133 colunas, 0 float); 0 `timestamp` sem fuso; PK em 400/401 (falta
  `audit_log_unified_archive`).
- Advisor de performance: 469 `auth_rls_initplan`, 319 `multiple_permissive_policies`, 23 índices duplicados, 31 FKs
  sem índice; 631/1.377 índices nunca usados.
- Ledger não prova DDL: 1.018/1.146 versões sem `statements`; 33 migrations do repo fora do ledger.
- Drift: `verificar_divergencias_folha` e `calcular_provisao_mensal` em produção ainda referenciam
  `NEW.colaborador_id` (coluna inexistente em `folhas_pagamento`). Os triggers que as chamam estão desligados
  (`tgenabled = D`): o alerta de divergência e a provisão automática não rodam.
- Cron `lovable-log-retention` falhou 5 dias seguidos (22–26/11, coluna `tipo` inexistente); 2 jobs duplicados;
  `cron.job_run_details` com ~38 mil linhas sem purge.
- Rollback: 11 arquivos para 1.179 migrations. PITR e teste de restore: NÃO VERIFICADO.
- Pipeline `canonical-migrations.yml` com dry-run `BEGIN…ROLLBACK`, `ON_ERROR_STOP` e verify read-only.
- **Ações:** [A|B] reaplicar a correção das 2 funções com sidecar `.verify.sql` · [M|B] remover 23 índices duplicados e
  indexar as 31 FKs · [B|B] corrigir `enforce_log_retention()` e remover jobs duplicados · [M|M] `(select auth.uid())`
  nas policies.

### 5. CI/CD — 7/10

- Ruleset da main: 10 checks obrigatórios, strict, histórico linear, squash-only; 99 actions pinadas por SHA; timeout
  em todos os jobs.
- gitleaks, CodeQL, dependency-review, `npm audit --audit-level=high`, ratchets de `any`/warnings, cobertura mínima.
- Deploy de edge automático com `deno check`, dry-run e issue de rollback (`canonical-edge-functions.yml:303-387`).
- Main (últimos 30 runs): CI 25/30, E2E 19/30 (falhas de fixture, issue #878).
- E2E autenticado só roda após o merge (`e2e.yml:116-118`); main fica vermelha por desenho após merge com migration.
- Build repetido 3 vezes (lighthouse, `deploy.yml`, Vercel).
- **Ações:** [A|M] E2E autenticado (smoke) como check obrigatório no PR · [A|B] migration pendente vira aviso · [M|B]
  remover o build de `deploy.yml`.

### 6. Integridade de Dados — 4/10

- Folha 2026-07: cabeçalho líquido 57.660,00 × soma dos itens 54.460,00; 3 folhas `paga` (2025-12, 2026-05, 2026-06)
  sem nenhum item; `holerites` vazio. Se é dado real ou carga de teste: NÃO VERIFICADO.
- `calcular-folha` grava cabeçalho, itens e auditoria em 3 chamadas sem transação (`index.ts:587-617, 656, 673`) e não
  remove itens de quem saiu.
- Lock otimista anulado pela ordem alfabética dos triggers (`tr_increment_version_folhas` antes de
  `trg_folha_optimistic_lock`).
- `colaboradores` com 3 triggers de auditoria; 18 tabelas de auditoria diferentes; auditoria apagada com 365 dias.
- `UNIQUE(cpf)` e `UNIQUE(matricula)` globais impedem o mesmo CPF em outra empresa ou readmissão; DELETE de
  colaborador apaga em cascata ponto, férias e holerites.
- 15 CHECKs `NOT VALID`; `empresa_id` nulo permitido em 112 tabelas; 12 colunas de data em `text`.
- Positivo: `idempotency_keys` em 11 edges, `webhook_logs.event_id` UNIQUE, `pagar-desligamento` via RPC atômica.
- **Ações:** [A|M] RPC transacional de persistência da folha + constraint cabeçalho = Σ itens · [A|B] remover triggers
  duplicados · [A|M] RESTRICT no histórico trabalhista e chaves por empresa (decisão do dono) · [M|B] retenção de
  auditoria ≥ 5 anos.

### 7. Documentação — 4/10

- 32 `.md` na raiz e 267 em `docs/`, com duplicatas (INTEGRACOES/INTEGRATION/INTEGRATIONS, TESTING/TESTING_GUIDE…) e 3
  templates vazios.
- 4 de 4 afirmações conferidas estavam erradas (`docs/agentes/arquitetura.md:17-22`, ADRs 0001/0005,
  `ESTADO_ATUAL.md:15`).
- README de 35 linhas sem variáveis de ambiente; CHANGELOG parado em 22.0.0 (2026-07-27).
- Positivo: contexto gerado na branch `contexto`, 14 runbooks em `infra/runbooks`, comentários de "porquê"
  (`src/calculators/impostos.ts:16-22`).
- Ausentes: OpenAPI das 68 edges, diagrama ER; `regras/manual/` vazio.
- **Ações:** [M|B] arquivar relatórios históricos · [M|B] README como porta de entrada · [B|B] CHANGELOG automático.

### 8. Infraestrutura/DevOps — 5/10

- Hospedagem gerenciada (Vercel + Supabase); headers fortes em `vercel.json`.
- Sem staging (`e2e.yml:67` usa o banco canônico).
- Supabase Branching ativo em paralelo à via oficial de DDL: branch `main` em `MIGRATIONS_FAILED` (14/11) e 2 previews
  de out/2026 ainda ativas.
- Ambiente GitHub `Production` sem revisor obrigatório.
- Configuração morta: `Dockerfile*`, `docker-compose*`, `nginx.conf`, `monitoring/`.
- **Ações:** [A|B] desligar o Branching e apagar as 2 previews (decisão do dono) · [A|B] revisor obrigatório em
  `Production` · [M|M] projeto de staging (custo).

### 9. Logging/Monitoring — 3/10

- Logger do front com JSON, níveis e máscara de PII (`src/services/loggerService.ts:29-56, 104-134`), mas não grava:
  `getSession` é extraído sem o objeto (`:188`) e chamado em `:197`, lança erro e o `catch` engole. Último
  `frontend_logs` no banco: 2026-07-28.
- Sentry do front fora do build de produção (`src/main.tsx:13` exige `VITE_SENTRY_DSN`).
- Edges: `_shared/logger.ts` não é importado por nenhuma função; 62 `console.error/warn` soltos; sem máscara de PII.
- Healthcheck a cada 6h; alertas viram só issue no GitHub; cron de retenção falhando sem aviso.
- **Ações:** [A|B] chamar `supabase.auth.getSession()` no objeto · [A|B] `VITE_SENTRY_DSN` na Vercel · [M|B] healthcheck
  falha com cron falhando (`get_cron_jobs_health`).

### 10. Observabilidade — 2/10

- `trace_id` só front → bridge (`src/lib/tracing.ts`); não chega às outras edges nem ao banco.
- Telemetria do bridge perdida: `query_telemetry` com 86 linhas contra ~571 mil chamadas (buffer em memória,
  `external-db-bridge/index.ts:94-149`).
- Sem RUM/Web Vitals, sem feature flags; SLOs só em documento (`docs/SLO.md`).
- `monitoring/` (Prometheus/Grafana/Datadog…) não está ligado a nada.
- **Ações:** [A|B] `EdgeRuntime.waitUntil(flushTelemetry())` · [A|B] Web Vitals via Sentry · [M|M] propagar
  `x-trace-id`.

### 11. Lógica de Negócio — 4/10

- Base boa: INSS/IRRF em centavos BigInt (`src/calculators/impostos.ts:33-49`, `supabase/functions/_shared/inss.ts`) e
  teste de paridade front × edge (`_shared/irrf.test.ts`).
- **IRRF divergente:** `calcular-ferias/index.ts:20-29`, `calcular-13-salario/index.ts:48-60` e
  `gerar-guias/index.ts:55-62` usam a tabela antiga (isenção 2.259,20, simplificado 564,80, sem o redutor da Lei
  15.270/2025). A folha mensal (`_shared/irrf.ts:15-37`) usa a de 2026 (2.428,80, 607,20, isenção até 5.000).
- `gerar-guias:153-171` calcula GPS/DARF/FGTS sobre `salario_base` dos ativos, não sobre a folha fechada; patronal 20%
  e RAT 3% fixos, sem Simples Nacional.
- `parametros_fiscais` tem vigência, mas nenhum calculador lê; tabelas hardcoded por ano (`src/calculators/tabelas.ts:32`).
- ~115 `new Date(<coluna DATE>)` que exibem o dia anterior em UTC-3.
- Transições de status no banco para férias, desligamentos, faltas, vagas, ciclos, ponto e ASOs; folha e admissão sem
  máquina de estados.
- **Ações:** [A|B] as 3 edges usam `_shared/irrf.ts` + testes de fronteira 2026 · [A|M] guias derivadas de
  `folha_itens` da competência fechada · [M|M] calculadores lendo `parametros_fiscais`.

### 12. Manutenibilidade — 5/10

- 111 arquivos com mais de 500 linhas, 17 com mais de 1.000 (`GestaoCandidatos.tsx` 1.777, `AdmissoesDashboard` 1.581).
- 48 arquivos inalcançáveis (~2,7 mil linhas); 24 arquivos de produção importam `src/mocks`.
- 6+ validadores de CPF/CNPJ; zod 3 nas edges × zod 4 no front.
- Dependências em dia (só patch/minor); Dependabot e Renovate coexistem.
- **Ações:** [M|B] remover os 20 arquivos sem importador · [M|M] zod 4 nas edges · [B|B] um só bot de dependências.

### 13. Operacionalidade — 4/10

- Rollback do front sem runbook (`docs/ROLLBACK_DRILL.md` descreve o projeto antigo); rollback de edge existe.
- Nenhuma feature flag ou kill switch.
- Circuit breaker parcial; só 13 de 68 edges usam fetch com timeout.
- Alertas só como issue; 4 issues `falha-main` abertas que nunca fecham.
- **Ações:** [A|B] runbook de Instant Rollback da Vercel · [A|M] kill switch por módulo · [M|B] `notifica-falha-main`
  fecha a issue quando o workflow volta a passar.

### 14. Performance — 5/10

- 108 páginas com `lazy`, mas `/login` carrega ~940 KB gzip (jsPDF, gráficos, `index` 301 KB).
- Orçamento de bundle frouxo (`scripts/.bundle-budget.json`); Lighthouse aceita 0,5 e não bloqueia.
- Dois `QueryClient`: o logout limpa o cache errado (`AuthContext.tsx:8` usa `@/lib/queryClient`; o app usa
  `QueryProvider.tsx:12`). Dados do usuário anterior podem ficar até 30 min no cache (não testado em runtime).
- Folha em lote: 6 chamadas por colaborador contra o rate limit do bridge ≈ 15 colaboradores/min
  (`calculoLoteService.ts:232`; `external-db-bridge/index.ts:455`).
- Bridge corta em 100 linhas sem `.limit()` (`index.ts:633`); 570 `.select(` × 8 `.range(`.
- **Ações:** [A|B] um só `QueryClient` · [A|M] lote de folha no servidor · [M|B] tirar jsPDF/gráficos da carga inicial.

### 15. Qualidade de Código — 7/10

- `tsc` 0 erros (app e testes); ESLint 0 erros e 1 warning; lint das edges 0/0; amostra de 464 testes de cálculo verde.
- 0 `@ts-ignore`; 72 `eslint-disable`; 1 `console.log` em produção; 0 TODO real.
- `no-explicit-any` desligado em avaliação/treinamentos (~130 `any`, `eslint.config.js:88-105`); `no-unused-vars` off;
  testes fora do lint; 174 arquivos fora do Prettier; commitlint não roda.
- **Ações:** [A|B] lint nos testes · [M|M] `no-unused-vars` ligado · [M|B] Prettier no repo inteiro.

### 16. Segurança — 6/10

- Headers em produção: CSP sem `unsafe-inline`/`unsafe-eval` em script, HSTS preload, XFO DENY, nosniff.
- CORS por allowlist exata (`_shared/contract.ts:21-26`); `npm audit` 0; gitleaks/CodeQL/Scorecard; 0 alertas de
  Dependabot e secret scanning; 0 segredos no código; DOMPurify nos 3 `dangerouslySetInnerHTML`.
- 14 de 20 buckets sem `file_size_limit`/`allowed_mime_types`; upload público da admissão valida só a extensão e grava o
  MIME declarado pelo cliente (`admissao-publica/index.ts:72-74, 108`).
- Grants para `anon` em ~335 tabelas (RLS bloqueia; superfície desnecessária).
- 7 edges com `verify_jwt = false`, todas justificadas e com auth própria.
- LGPD: consentimento e anonimização existem; exportação ao titular NÃO VERIFICADA; pen test sem evidência.
- **Ações:** [A|B] limites nos 14 buckets + magic bytes no `admissao-publica` · [M|B] `REVOKE` de `anon` em massa ·
  [M|B] `style-src` sem `unsafe-inline`.

### 17. Testes — 6/10

- Cobertura sem `coverage.include`: só conta arquivos carregados por teste (`vitest.config.ts`).
- 44 de 68 edges sem teste, incluindo `calcular-ferias`, `calcular-13-salario`, `gerar-guias`, `cnab-remessa`, `pix-lote`.
- Sem pgTAP; teste de isolamento de storage fora do CI; `rls-live` e E2E autenticado não bloqueiam merge.
- 11 `test.skip` condicionados a dados no E2E; k6 não roda.
- **Ações:** [A|B] `coverage.include: ['src/**/*.{ts,tsx}']` · [A|M] testes das edges de dinheiro · [A|M] RLS em job
  bloqueante.

### 18. Tipagem — 6/10

- `strict` ligado; `noUncheckedIndexedAccess` desligado (390 erros em produção se ligado).
- Produção: 77 `: any`, 41 `as any`, 195 `as unknown as`; 32 `supabase.from(...) as unknown as QueryBuilderType`
  (`cnabService.ts:121`, `calculoLoteService.ts:92-99`).
- `types.ts` sem 71 tabelas; 21 `(supabase as any).rpc`; 120 colunas `status: string`.
- **Ações:** [A|M] regenerar `types.ts` com gate e remover os 32 casts · [A|A] `noUncheckedIndexedAccess` por diretório
  (calculators, folha, cnab).

### 19. Validação — 5/10

- CPF só `min(11)` sem dígito verificador; PIS, telefone e CEP livres (`src/schemas/colaborador.ts:7-18`); CNPJ só regex
  (`src/schemas/common.ts:38-39`).
- 21 de 68 edges sem schema (inclui `admissao-publica`, `processar-ponto`, `validar-biometria`).
- Transições de status validadas por trigger em 8 entidades; mensagens PT-BR via `safeErrorMessage`.
- **Ações:** [A|B] dígito verificador de CPF/PIS/CNPJ no schema canônico · [M|M] zod nas 21 edges, públicas primeiro.

### 20. Operações/Processos — 5/10

- Fluxo escrito (`AGENTS.md`), template de PR, Dependabot semanal.
- Revisão independente zero: as últimas 30 PRs abertas e mergeadas pela mesma conta; ruleset com bypass `always` para
  ela; Scorecard Code-Review 0.
- 0 releases; CHANGELOG parado há 4 meses; semantic-release, commitlint e Renovate configurados mas sem execução.
- **Ações:** [A|B] conta/App separada para agentes e fim do bypass `always` (decisão do dono) · [M|B] release semanal
  com notas geradas.

### Desligamento do Bitrix24 (fora das notas)

O dono decidiu tirar o Bitrix24 do ecossistema. Pegada neste repo: edge `sincronizar-bitrix`, tabelas
`bitrix24_config` e `bitrix24_sync_logs`, colunas `bitrix_*`, `bitrix24Service`, painéis em
`src/components/integracoes/ConfigPanels.tsx` e `src/components/settings`, referências em `external-db-bridge`,
`integracao` e `_shared`. Ordem sugerida: desligar telas e sincronização → arquivar tabelas → remover colunas.
Pendente: definição do substituto.

## 3. Scorecard

| #   | Dimensão             | Nota    | Gap principal                                            |
| --- | -------------------- | ------- | -------------------------------------------------------- |
| 1   | Arquitetura          | 5       | Dois motores de folha; telas acessando o banco direto    |
| 2   | Autenticação         | 5       | MFA pouco adotado; achado aberto de lockout              |
| 3   | Autorização          | 4       | Escalonamento de privilégio aberto; policies sem empresa |
| 4   | Banco de Dados       | 5       | Ledger não confiável; índices; cron quebrado             |
| 5   | CI/CD                | 7       | E2E autenticado só após o merge                          |
| 6   | Integridade de Dados | 4       | Folha sem transação e divergente; cascata                |
| 7   | Documentação         | 4       | ~300 .md, maioria desatualizada                          |
| 8   | Infra/DevOps         | 5       | Sem staging; segundo caminho de DDL                      |
| 9   | Logging/Monitoring   | 3       | Erro do front não chega a lugar nenhum                   |
| 10  | Observabilidade      | 2       | Sem trace, métricas ou SLO medido                        |
| 11  | Lógica de Negócio    | 4       | IRRF divergente em férias, 13º e guias                   |
| 12  | Manutenibilidade     | 5       | Arquivos gigantes; cálculos e validadores duplicados     |
| 13  | Operacionalidade     | 4       | Sem kill switch nem runbook de rollback do front         |
| 14  | Performance          | 5       | Login pesado; folha em lote lenta; 2 caches              |
| 15  | Qualidade de Código  | 7       | Testes fora do lint; `any` liberado em módulos           |
| 16  | Segurança            | 6       | Uploads sem limite e sem checagem de conteúdo            |
| 17  | Testes               | 6       | Cobertura inflada; edges de dinheiro sem teste           |
| 18  | Tipagem              | 6       | Casts no acesso ao banco; `types.ts` defasado            |
| 19  | Validação            | 5       | CPF/PIS sem dígito verificador                           |
| 20  | Operações/Processos  | 5       | Zero revisão independente                                |
|     | **Nota ponderada**   | **4,9** | Média simples 4,85                                       |

## 4. Top 10 ações por ROI

| #   | Ação                                                                                   | Impacto/Esforço | Aprovação            |
| --- | -------------------------------------------------------------------------------------- | --------------- | -------------------- |
| 1   | IRRF de férias, 13º e guias via `_shared/irrf.ts` + testes 2026 (13º 2ª parcela 20/12) | A/B             | Escopo comum (edge)  |
| 2   | Corrigir o escalonamento de privilégio aberto (Autorização)                            | A/B             | Dono (DDL)           |
| 3   | Corrigir a permissão do achado de lockout (Autenticação)                               | A/B             | Dono (DDL)           |
| 4   | Corrigir o logger do front e unificar o `QueryClient`                                  | A/B             | Escopo comum (front) |
| 5   | Limites nos 14 buckets + magic bytes no upload público                                 | A/B             | Dono (DDL) + edge    |
| 6   | MFA obrigatório para admins + policy RESTRICTIVE `aal2`                                | A/M             | Dono                 |
| 7   | Escopar por empresa as ~12 policies por papel                                          | A/M             | Dono (DDL)           |
| 8   | Folha numa transação + constraint cabeçalho = Σ itens                                  | A/M             | Dono (DDL)           |
| 9   | Guias geradas a partir da folha fechada                                                | A/M             | Escopo comum (edge)  |
| 10  | Revisor obrigatório em `Production` + desligar Supabase Branching                      | A/B             | Dono                 |

## 5. Roadmap

- 🔴 **Quick wins (1–3 dias):** ações 1–5 e 10; dígito verificador de CPF/PIS; corrigir cron de retenção e triggers
  duplicados; `coverage.include` sobre `src`.
- 🟠 **Sprint 1 (1–2 semanas):** ações 6–9; E2E autenticado e RLS como checks obrigatórios; testes das edges de
  dinheiro; kill switch por módulo e runbook de rollback do front; auditoria em papéis e contas bancárias com retenção
  ≥ 5 anos.
- 🟡 **Sprint 2 (2–4 semanas):** motor de folha só no servidor lendo `parametros_fiscais`; staging; trace, RUM e
  telemetria do bridge; policies com `(select auth.uid())` e índices; regenerar `types.ts`; zod unificado; limpeza de
  docs.
- 🟢 **Backlog:** squash das migrations; quebrar god components; carga inicial < 300 KB gzip; desligamento do Bitrix24
  após definir o substituto; pen test.

## 6. Leitura geral

A base de proteção é boa: RLS em 100% das tabelas, dinheiro em tipo exato, CI com 10 checks e varreduras de segurança,
código sem erro de tipo. A nota cai pelo que fica fora dessas proteções: cálculo de IRRF divergente entre módulos,
falhas de autorização no banco, folha gravada sem transação, nenhum erro de produção chegando a alguém e tudo aprovado
pela mesma conta. O caminho para 7 está quase todo nos quick wins de banco e de cálculo; passar de 8 exige staging,
observabilidade real e um único motor de folha no servidor.
