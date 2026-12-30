# Workflows — Status de Duração

> Atualizado em: 15/10/2026 (Sessão 9, W92)
> Metas: PR docs-only ≤ 4 min | PR de código ≤ 12 min | Push main ≤ 15 min

## Script de relatório

O script `scripts/report-workflows.mjs` está funcional e gera uma tabela com
mediana/P95 de duração e taxa de falha dos últimos 50 runs por workflow.

Para gerar o relatório ao vivo:

```bash
GITHUB_TOKEN=<seu-token> node scripts/report-workflows.mjs
```

Sem token: modo offline (mostra apenas as metas, sem dados reais).

### Automação (W92)

`.github/workflows/workflows-report.yml` roda o script semanalmente
(quarta-feira, cron) e também sob `workflow_dispatch`. A saída é injetada
entre os marcadores abaixo via `scripts/update-workflows-status.mjs`; se o
conteúdo mudar (`git diff --quiet`), o workflow cria uma branch dedicada,
comita e abre um PR com `gh pr create` — nunca abre PR vazio.

<!-- REPORT:START -->

> Última execução automática: 2026-12-30 (workflows-report.yml)

# Relatório de Workflows

| Workflow | Median (min) | P95 (min) | Runs |
|----------|-------------|-----------|------|
| Agendador Edge | 1 | 11 | 50 |
| Automação local | 4 | 14 | 45 |
| Banco pendente | 0 | 8 | 49 |
| Branch Hygiene Audit | 4 | 8 | 12 |
| Canonical Supabase — Edge Functions | 8 | 44 | 43 |
| Canonical database — scoped migrations | 3 | 18 | 49 |
| Canonical database — read-only security probes | 4 | 5316 | 26 |
| Canonical database — read-only SQL diagnostic | 1 | 8 | 50 |
| Continuous Integration & Delivery | 21 ⚠️ | 49 | 37 |
| Contexto para agentes de IA (10 min) | 7 | 34 | 50 |
| DB Migration Tests (PLANO_100) | 2 | 157083 | 34 |
| Manual & Preview Deploy | 5 | 12 | 45 |
| E2E Tests (Playwright) | 6 | 12 | 45 |
| Caminhos protegidos (CODEOWNERS) | 54 ⚠️ | 56 | 3 |
| Gitleaks | 4 | 12 | 46 |
| Grafo do Graphify (diario) | 3 | 46 | 8 |
| Environment Healthcheck | 2 | 138 | 50 |
| Inventário do estado real (semanal) | 1 | 16 | 12 |
| .github/workflows/main.yml | 0 | 0 | 3 |
| Notifica falha na main | 0 | 8 | 46 |
| OSSF Scorecard | 1 | 2 | 11 |
| Post-deploy smoke | 6 | 11 | 8 |
| Ruleset sync | 0 | 27 | 29 |
| Security Scan & Code Quality | 9 | 18 | 42 |
| Settings Guard | 0 | 43 | 50 |
| Temp Prettier Dump | 0 | 2 | 6 |
| Workflow lint (actionlint) | 11 | 40 | 46 |
| Workflows report | 1 | 16 | 11 |
| Copilot | 5 | 15 | 20 |
| Copilot cloud agent | 2 | 2 | 2 |
| Dependabot Updates | 8 | 94 | 47 |
| Dependency Graph | 1 | 1 | 4 |

<!-- REPORT:END -->

## Workflows registrados (13 no total)

| Workflow                 | Arquivo                      | Descrição                                    |
| ------------------------ | ---------------------------- | -------------------------------------------- |
| CI                       | ci.yml                       | 12 jobs: typecheck, lint, testes, edge, etc. |
| Deploy                   | deploy.yml                   | Build + bundle budget (Vercel)               |
| Security                 | security.yml                 | CodeQL + npm audit produção                  |
| E2E                      | e2e.yml                      | Playwright público (PR) + autenticado (main) |
| Healthcheck              | healthcheck.yml              | Healthcheck a cada 6h                        |
| Post-deploy smoke        | post-deploy-smoke.yml        | healthcheck.sh após deploy produção          |
| Canonical Probes         | canonical-probes.yml         | Probes RV-01–04 no canônico (diário)         |
| Canonical Migrations     | canonical-migrations.yml     | Migrations no canônico (validate/apply)      |
| Canonical Edge Functions | canonical-edge-functions.yml | Deploy Edge Functions no canônico            |
| Canonical SQL Diag       | canonical-sql-diag.yml       | Diagnóstico SQL read-only no canônico        |
| Ruleset Sync             | ruleset-sync.yml             | Compara ruleset vivo × baseline (semanal)    |
| Workflow Lint            | workflow-lint.yml            | actionlint + shellcheck nos workflows        |
| OSSF Scorecard           | ossf-scorecard.yml           | Supply-chain score (semanal)                 |
| Workflows Report         | workflows-report.yml         | W92 — relatório de duração/P95 (semanal)     |

## Artifacts — Limpeza (W56)

Executada em 15/10/2026. Total encontrado: 478 artifacts.
Artifacts anteriores a 01/10/2026: 134.
Deletados (limite 20): 20 mais antigos (criados entre 08/08/2026 e 25/08/2026).

Restam ~114 artifacts anteriores a 01/10/2026 a limpar em execuções futuras.

## Próximos passos

- Executar relatório ao vivo com GITHUB_TOKEN para popular tabela de duração/P95
- Continuar limpeza de artifacts antigos (restam ~114 anteriores a 01/10/2026)
