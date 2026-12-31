# Arquitetura, CI/CD e governança — referência para agentes

Ler quando mexer em CI, `.github/workflows/`, governança da `main`, deploy, headers de produção ou no gateway
`external-db-bridge`. Resumo das regras de CI/deploy/gateway nas seções 6 e 8 do `AGENTS.md` (headers de produção só aqui); aqui está o detalhe.

> Extraído do antigo `CLAUDE.md` (estado documentado em 19/10/2026) em 07/11/2026. Regras operacionais
> vivem em `AGENTS.md`; este arquivo é referência. Para o estado real (rotas, banco, edges) use o contexto
> gerado (`docs/contexto/` na branch `contexto`, `inventario/estado/`) — se divergir, o gerado vence.

## Stack

| Camada    | Tecnologia                                  | Versão |
| --------- | ------------------------------------------- | ------ |
| Runtime   | Node.js (Docker)                            | 22 LTS |
| Linguagem | TypeScript (strict)                         | 6.0.3  |
| Framework | React                                       | 19.2.8 |
| Build     | Vite                                        | 8.1.4  |
| Pacotes   | npm (único — `package-lock.json`, W03)      | 10.x   |
| Testes    | Vitest                                      | 4.1.10 |
| E2E       | Playwright                                  | 1.61.1 |
| Estilos   | Tailwind CSS                                | 4.3.3  |
| Banco     | Supabase (self-hosted) + External DB Bridge |        |

Projeto Supabase canônico: `frjbfeamybqsejlvmqbl` (`supabase/config.toml`). `verify_jwt` é deny-by-default:
toda função não listada no `config.toml` exige JWT; só endpoints deliberadamente públicos ficam com
`verify_jwt = false`, cada um com justificativa no próprio arquivo.

## Estrutura de pastas

```
/
├── src/                          # React + TS: components/, hooks/, lib/, pages/, services/, types/
├── supabase/
│   ├── functions/                # Edge Functions (Deno)
│   │   ├── external-db-bridge/   # Gateway principal (POST-only)
│   │   ├── calcular-folha/ calcular-ferias/ calcular-rescisao/ ...
│   │   └── _shared/              # Código compartilhado (authz, csrf, idempotency, inss, irrf, logger...)
│   └── migrations/               # Migrações SQL
├── infra/
│   ├── runbooks/                 # Operação: MIGRATIONS, CANONICAL_WORKFLOWS, BRIDGE_PERFORMANCE,
│   │                             #   ROTACAO_SEGREDOS, ROLLBACK_SCHEMA, BREAK_GLASS, VERCEL_CONFIG...
│   └── github/                   # ruleset-main.json, action-pins.json, labels.json, apps.md
├── .github/workflows/            # GitHub Actions (ver tabela abaixo)
├── scripts/                      # Build/audit, inventario/, ai-context/, regras_negocio/, tests/, ci/
├── inventario/estado/            # banco.json, rotas.json, edges.json (gerados)
├── docs/                         # Documentação externa (histórico; AGENTS.md vence)
├── e2e/                          # Playwright
└── public/                       # Assets estáticos
```

## Workflows (`.github/workflows/`)

| Workflow                                               | Gatilho                                | Ações                                                                                                                                                           |
| ------------------------------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ci.yml**                                             | push/PR/workflow_dispatch              | typecheck, lint, testes, edge-functions, security-config, migrations P0, db-integrity (+live), npm audit, dependency-review, Lighthouse                         |
| **deploy.yml**                                         | PR / workflow_dispatch                 | Build + bundle budget (`scripts/.bundle-budget.json`); deploy real é pela integração Git da Vercel                                                              |
| **security.yml**                                       | push/PR/schedule/dispatch              | CodeQL + npm audit de produção + OSSF Scorecard                                                                                                                 |
| **e2e.yml**                                            | push/PR/dispatch                       | Playwright público (PR) + autenticado (main e dispatch)                                                                                                         |
| **healthcheck.yml**                                    | schedule (*/6h)/dispatch               | Healthcheck de produção + abre issue se falhar                                                                                                                  |
| **post-deploy-smoke.yml**                              | deployment_status                      | `scripts/healthcheck.sh` contra o deploy de produção                                                                                                            |
| **canonical-probes.yml**                               | schedule/workflow_call/dispatch        | Probes RV-01–04 no canônico; issue automática em falha/recuperação                                                                                              |
| **canonical-migrations.yml**                           | workflow_dispatch                      | Migrations no canônico: `validate` (BEGIN…ROLLBACK) e `apply` (exige hash validado + `confirm_project_ref`); ledger dinâmico + sidecars `.verify.sql`           |
| **canonical-edge-functions.yml**                       | push (functions, config.toml)/dispatch | Deploy incremental das Edge Functions no canônico — automático no merge em `main`, `deno check` + dry-run em PR (ver seção "Deploy canônico de Edge Functions") |
| **canonical-sql-diag.yml**                             | workflow_dispatch                      | Diagnóstico SQL read-only no canônico                                                                                                                           |
| **ruleset-sync.yml**                                   | schedule/dispatch                      | Compara o ruleset vivo com `infra/github/ruleset-main.json`                                                                                                     |
| **workflow-lint.yml**                                  | PR (.github/**)/dispatch               | actionlint + shellcheck + zizmor                                                                                                                                |
| **contexto.yml**                                       | push main/schedule (10 min)/dispatch   | Contexto para agentes → branch `contexto` (codigo/ + supabase/ + regras/ + índice)                                                                              |
| **inventario-estado-semanal.yml**                      | schedule (seg 10:23 UTC)/dispatch      | `inventario/estado/*.json` → PR automático com auto-merge                                                                                                       |
| gitleaks.yml, ossf-scorecard.yml, workflows-report.yml | —                                      | Segredos vazados, scorecard, relatório semanal de workflows                                                                                                     |

## Deploy canônico de Edge Functions

O que acontece depois de mergear uma mudança em `supabase/functions/**` (medido em 13/12/2026):

- `canonical-edge-functions.yml` dispara no `push` de `main` (paths `supabase/functions/**` e `supabase/config.toml`).
- O job `deploy` declara `environment: production`, cujo gate real hoje é **apenas `branch_policy` custom com `main`** e **zero `required_reviewers`** (`gh api repos/adm01-debug/Departamento_Pessoal_V3/environments/Production`). Resultado: o deploy **roda sozinho no merge**, sem "Approve".
- O job `dry-run` de PR só faz `deno check` + diff do inventário: `if: github.event_name != 'pull_request'` no `deploy` garante que PR nunca entra no environment.
- Se `required_reviewers` for adicionado ao environment (mudança de configuração no GitHub, não versionada no repositório), o run passa a **esperar aprovação manual**: enquanto ninguém aprovar, as funções mergeadas **não estão no ar**. Passo manual nesse cenário: Actions > run de `canonical-edge-functions.yml` > `Review deployments` > aprovar `Production`. O primeiro passo do job (`Gate do environment Production`) escreve esse aviso no `GITHUB_STEP_SUMMARY` de todo run.
- Smoke pós-deploy: `POST /functions/v1/external-db-bridge` precisa responder `200`; falha abre issue `canonical-deploy` com o SHA do último deploy verde para rollback por `workflow_dispatch` (`ref` = SHA anterior, `functions` vazio).
- Canal de WhatsApp pelo Zapp (`_shared/canalWhatsapp.ts`), contrato resgatado de `resgate/20261223/NAO-COMMITADO-4c40119`: `ZAPP_MENSAGENS_URL` = `<projeto-zapp>/functions/v1/external-send-message`; `ZAPP_MENSAGENS_SECRET` = a chave deste projeto (`departamento_pessoal`) em `external_project_keys` do Zapp (no legado, `EXTERNAL_SEND_SECRET`), enviada no header `x-cron-secret`. Nunca usar o `CRON_SECRET` nem a service_role do Zapp: chave errada = 401 e a mensagem não sai.

## Governança do `main`

- Regras de merge: squash-only, delete branch on merge, allow update branch.
- Ruleset `main` (ID 21934736): 10 required status checks, 0 aprovações; revisão de code owner só nos caminhos
  de `.github/CODEOWNERS` (`.github/`, `infra/`, `supabase/migrations/`, `supabase/config.toml`,
  `external-db-bridge/`, `_shared/`, Dockerfiles, `nginx.conf`, `vercel.json`, `.npmrc`). Baseline em
  `infra/github/ruleset-main.json`, validado por `ruleset-sync`.
- Supply chain: `sha_pinning_required`, allowlist de Actions (github_owned + verified + `denoland/*`,
  `supabase/*`, `ossf/*`, `dorny/*`, `zizmorcore/*`), pins offline em `infra/github/action-pins.json`.
- Vars públicas (`VITE_SUPABASE_URL`, anon key) ficam em `vars.*`, não em secrets. `SUPABASE_DB_URL` está no
  environment Production. CI de auditoria usa `SUPABASE_DB_URL_READONLY` (role `ci_auditor`, só catálogo).
- `workflows-report.yml`: PRs criadas com `GITHUB_TOKEN` não disparam `pull_request` (limitação do GitHub).

## Segurança do gateway `external-db-bridge`

```
POST-only gateway
├── JWT validation (getUser()) para writes
├── CSRF fail-closed (verifyCsrf) — `if (!csrf.ok) return csrf.response ?? jsonError(403, ...)`
├── Rate limiting (120 writes/600 reads por sessão e 120 anon por IP, por min) — writes retornam 503 sem SERVICE_ROLE_KEY
├── Tenant isolation (empresa_id scope)
├── TABLE_DENYLIST (27 tabelas, inclui supabase_migrations e pg_catalog sensíveis)
├── RPC_ALLOWLIST (97 RPCs — expandida a cada wave)
├── SQL injection prevention (isSafeTableName/Column/OrderColumn/FilterColumn + DANGEROUS_TOKENS)
├── trace_id validado (≤128, /^[A-Za-z0-9_:@.-]+$/)
├── .single() query support · Payload cap (256KB)
└── Telemetry batch + error tracking com severidade (SLOW/VERY_SLOW)
```

Código: `supabase/functions/external-db-bridge/index.ts` + `_shared/validation.ts`. Runbook de desempenho:
`infra/runbooks/BRIDGE_PERFORMANCE.md`.

## Headers de produção

CSP, HSTS, COOP/CORP, Permissions-Policy e `X-Robots-Tag: noindex` em `vercel.json`; equivalente para Docker
em `nginx.conf`. Mudanças nesses arquivos exigem code owner.

## Teto de linhas do PostgREST

**O teto é 1000 linhas. Medido, não estimado.** Quando a consulta não declara `limit` nem `range`, o
PostgREST devolve no máximo 1000 linhas e **não dá erro** — só sinaliza no header `Content-Range:
0-999/<total>`. Quem não lê esse header acha que recebeu tudo.

Medição em produção (`frjbfeamybqsejlvmqbl`), 2026-12-07, via `GET /rest/v1/<tabela>?select=id` sem `limit`:

| Tabela              | Linhas reais | Linhas retornadas | `Content-Range` |
| ------------------- | ------------ | ----------------- | --------------- |
| `audit_log_unified` | 26.359       | **1000**          | `0-999/26359`   |
| `audit_log`         | 1.260        | **1000**          | `0-999/1260`    |

O parâmetro `pgrst.db_max_rows` **não existe no banco** (`SHOW` retorna `42704: unrecognized configuration
parameter`; `pg_settings` e `pg_db_role_setting` não têm nenhuma linha `pgrst*`). O teto é aplicado pela
plataforma Supabase, no gateway — não é ajustável por SQL. **Não tente mudar.** Alterar o teto mascara o
bug de paginação em vez de corrigi-lo.

### Regra

> **Nenhuma leitura que possa crescer com o número de colaboradores pode depender do teto.**
> Ou pagina até o fim (padrão `lerCatalogo` em `supabase/functions/ingest-ponto-rep/index.ts:12`), ou
> declara `.range()` explícito e trata a continuação.

### Consequência prática

- Uma consulta que hoje devolve `1000` parece "funcionando" com 900 colaboradores e **quebra silenciosamente**
  no 1001º. Foi essa a causa do colaborador 1001 sumir dos seletores.
- `pageSize: 1000` (`src/services/colaboradorService.ts:321`, `src/pages/ColaboradoresPage.tsx:210`,
  `src/pages/DocumentosPage.tsx:111`) pega **exatamente o teto**, sem folga: se o teto da instância cair
  para 999, a página volta curta e o loop termina antes do fim.
- `LOTE_BATIDAS = 1000` em `supabase/functions/gerar-afd/index.ts:17` já documenta essa armadilha no
  comentário do código: _"Um lote maior que o limite da instância retornaria página curta e o loop
  `length < LOTE` terminaria cedo, omitindo marcações do AEJ."_
- Para provar que uma resposta está completa, compare `quantidade_recebida` com o total de `Content-Range`
  (`0-999/26359` → faltam 25.359). Sem isso, não há como distinguir "acabou" de "foi cortado".

## Comandos úteis

```bash
npm run dev · npm run build · npm run ci:verify · npm run test · npm run test:e2e
npx tsc --noEmit                      # typecheck (config raiz = o que o CI roda)
npm ci · npm outdated · npm ls
git fetch --prune · git branch -d <branch>
docker build -t dp-v2 . · docker compose up
```

**Variáveis de servidor das Edge Functions (etapa 210).** O `.env.example` lista, só por nome e
comentadas, todas as chaves que as funções leem com `Deno.env.get(...)`. A conferência é o diff
entre o código e o arquivo:

```bash
comm -23 \
  <(grep -rhoE "Deno\.env\.get\(.[A-Z0-9_]+" supabase/functions --include=*.ts \
     | grep -oE "[A-Z0-9_]{3,}" | sort -u) \
  <(grep -oE "^#? ?[A-Z0-9_]{3,}" .env.example | tr -d "# " | sort -u)
```

Saída vazia = documentação em dia. Qualquer nome listado ali é uma variável de produção que
ninguém documentou.

## Agendamento de tarefas periódicas

Há dois mecanismos, e a escolha entre eles é deliberada:

- **`pg_cron` no banco** (42 jobs ativos) — usado quando a tarefa é SQL puro, sem HTTP: expurgo,
  recálculo, alertas que só escrevem tabela. Ex.: job `alertar-coletores-ponto-parados` a cada 15 min.
- **GitHub Actions chamando a edge function** — usado quando a tarefa precisa da edge (regra de negócio
  em TypeScript, envio de e-mail, chamada a API externa) e o segredo já existe no repositório.
  Ex.: `.github/workflows/agendador-edge.yml` aciona `processar-agendamentos` a cada 15 min com
  `X-Cron-Secret`.

Regra: antes de criar um `cron.job` novo, confira `SELECT jobname, schedule FROM cron.job` — agendamento
não versionado (job criado à mão no painel) não aparece em revisão e se perde no próximo restore. O
caminho suportado é a migration para SQL e o workflow para edge.

## Rótulo de campo acessível

Todo campo de formulário tem um rótulo lido por leitor de tela e clicável. O padrão do projeto é:

```tsx
const id = useId();

<div className="space-y-2">
  <Label htmlFor={id}>Data de Início</Label>
  <Input id={id} type="date" {...register('data_inicio')} />
</div>;
```

- `useId()` do React, não id literal: o mesmo formulário pode aparecer duas vezes na tela (diálogo + painel)
  e id repetido quebra a associação.
- Campo sem rótulo visível (busca, filtro) usa `aria-label`.
- Para `Select`, o `htmlFor` aponta para o `id` do `SelectTrigger`.
- Não troque o `<Label>` do Radix por `<label>` nativo: o Radix já move o foco no clique.

Modelo completo em `src/components/afastamentos/AfastamentoForm.tsx`; utilidades em
`src/components/forms/`. A regra `jsx-a11y/label-has-associated-control` só pode ser ligada no ESLint
depois que o restante dos rótulos for migrado.
