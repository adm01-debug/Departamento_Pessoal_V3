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

> Última execução automática: 2026-12-09 (workflows-report.yml)

# Relatório de Workflows

| Workflow | Median (min) | P95 (min) | Runs |
|----------|-------------|-----------|------|
| Automação local | 11 | 28 | 40 |
| Branch Hygiene Audit | 4 | 5 | 5 |
| Canonical Supabase — Edge Functions | 15 ⚠️ | 27 | 41 |
| Canonical database — scoped migrations | 1 | 5 | 50 |
| Canonical database — read-only security probes | 58 ⚠️ | 34282 | 26 |
| Canonical database — read-only SQL diagnostic | 1 | 8 | 50 |
| Continuous Integration & Delivery | 33 ⚠️ | 55 | 38 |
| Contexto para agentes de IA (10 min) | 11 | 23 | 30 |
| DB Migration Tests (PLANO_100) | 0 | 7 | 34 |
| Manual & Preview Deploy | 12 | 29 | 43 |
| E2E Tests (Playwright) | 12 | 28 | 41 |
| Gitleaks | 11 | 24 | 40 |
| Environment Healthcheck | 0 | 16 | 50 |
| Inventário do estado real (semanal) | 1 | 3 | 8 |
| .github/workflows/main.yml | 0 | 0 | 3 |
| Notifica falha na main | 2 | 6 | 18 |
| OSSF Scorecard | 1 | 1 | 8 |
| Post-deploy smoke | 19 ⚠️ | 23 | 6 |
| Ruleset sync | 0 | 376 | 11 |
| Security Scan & Code Quality | 17 ⚠️ | 31 | 40 |
| Settings Guard | 0 | 6 | 28 |
| Temp Prettier Dump | 0 | 2 | 6 |
| Workflow lint (actionlint) | 12 | 27 | 40 |
| Workflows report | 1 | 16 | 8 |
| Copilot | 5 | 15 | 20 |
| Copilot cloud agent | 2 | 2 | 2 |
| Dependabot Updates | 4 | 92 | 50 |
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
