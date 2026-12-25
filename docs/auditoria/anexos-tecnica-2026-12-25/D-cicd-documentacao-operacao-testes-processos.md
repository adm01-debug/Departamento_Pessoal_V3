# Auditoria estática — Departamento Pessoal V3 — Bloco D

> Anexo da [auditoria técnica de 25/12/2026](../AUDITORIA_TECNICA_2026-11-28.md). Leitura do código, feita antes da conferência ao vivo: as
> notas são sugestões da frente e valem as do relatório. Os pontos marcados "CONFIRMAR NO BANCO" foram respondidos no
> [índice dos anexos](./README.md).

Dimensões: **5 CI/CD · 7 Documentação · 13 Operacionalidade · 17 Testes · 20 Operações**
Base: clone raso de `main` @ `171b09e` (25/12/2026), somente leitura. Nada foi instalado nem executado
(sem `npm ci`, `tsc`, `vitest`, `playwright`, `deno`). Tudo o que depende de execução real (runs do
Actions, ruleset vivo, deploy da Vercel, secrets existentes) está marcado **NÃO VERIFICADO**.
O que li no repositório foi tratado como dado. `AGENTS.md` traz instruções para agentes de IA
(fluxo de git, "mergeie sem aprovação" etc.): são regras do projeto, registradas aqui como evidência
de processo; nenhum arquivo tentou me dar ordem fora disso.

| #   | Dimensão              | Nota sugerida | Nota em 13/11 (`AUDITORIA_10_10.md`) |
| --- | --------------------- | ------------- | ------------------------------------ |
| 5   | CI/CD                 | **7,3**       | 8,5                                  |
| 7   | Documentação          | **5,5**       | 8,0                                  |
| 13  | Operacionalidade      | **5,7**       | 8,0                                  |
| 17  | Testes                | **7,3**       | 8,5                                  |
| 20  | Operações (processos) | **6,5**       | 7,5                                  |

As notas caem em relação a 13/11 não porque o repo piorou (o CI melhorou), mas porque a auditoria
anterior deu crédito a itens que os arquivos não sustentam (ex.: "docs ~40 arquivos" quando são 445,
"msw" quando não há um único import, "backup.sh" que aponta para `localhost`).

---

## 5. CI/CD

**Nota sugerida:** 7,3/10 — O pipeline de PR é dos mais completos que se vê em projeto deste porte:
13 jobs em `ci.yml`, 98/98 actions pinadas por SHA, token mínimo, ratchets, CodeQL, gitleaks,
SBOM, provenance e alerta por issue. Perde pontos no que o 10/10 exige: **não existe staging**, a
produção (front e Edge Functions) publica no merge **sem gate de aprovação**, o rollback das edges que o próprio workflow ensina não é executável, o E2E
autenticado é pós-merge e não bloqueia, o versionamento semântico é configuração morta e a migration depende de uma
lista de 166 arquivos escrita à mão dentro do YAML.

### Checklist

| Item                                 | Status | Evidência                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build automatizado                   | ✅     | `deploy.yml:16-106` (job `Build`, check obrigatório) + `ci.yml:325-326` (build no job Lighthouse)                                                                                                                                                                                                                                                                                            |
| Lint + format                        | ✅     | `ci.yml:131-132` (`lint:ci` = `eslint --max-warnings=1`, `package.json:47`), `ci.yml:176-177` (lint das edges, `--max-warnings=0`), `ci.yml:178-182` (prettier só nos arquivos alterados; em push na main é no-op declarado)                                                                                                                                                                 |
| Testes no pipeline                   | ✅     | `ci.yml:207-214` (vitest + cobertura), `ci.yml:379-392` (deno test das edges), `ci.yml:545-551` (simulação de migrations em Postgres descartável, 3 shards), `ci.yml:206` (testes dos scripts de CI)                                                                                                                                                                                         |
| Type checking                        | ✅     | `ci.yml:108-113` (src, tests, e2e) + `ci.yml:373-378` (`deno check` de todas as edges)                                                                                                                                                                                                                                                                                                       |
| Security scan                        | ✅     | `security.yml:29-50` (CodeQL security-extended), `ci.yml:773-780` (npm audit prod e dev, bloqueante), `ci.yml:796-799` (dependency-review, nega GPL/AGPL), `gitleaks.yml:53-62`, `security.yml:62-67` (SBOM Syft), `ossf-scorecard.yml`, `workflow-lint.yml` (actionlint + zizmor)                                                                                                           |
| Preview/staging por PR               | ⚠️     | Preview existe só pela integração Git da Vercel (`deploy.yml:32-34,103-106`); **não há staging**: o preview e os testes de PR falam com o Supabase de produção (`e2e.yml:70`), e `infra/runbooks/RECONCILIACAO_DRIFT_MIGRATIONS.md:93` registra "O projeto hospedado de staging ainda não foi fornecido"                                                                                     |
| Deploy de produção com approval gate | ⚠️     | Front: Vercel automático no merge (`AGENTS.md:85`). Edges: automático no push em `main` (`canonical-edge-functions.yml:14-17`), environment `production` com **zero** revisores (`canonical-edge-functions.yml:6-9`, `docs/agentes/arquitetura.md:76`). Migrations: manual por `workflow_dispatch`, só a partir de `main`, com `confirm_project_ref` (`canonical-migrations.yml:4-19,46-58`) |
| Rollback automatizado ou documentado | ❌     | Edges: a issue automática dá o SHA do último deploy verde, mas o passo a passo **não funciona** (evidência 11). Front: **sem runbook**; `scripts/rollback.sh:7-10` só imprime erro e sai 1. Schema: forward-only, runbook `infra/runbooks/ROLLBACK_SCHEMA.md:1-39`                                                                                                                           |
| Semantic versioning e changelog      | ❌     | `release.config.js` e `releaserc.json` duplicados e divergentes; `semantic-release` não está em `package.json` nem em nenhum workflow (`grep` vazio); `releaserc.json` sem o ponto inicial nem seria lido. `package.json:3` = 18.0.1; `CHANGELOG.md:3` = 22.0.0 de 27/07/2026, com entradas fora de ordem (`CHANGELOG.md:3,79,127`)                                                          |
| Cache de dependências                | ✅     | `setup-node` com `cache: npm` (`ci.yml:104`), cache do Deno (`ci.yml:366-372`), cache do Playwright (`e2e.yml:81-88`)                                                                                                                                                                                                                                                                        |
| Notificação de falha                 | ⚠️     | `notifica-falha-main.yml:13-34` vigia 18 workflows e abre/fecha issue; `healthcheck.yml`, `e2e.yml:286-307`, `post-deploy-smoke.yml:102-116` idem. É só issue no GitHub: não há canal de empurrão (WhatsApp/e-mail) para o dono, que não é dev                                                                                                                                               |
| Branch protection                    | ⚠️     | `infra/github/ruleset-main.json:12-50`: PR obrigatório, histórico linear, 12 checks, `strict: true`; **0 aprovações** (`:19`), code owner só nos caminhos de `.github/CODEOWNERS:6-34`, e o dono com `bypass_mode: always` (`:51`). O ruleset vivo: NÃO VERIFICADO                                                                                                                           |

### Evidências principais

1. **Higiene de supply chain exemplar.** 98 `uses:` e 98 com SHA de 40 hex (`grep -hE 'uses:' .github/workflows/*.yml | grep -vE '@[0-9a-f]{40}'` = 0). `persist-credentials: false` em todo checkout de `ci.yml`. `permissions: contents: read` no topo de todos; escrita só no job que precisa. `npm ci --ignore-scripts` em todo lugar. Provenance assinada do `dist/` (`deploy.yml:88-95`).
2. **Gates que só descem (ratchets).** `ci.yml:133-175`: `any` por diretório, `any` em testes, warnings por regra, asserção fraca, migration nova sem sidecar `.verify.sql`, Edge Function nova sem teste, drift tipos × migrations, mapa de colunas em dia.
3. **O defeito "gate verde sem consultar o banco" da `AUDITORIA.md` foi tratado, com três resíduos.**
   - Corrigido: os auditores de banco recebem `--require-db` (`ci.yml:658,680,688,697,709,716,746`), o job `edge-functions` nunca fica "skipped" (`ci.yml:438-440`), `db-integrity` foi separado em estático e live (`ci.yml:562-587`).
   - Resíduo A — `ci.yml:634-644`: sem o secret de banco, o check obrigatório "Integridade do banco canônico (live)" marca `skip_live=true`, emite só `::warning::` e termina verde executando apenas dois testes de contrato (`ci.yml:721,727`). Se o secret for apagado ou rotacionado errado, o gate volta a passar sem olhar o banco.
   - Resíduo B — `ci.yml:416-421`: os testes de isolamento multi-tenant de `supabase/tests/` saem com `exit 0` e um `::notice::` quando faltam `TEST_SUPABASE_URL/TEST_ANON_KEY/TEST_SERVICE_ROLE_KEY`. `docs/qa/05-PROGRESSO.md:347-350` afirma que esses secrets não existem: o passo é verde e não prova nada.
   - Resíduo C — em PR os gates `audit-secdef-authz` e `audit-schema-drift` viram aviso (`ci.yml:709,746`); a reprovação real só acontece depois do merge, com a main já vermelha.
4. **E2E autenticado não protege o merge.** Roda só em push na main (`e2e.yml:119-121`), não está entre os 12 checks do ruleset, e `docs/agentes/decisoes-e-gaps.md:157-198` registra que está vermelho na main desde 18/11/2026 (11 de 87 falham por falta de dado no seed). Estado atual do run: NÃO VERIFICADO.
5. **Produção sem ensaio.** Merge = produção para front e edges. Uma mudança em `supabase/functions/calcular-folha/` não está em `CODEOWNERS` (só `external-db-bridge/` e `_shared/`, `.github/CODEOWNERS:14-15`): entra com 0 revisão humana, sem staging, e é publicada sozinha.
6. **Migrations: processo seguro, mas artesanal.** `canonical-migrations.yml:133-739` carrega a lista fechada de **166** arquivos dentro do YAML (`awk 'NR>=133&&NR<=730' | grep -cE '^\s+[0-9]{14}_.*\.sql'`). Cada lote exige PR em `.github/` (code owner). O runbook manda **substituir** a lista (`infra/runbooks/MIGRATIONS.md:33-36`) e o workflow **acumula** e pula pelo ledger: documento e código se contradizem. O `validate` roda o lote inteiro em `BEGIN…ROLLBACK` **no banco de produção** (`canonical-migrations.yml:739-760`) e não achei `lock_timeout`/`statement_timeout` no arquivo (`grep -n` vazio): um `ALTER TABLE` no dry-run segura lock em produção até o fim do lote.
7. **Janela de inconsistência entre código e schema.** Front e edges publicam no merge; a migration espera dispatch manual. O gate de drift reprova a main depois do merge (`ci.yml:728-746`), o que detecta, mas não evita, código no ar apontando para coluna que ainda não existe (a auditoria de 13/11 listava 4 drifts assim em produção).
8. **`strict_required_status_checks_policy: true` sem fila de merge** (`ruleset-main.json:33`). Com dezenas de PRs por dia, cada merge invalida todas as outras PRs, que precisam atualizar a branch e rodar de novo ~15 jobs. É a explicação estrutural da "fila congestionada" que a auditoria de 13/11 atribuiu a runners.
9. **Runners:** só GitHub-hosted — 26 `ubuntu-latest` + 16 `ubuntu-24.04` (`grep -h 'runs-on'`). Nenhum self-hosted.
10. **Resíduos de configuração morta:** `commitlint.config.js` sem o pacote instalado e sem hook `commit-msg` (`.husky/` só tem `pre-commit`); o próprio `type-enum` não aceita `infra:`, que `AGENTS.md:103` manda usar. `renovate.json` convive com `.github/dependabot.yml` (o inventário de apps `infra/github/apps.md` não lista Renovate). `.github/toolchain.json` diz Playwright 1.64.1; `package.json:167` usa 1.65.2. `deno-version: v2.x` flutuante (`ci.yml:365`), com a razão documentada.

11. **O rollback documentado das Edge Functions não é executável.** A issue automática (`canonical-edge-functions.yml:388`), o comentário do input (`:33-40`) e `docs/agentes/arquitetura.md:79` mandam disparar o workflow com `ref` = SHA anterior e `functions` vazio. Mas: (a) o `workflow_dispatch` só declara os inputs `confirm_project_ref` e `functions`; não existe `ref`; (b) o `actions/checkout` do job `deploy` (`:135-138`) não recebe `ref`, usa o do evento; (c) o dispatch do GitHub aceita nome de branch ou tag, não um SHA solto; (d) mesmo criando uma branch no SHA antigo, o environment `production` só libera `main` (`:6-9`); (e) com `functions` vazio, o escopo é o diff contra o último deploy verde (`:190-216`), que no SHA verde dá zero função. O caminho que funciona hoje é PR de revert na `main`. Conclusão tirada da leitura do YAML; não disparei o workflow.

### Gaps para 10/10

- G5.0 Rollback de Edge Function ensinado na hora do incidente não funciona.
- G5.1 Sem staging e sem gate de aprovação para produção.
- G5.2 E2E autenticado fora do caminho do merge e vermelho há semanas (segundo o próprio repo).
- G5.3 Três caminhos de "verde por omissão" (resíduos A, B, C).
- G5.4 Lista de migrations dentro do YAML; dry-run com lock em produção.
- G5.5 Versionamento/changelog inexistentes na prática.
- G5.6 Sem fila de merge com política estrita.
- G5.7 Notificação só por issue.
- G5.8 Configuração morta (commitlint, renovate, releaserc duplicado, toolchain.json defasado).

### Ações corretivas

**A5.0 — Rollback de edge que funcione** · Impacto Alto · Esforço Baixo · Tipo Config
`canonical-edge-functions.yml`: criar o input e usá-lo só para ler o código das funções, mantendo o dispatch a partir de `main`:

```yaml
      rollback_sha:
        description: 'SHA (já integrado em main) cujo código das funções será republicado. Vazio = deploy normal.'
        required: false
        type: string
        default: ''
# passo novo, logo depois do checkout:
      - name: Código do SHA de rollback
        if: inputs.rollback_sha != ''
        env: { SHA: '${{ inputs.rollback_sha }}' }
        run: |
          set -euo pipefail
          [[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo '::error::informe o SHA completo'; exit 1; }
          git merge-base --is-ancestor "$SHA" origin/main || { echo '::error::SHA fora da main'; exit 1; }
          git restore --source "$SHA" --staged --worktree -- supabase/functions supabase/config.toml
```

No passo de escopo, com `rollback_sha` preenchido, usar `TARGETS="$ALL_SLUGS"`. Corrigir o texto da issue (`:388`), do input (`:33-40`) e de `arquitetura.md:79`.
Aceite: ensaio em staging republica o inventário de um SHA anterior e o smoke passa; tempo registrado.

**A5.1 — Projeto Supabase de staging + gate de produção** · Impacto Alto · Esforço Médio · Tipo Config/Processo
Arquivos: `e2e.yml`, `ci.yml`, `canonical-migrations.yml`, `canonical-edge-functions.yml`, environments do GitHub.
Criar um projeto Supabase `dp-staging` (ou Supabase Branching) reconstruído do baseline + migrations; apontar o preview da Vercel e os E2E para ele; criar os secrets `TEST_SUPABASE_URL`, `TEST_ANON_KEY`, `TEST_SERVICE_ROLE_KEY`. No environment `production`, exigir 1 revisor para os workflows `canonical-*`:

```yaml
# canonical-edge-functions.yml — antes do job deploy
deploy-staging:
  if: github.event_name == 'push'
  environment: staging # sem revisor
  # mesmo passo "supabase functions deploy" com STAGING_REF
deploy:
  needs: deploy-staging
  environment: production # required_reviewers: 1 (config do GitHub)
```

Aceite: `e2e.yml` deixa de comparar a URL com o projeto canônico (`e2e.yml:70,206`); `ci.yml:416-421` passa a executar `supabase/tests/`; deploy de edge em produção aparece como "Waiting for review".

**A5.2 — Fechar os "verdes por omissão"** · Impacto Alto · Esforço Baixo · Tipo Config
`ci.yml:634-644`: em `push` na main e em PR interna de humano/agente, ausência de secret deve reprovar:

```bash
if [ -z "${DATABASE_URL}" ]; then
  if [ "${ACTOR}" = "dependabot[bot]" ]; then echo "skip_live=true" >> "$GITHUB_OUTPUT"
  else echo "::error::SUPABASE_DB_URL_READONLY ausente: gate live não pode ser pulado"; exit 1; fi
fi
```

`ci.yml:418-421`: trocar `exit 0` por `exit 1` em `push` na main assim que A5.1 existir.
Aceite: apagar o secret num fork de teste deixa o check vermelho.

**A5.3 — E2E autenticado como gate** · Impacto Alto · Esforço Médio · Tipo Config/Código
Depende de A5.1. Rodar o projeto `authenticated` em PR interna contra staging e incluir "Playwright E2E" em `required_status_checks` de `infra/github/ruleset-main.json`. Antes, tornar os 5 specs autossuficientes (opção 2 de `decisoes-e-gaps.md:188-191`).
Aceite: 3 runs verdes seguidos na main; PR que quebra `/folha` não consegue mergear.

**A5.4 — Tirar a lista de migrations do YAML e proteger o dry-run** · Impacto Médio · Esforço Médio · Tipo Config
Mover a lista para `infra/migrations/lote-atual.txt` (um arquivo por linha, com CODEOWNERS) e ler no passo `Preparar`; alinhar `MIGRATIONS.md:33-36` ao comportamento real (acumula + pula pelo ledger). No início do script de simulação e de apply:

```sql
SET lock_timeout = '5s';
SET statement_timeout = '120s';
```

Aceite: `canonical-migrations.yml` com menos de 700 linhas; `grep -n lock_timeout` encontra a linha; validate aborta em vez de esperar lock.

**A5.5 — Versionamento de verdade ou remoção** · Impacto Médio · Esforço Baixo · Tipo Config
Opção recomendada (barata): `release-please` em modo manifest gerando `CHANGELOG.md` e tag a cada merge, com `package.json` acompanhando. Remover `release.config.js`, `releaserc.json`, `commitlint.config.js` (ou instalar `@commitlint/cli` + hook `commit-msg` e incluir `infra` no `type-enum`).
Aceite: existe tag `vX.Y.Z` mais nova que 7 dias; `CHANGELOG.md` tem entrada de dezembro/2026; nenhuma config de ferramenta ausente do `package.json`.

**A5.6 — Merge queue** · Impacto Médio · Esforço Baixo · Tipo Config
Ativar merge queue no ruleset (regra `merge_queue`), adicionar `merge_group:` aos gatilhos de `ci.yml`, `deploy.yml`, `e2e.yml`, `gitleaks.yml`, `security.yml`, e relaxar `strict_required_status_checks_policy` para `false` (a fila garante o teste sobre a base atual).
Aceite: PR mergeia sem "Update branch"; número de runs por PR mergeada cai (medir no `workflows-report`).

**A5.7 — Alerta que chega ao dono** · Impacto Médio · Esforço Baixo · Tipo Config
Em `scripts/ci/notifica-falha.mjs`, além da issue, POST para um webhook (n8n → WhatsApp) quando o workflow é `Post-deploy smoke`, `Environment Healthcheck`, `Canonical Supabase — Edge Functions` ou `E2E`. Secret `ALERTA_WEBHOOK_URL`.
Aceite: falha forçada no healthcheck gera mensagem em até 5 min.

**A5.8 — Limpeza** · Impacto Baixo · Esforço Baixo · Tipo Config
Remover `renovate.json` (ou o Dependabot), corrigir `.github/toolchain.json`, alinhar "9/10/12 checks" (`CODEOWNERS:2`, `AGENTS.md:87`, `arquitetura.md:84`, `ruleset-main.json` = 12).

### Delta vs auditoria de 13/11/2026

| Gap de 13/11                               | Estado em 25/12                                                                                                                                                                               |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Fila GitHub Actions congestionada (B21)"  | **Aberto.** Há mitigação (paths-filter `ci.yml:25-91`, `cancel-in-progress`), mas a causa estrutural (política estrita sem merge queue, ~15 jobs por PR) permanece. Fila real: NÃO VERIFICADO |
| Top-10 nº 9 "Auto-dimensionar runners"     | **Não se aplica como escrito**: não há self-hosted runner em nenhum workflow                                                                                                                  |
| "21 workflows; ci.yml com 16 jobs"         | Hoje 23 workflows; `ci.yml` tem 13 jobs (15 contando os 3 shards). A contagem de 16 não confere com o arquivo                                                                                 |
| Top-10 nº 8 "Publicar baseline Lighthouse" | **Parcial.** Orçamento de bundle versionado e bloqueante (`scripts/.bundle-budget.json`, `ci.yml:327-330`); baseline do Lighthouse em si: NÃO VERIFICADO                                      |

### NÃO VERIFICADO / NÃO AUDITÁVEL

Runs reais (duração, taxa de falha, fila), ruleset vivo e `bypass_actors`, existência dos secrets, configuração do environment `production`, deploys e previews da Vercel, alertas de code scanning. Tempo de pipeline: só pelo desenho (timeouts de 3 a 20 min por job em `ci.yml`; comentário `e2e.yml:123` cita ~12 min para o E2E autenticado).

---

## 7. DOCUMENTAÇÃO

**Nota sugerida:** 5,5/10 — Existe documentação boa e atual, mas ela está escrita para agentes de IA
(`AGENTS.md`, `docs/agentes/`, `infra/runbooks/`, `inventario/estado/`) e enterrada em 445 arquivos de
`docs/` mais 32 `.md` na raiz, a maior parte obsoleta, duplicada ou de fachada. Um dev humano novo é
levado a documentos errados (Node 18, staging que não existe, backup em S3 que não existe, API REST
que não existe). Faltam OpenAPI, diagrama ER, dicionário de dados e changelog.

### Checklist

| Item                          | Status | Evidência                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| README completo               | ❌     | `README.md` 35 linhas: sem arquitetura, deploy, variáveis ou contribuição; "Última atualização 27/09/2026" (`README.md:14`); stack defasada (`README.md:23` React 19.2 × `package.json:149` 19.3.1)                                                                                                                                                                              |
| Documentação de API (OpenAPI) | ❌     | Nenhum arquivo openapi/swagger (`find -iname '*openapi*' -o -iname '*swagger*'` vazio). `docs/api/` tem 37 arquivos descrevendo endpoints REST fictícios (`docs/api/folhaPagamento.md` "GET /folhaPagamento"), que o sistema não expõe. O documento real é `docs/MAPA_API.md` (54 linhas)                                                                                        |
| ADRs                          | ⚠️     | 7 ADRs em `docs/adr/` e outras 7, com conteúdo diferente, em `docs/ADR/` (pastas que colidem em macOS/Windows). São genéricas (`docs/adr/0003-authentication.md`: "Precisamos de autenticação segura"). As decisões reais estão em `docs/agentes/decisoes-e-gaps.md` (1.602 linhas, datadas)                                                                                     |
| Comentários "porquê"          | ✅     | Densidade medida: `calcular-folha/index.ts` 20%, `external-db-bridge/index.ts` 15%, `src/calculators/impostos.ts` 22%; workflows comentam a causa de cada regra (ex.: `ci.yml:40-47,587-605`)                                                                                                                                                                                    |
| Schema documentado / ER       | ❌     | Nenhum `erDiagram` fora de `docs/auditoria/`; `docs/DATABASE.md` é um molde vazio de 32 linhas ("Documentação gerada automaticamente - Sistema DP v9")                                                                                                                                                                                                                           |
| Runbook operacional           | ✅     | 14 runbooks em `infra/runbooks/` (1.317 linhas), `docs/SLO.md` com mapa alerta → runbook                                                                                                                                                                                                                                                                                         |
| Onboarding guide              | ⚠️     | Para agentes: `AGENTS.md` (127 linhas, bom). Para humanos: `docs/guides/getting-started.md` é molde; `CONTRIBUTING.md:10-11` manda clonar outro repositório (`departamento-pessoal-v2`) e diz porta 8080 e "1 reviewer mínimo" (`:21,41`)                                                                                                                                        |
| CHANGELOG mantido             | ❌     | `CHANGELOG.md:3` última entrada 27/07/2026; `docs/CHANGELOG.md` é de 2025; `docs/RELEASE_NOTES.md` é "v1.0.0 (2025-01-XX)"                                                                                                                                                                                                                                                       |
| Integrações externas          | ⚠️     | `docs/AUDIT_APIS_EXTERNAS.md` (169 l.), `docs/bitrix24/INVENTARIO-SUBSTITUICAO.md`, `DOCS_GOVBR.md`, `docs/PLANO_INTEGRACAO_PONTO_HENRY_ATECSOFT.md` (291 l.), `infra/runbooks/PONTO_REP.md`; mas `docs/INTEGRACOES.md`, `INTEGRATION.md`, `INTEGRATIONS.md` (24-32 linhas cada) são três versões rasas do mesmo assunto. `.env.example` (279 linhas) documenta bem as variáveis |
| Dicionário de dados           | ⚠️     | Não há dicionário escrito. Há `inventario/estado/banco.json` gerado (416 tabelas, RLS, policies, uso no código; `medido_em` 21/12/2026) e 167 `COMMENT ON` em 1.358 migrations                                                                                                                                                                                                   |

### Evidências principais

1. **Fonte da verdade declarada:** `AGENTS.md:3` ("vencem `docs/`: histórico, não ordem") e `docs/agentes/arquitetura.md:7-9` ("se divergir, o gerado vence"). É uma regra boa, mas só quem lê `AGENTS.md` sabe dela; o `README.md` não a menciona e aponta para `ARCHITECTURE.md`, que descreve o sistema como "Banco Corporativo (Externo)".
2. **Mapa de `docs/` (445 arquivos, 40 MB; `find docs -type f | awk -F/`):** auditoria 124 · raiz 120 · `_archive` 70 · api 37 · guides 33 · agentes 12 · protegido 10 · qa 7 · adr 7 · ADR 7 · outros 18.
3. **Documentos de fachada (gerados por molde, sem conteúdo):** 32 de 33 arquivos de `docs/guides/` contêm a frase "Este guia cobre os principais aspectos de" (`rg -l`), inclusive `backup-restore.md`, `deployment.md`, `troubleshooting.md`. `docs/TESTING.md` são 13 linhas com títulos vazios.
4. **Contradições e obsolescências com data:**

| Documento                                                                                                                                                                                                            | Problema                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/DEPLOY.md:5,30`, `docs/DEPLOYMENT.md`, `docs/DEPLOY_GUIDE.md:5`, `docs/DEPLOYMENT_GUIDE.md`                                                                                                                    | Quatro guias de deploy: Node 18, `VITE_API_URL`, domínios de staging/produção que não existem, Docker com `npm run preview`. O deploy real é Vercel + `canonical-*` |
| `docs/BACKUP.md:16`                                                                                                                                                                                                  | Política com S3 em duas regiões, RTO/RPO: nada disso existe no repo                                                                                                 |
| `docs/ROLLBACK_DRILL.md:4,11`                                                                                                                                                                                        | "Passo a passo testado" para voltar ao projeto antigo pelo editor Lovable; caminho `/mnt/documents/...` inexistente                                                 |
| `CONTRIBUTING.md:10,21,41`                                                                                                                                                                                           | Repositório errado, porta errada, "1 reviewer" (o ruleset tem 0)                                                                                                    |
| `docs/agentes/arquitetura.md:16,19,20,22`                                                                                                                                                                            | React 19.2.8, Vitest 4.1.10, Playwright 1.61.1, "Supabase (self-hosted)" × `package.json` (19.3.1, 5.1.2, 1.65.2) e URL `*.supabase.co`                             |
| `CODEOWNERS:2` × `AGENTS.md:87` × `arquitetura.md:84` × `ruleset-main.json`                                                                                                                                          | 9, 10, 10 e 12 checks obrigatórios                                                                                                                                  |
| `infra/runbooks/MIGRATIONS.md:33-36` × `canonical-migrations.yml:140-147`                                                                                                                                            | "substituir a lista" × lista acumulada                                                                                                                              |
| `docs/E2E_TESTING.md:8`                                                                                                                                                                                              | "405 testes unitários" (há 993 arquivos e ~9.992 casos)                                                                                                             |
| `docs/TESTING.md:13`, `AUDITORIA_10_10.md:25`                                                                                                                                                                        | "MSW": `msw` está no `package.json:192` e não é importado em lugar nenhum                                                                                           |
| `ESTADO_ATUAL.md` (16/08), `BACKLOG_11_ITEMS.md` (28/08, título "2 itens"), `CODE_TODOS.md` (26/07), `ROADMAP.md` (V13-V18), `CODE_REVIEW.md` (28/05), `BUILD_INSTRUCTIONS.md` (21/01), `MIGRATION_GUIDE.md` (21/01) | "Estado atual" com 4 meses; planos concluídos ainda na raiz                                                                                                         |
| `docs/INDEX.md:13,17-27`                                                                                                                                                                                             | Link `mem://…` e links `docs/guides/…` relativos a `docs/` (quebrados)                                                                                              |
| `docs/SLO.md:25-27` × `monitoring/alertmanager.yml:1-14`                                                                                                                                                             | SLO cita roteamento de alertas; o arquivo é um molde sem receivers. `monitoring/` tem moldes de Datadog, New Relic, Elastic, Kibana e Logstash ao mesmo tempo       |
| `supabase/FIX_APLICAR_REGISTRAR_AUDITORIA.sql:4-5`                                                                                                                                                                   | Manda aplicar SQL pelo painel do Supabase; `AGENTS.md:77` proíbe                                                                                                    |

5. **Um dev novo ficaria produtivo em < 4h?** Um agente que comece por `AGENTS.md`, sim. Um humano que comece pelo `README.md`, não: o quick start funciona (`npm ci`, `.env.example`), mas arquitetura, deploy, banco e testes o levam a documentos falsos, e nada diz quais 30 dos 477 arquivos valem.

### Gaps para 10/10

G7.1 README raso e defasado · G7.2 sem OpenAPI/contrato das ~79 edges · G7.3 sem ER e sem dicionário de dados legível · G7.4 ADRs duplicadas e genéricas · G7.5 ~350 arquivos de entulho que contradizem a fonte da verdade · G7.6 changelog parado · G7.7 nenhum gate impede a documentação de divergir.

### Ações corretivas

**A7.1 — README como porta de entrada única** · Impacto Alto · Esforço Baixo · Tipo Documentação
Reescrever `README.md` (≈150 linhas): o que é; mapa de 10 linhas da arquitetura; setup; "onde está a verdade" (`AGENTS.md`, `docs/agentes/*`, `infra/runbooks/*`, `inventario/estado/*`, `docs/qa/05-PROGRESSO.md`); como é o deploy (Vercel + `canonical-*`); como rodar testes; regras de PR. Corrigir `CONTRIBUTING.md:10-11,21,41`.
Aceite: nenhuma versão de biblioteca escrita à mão no README; uma pessoa de fora sobe o ambiente e acha o runbook de deploy em 15 min.

**A7.2 — Arquivar o entulho** · Impacto Alto · Esforço Baixo · Tipo Documentação
Mover para `docs/_archive/2026-12/`: `docs/guides/` (32 moldes), `docs/api/`, `docs/DEPLOY*.md`, `docs/BACKUP.md`, `docs/ROLLBACK_DRILL.md`, `docs/DATABASE.md`, `docs/TESTING.md`, `docs/INTEGRATION*.md`, `docs/ADR/`, relatórios `QA_*`/`AUDIT_*` antigos, e da raiz `ESTADO_ATUAL.md`, `BACKLOG_11_ITEMS.md`, `CODE_TODOS.md`, `ROADMAP.md`, `CODE_REVIEW.md`, `BUILD_INSTRUCTIONS.md`, `MIGRATION_GUIDE.md`, `PLANO_*.md`, `QA_SIMULATION_REPORT.md`, `AUDIT_REPORT.md`, `CONTRACT_AUDIT_REPORT.md`, `CRUD_README.md`. Apagar os moldes de `monitoring/` que não estão em uso. Atenção: `scripts/validate-plan-50.mjs` roda no CI (`ci.yml:484`): conferir o que ele lê antes de mover `PLANO_50.md`.
Aceite: raiz com ≤ 10 `.md`; `docs/` fora de `_archive` e `auditoria` com ≤ 80 arquivos; `rg -l 'Este guia cobre os principais aspectos' docs --glob '!docs/_archive/**'` = 0.

**A7.3 — Contrato das edges gerado** · Impacto Médio · Esforço Médio · Tipo Código/Documentação
As edges que gravam já validam corpo com Zod (`decisoes-e-gaps.md:786`). Gerar `docs/api/openapi.json` com `zod-to-openapi` a partir dos `BodySchema` e publicar no CI com `--check` (mesmo padrão de `gen:table-columns -- --check`, `ci.yml:175`).
Aceite: `npm run gen:openapi -- --check` no job Lint; ao menos as 20 edges de folha/ponto/férias/rescisão cobertas.

**A7.4 — ER e dicionário a partir do inventário** · Impacto Médio · Esforço Baixo · Tipo Código/Documentação
Script `scripts/inventario/gerar-dicionario.mjs` lendo `inventario/estado/banco.json` e emitindo `docs/banco/DICIONARIO.md` (tabela, finalidade vinda de `COMMENT ON`, colunas sensíveis, RLS) e um Mermaid `erDiagram` por domínio (folha, ponto, férias, SST). Tornar `COMMENT ON TABLE` obrigatório para tabela nova em `scripts/audit-migration-style.mjs`.
Aceite: arquivo gerado no workflow semanal de inventário; migration que cria tabela sem `COMMENT ON TABLE` reprova.

**A7.5 — ADR única e real** · Impacto Baixo · Esforço Baixo · Tipo Documentação
Manter só `docs/adr/`; promover as decisões datadas de `decisoes-e-gaps.md` (bridge, npm único, TS pinado, migrations forward-only, deploy sem aprovação) a ADRs curtas com contexto, alternativa rejeitada e consequência.

**A7.6 — Gate de coerência** · Impacto Médio · Esforço Baixo · Tipo Código
Em `scripts/audit-required-checks.mjs` (já roda em `ci.yml:480`), comparar o número de checks de `ruleset-main.json` com o citado em `AGENTS.md`/`CODEOWNERS`/`arquitetura.md`; e gerar a tabela de versões de `arquitetura.md` a partir do `package.json`.

### Delta vs auditoria de 13/11/2026

| Gap de 13/11                             | Estado                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| "Publicação fracionada"                  | **Aberto e maior.** A auditoria falava em "docs/ ~40 arquivos"; são 445                                      |
| "QA reports antigos sem data de refresh" | **Aberto.** `docs/QA_EXHAUSTIVE_REPORT_V26/27/28.md`, `QA_FINAL_REPORT_V8.5.md` seguem fora do arquivo morto |
| Top-10 nº 10 "Docs de operações/runbook" | **Parcial.** 14 runbooks existem; falta o de rollback do front e o de incidente operacional (ver dim. 13)    |

### NÃO VERIFICADO / NÃO AUDITÁVEL

Conteúdo da branch `contexto` (`docs/contexto/00-INDEX.md`, citado em `AGENTS.md:121`): não está na `main` (só `docs/contexto/regras/manual/`). Datas de última alteração por arquivo: clone raso, sem histórico; usei as datas escritas nos próprios documentos.

---

## 13. OPERACIONALIDADE

**Nota sugerida:** 5,7/10 — Deploy reproduzível, smoke pós-deploy com canário, healthcheck de 6h e bons
runbooks de banco. Faltam as peças que seguram um incidente de folha: rollback (o do front não está documentado, o
das edges está documentado de um jeito que não executa), feature flags em tempo de execução, chave para desligar integração, backup fora do próprio
projeto com teste de restore, e procedimento de incidente que não seja só de segurança.

### Checklist

| Item                                  | Status                   | Evidência                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Deploy reproduzível e documentado     | ⚠️                       | Reproduzível: `.nvmrc`, `npm ci`, lockfile único e paridade testados (`ci.yml:497-500`), SHA do build injetado (`deploy.yml:70-75`). Documentado em `AGENTS.md:85` e `arquitetura.md:72-78`; mas `scripts/deploy.sh:7-10` é um stub e há 4 guias falsos em `docs/`                                                                                                                         |
| Rollback rápido e testado (< 5 min)   | ❌                       | Edges: procedimento por dispatch com SHA anterior está escrito (`canonical-edge-functions.yml:33-40,388`) mas não é executável (dim. 5, evidência 11). Front: nenhum runbook de Instant Rollback/promote da Vercel (`rg -i 'instant rollback\|vercel rollback'` só acha docs arquivadas e `scripts/rollback.sh:9`). Nenhum registro de ensaio; `docs/ROLLBACK_DRILL.md` é de outro cenário |
| Feature flags                         | ❌                       | Sem tabela/lib de flags (`find -iname '*flag*'` e `rg feature_flags supabase/migrations` vazios). Só variáveis de build `VITE_*` (23 distintas em `src/`, 10 de mock); mudar exige novo deploy. Uma é usada como chave de rollout de pagamento: `VITE_PAGAMENTO_VIA_EDGE` (`src/components/folha/CNABDialog.tsx`)                                                                          |
| Migrations reversíveis                | ❌ (decisão documentada) | Forward-only (`ROLLBACK_SCHEMA.md:1-5`); `supabase/rollback/` cobre 10 de 1.358 migrations (0,7%), todas do módulo NineBox (`supabase/rollback/README.md:20-31`)                                                                                                                                                                                                                           |
| Zero-downtime deploy                  | ⚠️                       | Vercel troca o front de forma atômica; expand-contract está no runbook (`PROMOCAO_BANCO_PRODUCAO.md:13`), mas nada o exige, e código publica antes da migration (dim. 5, evidência 7)                                                                                                                                                                                                      |
| Procedimento de incidente             | ⚠️                       | `infra/runbooks/RESPOSTA_INCIDENTES.md` (64 linhas): severidades S1-S3, contenção, post-incident em 5 dias, LGPD art. 48. Só segurança; responsáveis em branco (`:52-53` "maintainer de plantão", "(designar)")                                                                                                                                                                            |
| On-call                               | N/A                      | Time mínimo; o que falta é o canal de alerta (A5.7)                                                                                                                                                                                                                                                                                                                                        |
| Desligar integração (circuit breaker) | ⚠️                       | `_shared/circuitBreaker.ts` usado em 2 integrações: OCR (`_shared/ocr.ts:51`) e Web Push (`circuitBreaker.ts:127`). Front tem breaker para chamadas de edge (`src/lib/circuitBreaker.ts`). Bitrix, eSocial, FGTS, Resend, WhatsApp, Gov.br: sem breaker e sem chave de desligar; única chave real é `TRAINING_IMAGE_GENERATION_ENABLED`                                                    |
| Graceful degradation                  | ⚠️                       | `safeFetch` com timeout e guarda SSRF em 19 arquivos de edge; healthcheck devolve 503 em degradação (`docs/SLO.md:39-43`). No front, 45 páginas mostram "nenhum registro" sem distinguir falha de vazio (`src/tests/estado-erro-varredura.test.ts:16,39`)                                                                                                                                  |
| Runbooks para cenários comuns         | ✅                       | `infra/runbooks/`: MIGRATIONS, CANONICAL_WORKFLOWS (224 l.), ROLLBACK_SCHEMA, RESPOSTA_INCIDENTES, BREAK_GLASS, ROTACAO_SEGREDOS, BRIDGE_PERFORMANCE, PGBOUNCER_CONFIG, PONTO_REP, PROMOCAO_BANCO_PRODUCAO, RECONCILIACAO_DRIFT, GRANTS_REVOGADOS, READ_REPLICA, VERCEL_CONFIG                                                                                                             |

### Evidências principais

1. **Canário pós-deploy bem feito.** `post-deploy-smoke.yml:28-31,53-66,81-89`: healthcheck (app, edge, auth com login real, bridge), comparação do SHA publicado e suíte pública do Playwright contra o deploy. `healthcheck.yml:62-72` tem alarme de ausência do canário (72h).
2. **Backup não é backup.**
   - `scripts/backup.sh:8-9` grava em `/var/backups/dp` de um Postgres em `localhost`: não se aplica ao Supabase.
   - `supabase/functions/backup-automatico/` é exportação lógica por empresa para o Storage **do mesmo projeto**, disparada à mão pela tela (`src/services/edgeFunctionsService.ts:671`); não achei agendamento que a chame (`rg` em migrations e workflows). O que existe é um cron que **avisa** quando o backup está parado (`20261217100000_cron_aso_e_backup_stale.sql`), não um que o execute.
   - `docs/BACKUP.md` é fictício. Teste de restore: nenhum registro. PITR: citado como pré-requisito (`PROMOCAO_BANCO_PRODUCAO.md:20`), habilitação NÃO VERIFICADA.
3. **Rotina de negócio pendurada no cron do GitHub.** `agendador-edge.yml:13-14` aciona a fila de notificações e relatórios a cada 15 min. O cron do Actions é "melhor esforço" (atrasa e pula em horário de pico); está vigiado (`notifica-falha-main.yml:33`), mas só avisa quando o run falha, não quando não roda.
4. **URL de produção em dúvida no próprio runbook:** `infra/runbooks/VERCEL_CONFIG.md:7-15` (revisão de 15/10) registra divergência entre `APP_URL` e a homepage do repositório, pendente (W90). O healthcheck depende dessa variável.
5. **`validate` de migration segura lock em produção** (dim. 5, evidência 6).

### Gaps para 10/10

G13.1 rollback do front sem runbook e sem ensaio · G13.2 sem flags em runtime · G13.3 sem chave por integração · G13.4 backup fora do projeto e restore testado inexistentes · G13.5 incidente operacional (folha errada, ponto fora, eSocial rejeitando) sem procedimento · G13.6 45 telas confundem erro com vazio · G13.7 fila de negócio no cron do GitHub.

### Ações corretivas

**A13.1 — Runbook e ensaio de rollback** · Impacto Alto · Esforço Baixo · Tipo Processo/Documentação
Criar `infra/runbooks/ROLLBACK_APP.md` com três trilhas e tempo-alvo: (a) front: Vercel → Deployments → "Promote to Production" do deploy anterior (ou `request_rollback`), 2 min; (b) edges: dispatch com `rollback_sha` depois de A5.0 (até lá, PR de revert na `main`), 10 min; (c) schema: migration compensadora ou PITR. Substituir `scripts/rollback.sh` por um script que imprime o SHA do último deploy verde. Fazer um ensaio e registrar data, duração e quem.
Aceite: registro de ensaio com tempo < 5 min para (a); `docs/ROLLBACK_DRILL.md` arquivado.

**A13.2 — Flags em tempo de execução** · Impacto Alto · Esforço Médio · Tipo Migration/Código

```sql
create table public.feature_flags (
  chave text primary key,
  ativo boolean not null default false,
  empresa_id uuid null references public.empresas(id),
  descricao text not null,
  atualizado_por uuid, atualizado_em timestamptz not null default now()
);
alter table public.feature_flags enable row level security;
create policy ff_leitura on public.feature_flags for select to authenticated using (true);
-- escrita só por admin via RPC SECURITY DEFINER com checagem de papel e audit_log
```

Hook `useFlag('pagamento_via_edge')` com cache de 60 s e helper `flagAtiva()` em `_shared/`. Migrar primeiro `VITE_PAGAMENTO_VIA_EDGE`.
Aceite: desligar a flag muda o comportamento em produção em ≤ 1 min, sem deploy, com linha no `audit_log`.

**A13.3 — Chave e breaker por integração** · Impacto Alto · Esforço Médio · Tipo Código
Em `_shared/safe-fetch.ts`, aceitar `integracao: 'bitrix'|'esocial'|'fgts'|'resend'|'whatsapp'|'govbr'|'ia'` e, antes do fetch: (1) consultar a flag `integracao_<nome>_ativa` (A13.2) e devolver erro tipado `INTEGRACAO_DESLIGADA`; (2) passar pelo `CircuitBreaker` existente, uma instância por integração. A edge chamadora grava o item em fila para reprocesso em vez de falhar a operação do usuário.
Aceite: teste Deno por integração provando que, com a flag desligada, nenhuma chamada sai e a resposta é 503 com código estável; folha fecha mesmo com Bitrix desligado.

**A13.4 — Backup externo e restore ensaiado** · Impacto Alto · Esforço Médio · Tipo Config/Processo
Confirmar PITR no plano. Workflow semanal `backup-externo.yml` com `pg_dump --format=custom` usando role de leitura dedicada, cifrado (age) e enviado a um bucket fora do Supabase (R2/S3) com retenção de 90 dias. Trimestral: restaurar o dump no projeto de staging (A5.1) e rodar os sidecars `.verify.sql` + contagem por tabela. Reescrever `docs/BACKUP.md` com RPO/RTO medidos; remover `scripts/backup.sh`.
Aceite: um restore registrado com tempo total e diferença de contagem = 0 nas tabelas de folha, ponto e colaboradores.

**A13.5 — Incidente operacional** · Impacto Médio · Esforço Baixo · Tipo Documentação
Ampliar `RESPOSTA_INCIDENTES.md` com: nomes dos responsáveis (`:52-53`), severidades de negócio (folha calculada errada; ponto sem registrar; eSocial/FGTS rejeitando; login fora), primeiro passo de cada uma (qual flag desligar, qual rollback), modelo de post-mortem em `docs/postmortems/AAAA-MM-DD-titulo.md` e corrigir o link de "Runbook de Incidentes" de `.github/ISSUE_TEMPLATE/config.yml` (aponta para `BRIDGE_PERFORMANCE.md`).

**A13.6 — Erro ≠ vazio** · Impacto Médio · Esforço Médio · Tipo Código
Baixar a cota de `src/tests/estado-erro-varredura.test.ts:16` de 45 para 0, começando pelas telas de folha, ponto e férias (componente único `EstadoErro` com "tentar de novo").

**A13.7 — Fila fora do cron do GitHub** · Impacto Médio · Esforço Baixo · Tipo Migration
Agendar `processar-agendamentos` por `pg_cron` + `pg_net` com o segredo no Vault, mantendo o workflow como redundância; ou adicionar ao healthcheck um alarme de "última execução há mais de 45 min".

### Delta vs auditoria de 13/11/2026

| Gap de 13/11                                                     | Estado                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------- |
| "Incidentes: fila CI; E2E flake histórico de RBAC"               | **Aberto**, e o E2E autenticado consta vermelho desde 18/11 no próprio repo |
| Evidência citada "backup (`backup.sh` + edge backup-automatico)" | **Não se sustenta**: ver evidência 2                                        |
| "docker-compose.prod não validado"                               | Sem mudança; produção é Vercel, os Dockerfiles são caminho alternativo      |

### NÃO VERIFICADO / NÃO AUDITÁVEL

PITR e backups da plataforma Supabase; histórico de rollbacks reais na Vercel; se `backup-automatico` é chamada por algum job criado à mão no banco (`cron.job`).

---

## 17. TESTES

**Nota sugerida:** 7,3/10 — Volume e disciplina acima da média: 993 arquivos e ~9.992 casos no front,
866 testes Deno em 133 arquivos, 40 simulações de migration em Postgres real, paridade front × servidor
no centavo para rescisão/férias/impostos, testes de RLS com `SET ROLE`, ratchets contra asserção fraca. O que impede nota maior, num
sistema de folha: a camada que provaria o sistema inteiro não funciona como gate (E2E autenticado
pós-merge e vermelho), os testes de isolamento contra banco real não rodam, os de RLS usam tabelas
simplificadas e deixam holerite e itens de folha de fora, 29 Edge Functions não têm teste (várias
sensíveis) e o E2E escreve no banco de produção.

### Checklist

| Item                              | Status         | Evidência                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cobertura > 70% em lógica crítica | ⚠️             | Piso global `vitest.config.ts:24-29`: linhas 72, funções 57, ramos 61, statements 68; o comentário `:18-23` registra medição de 07/12 (78/69/66/75). Não há piso por diretório para `src/calculators/` nem cobertura das edges Deno. Sem `coverage.include` (`:14-17`): se arquivo nunca importado entra no denominador é NÃO VERIFICADO                                                                                                                                                                                                                                                                                |
| Unitários de regra                | ✅             | `src/calculators/__tests__/` 20 arquivos, 1.958 linhas para 1.134 de código; valores de ouro com conta explicada (`faixasDoBanco.test.ts:30-39`); paridade com o motor da edge (`rescisao-paridade-117.test.ts:5-6,44-60`); `_shared/inss.test.ts`, `irrf.test.ts`                                                                                                                                                                                                                                                                                                                                                      |
| Integração API → DB → resposta    | ⚠️             | SQL: 40 scripts `scripts/tests/migrations-p*.sh` em Postgres descartável (`ci.yml:545-551`) ✅. API: `supabase/tests/` (3 arquivos, 559 linhas) **não executam** por falta de projeto de teste (`ci.yml:416-421`). No front, 650 de 993 arquivos usam `vi.mock` (2.423 chamadas) e há mock global do cliente Supabase (`src/setupTests.ts:13-16`)                                                                                                                                                                                                                                                                       |
| E2E nos caminhos críticos         | ⚠️             | 36 specs, 91 `test(`: público 19, autenticado 64, não-admin 3, mobile 1, cleanup 2. Ver quadro abaixo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Contrato com APIs externas        | ⚠️             | Contratos internos fortes (`scripts/audit-bridge-frontend-contract.mjs`, `_shared/eventosInbox.contrato.test.ts`, `promo-tarefas/contrato.test.ts`, 7 `migrations-p1-*contract*.sh`). Contra eSocial/FGTS/Bitrix: nada; `PENDENCIAS.md` registra que o XML S-2299 não é validado contra XSD                                                                                                                                                                                                                                                                                                                             |
| Carga/stress                      | ⚠️             | `scripts/load/bridge-load.k6.js` existe; não é citado em workflow, `package.json` nem runbook de execução; sem resultado registrado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| RLS por papel                     | ⚠️             | Existe e roda em Postgres descartável: 22 scripts em `scripts/tests/` usam `SET ROLE authenticated` (110 ocorrências), ex.: `migrations-p0-identity-rls-authz.sh:24-40` exige SQLSTATE 42501. Limites: (a) as tabelas são **stubs** criados no script (`:50-105`, `id` + `empresa_id`) e aplica-se **uma** migration, não o estado final das policies; (b) nenhum desses scripts cita `holerites`, `folha_itens`, `documentos` ou `afastamentos`; (c) o job não é check obrigatório (`ci.yml:520`). Contra o banco real só `anon` é exercitado, pós-merge (`src/tests/rpc-permissions.test.ts:50,90`; `ci.yml:245-272`) |
| Mocking adequado                  | ⚠️             | Mock encadeável único (`src/test/supabaseMock.ts`) evita mocks frágeis; porém páginas testadas com 21 mocks (`src/pages/__tests__/AdmissoesConsolidacao.test.tsx`) provam pouco. `msw` instalado e sem uso                                                                                                                                                                                                                                                                                                                                                                                                              |
| Fixtures/factories                | ⚠️             | 1 fixture (`src/components/recrutamento/__tests__/candidatosFixture.ts`), datasets em `src/mocks/`, `scripts/e2e/ensure-fixtures.mjs`, `seed.mjs`. Sem factories para colaborador/folha; cada teste monta o seu                                                                                                                                                                                                                                                                                                                                                                                                         |
| < 5 min no CI                     | NÃO VERIFICADO | Pelo desenho, improvável: vitest sem shard com cobertura (timeout 20 min, `ci.yml:187`), E2E ~12 min (`e2e.yml:123`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Determinísticos                   | ⚠️             | 0 `.only`, 0 `.skip` fixo no front (3 `skipIf` legítimos). 42 arquivos usam `new Date()`/`Date.now()` sem fake timers (ex.: `DesligamentoKPIs.test.tsx:13-14` depende do mês corrente); E2E: 44 `waitForTimeout` (17 em `recrutamento-pipeline.spec.ts`), 18 `test.skip` condicionais, `retries: 2` na main (`playwright.config.ts:26`)                                                                                                                                                                                                                                                                                 |

### Evidências principais

1. **Classificação dos 993 arquivos** (`find src -name '*.test.ts*'`): components 534 · services 131 · hooks 131 · pages 68 · utils 47 · lib 21 · calculators 20 · schemas 13 · outros 28. Por técnica (`rg -l`): renderização de componente 508 · `renderHook` 125 · interação (`userEvent`/`fireEvent`) 254 · "teste de fonte" que lê arquivo e aplica regex 43 · snapshot 0 · sem nenhum `expect` 0.
2. **Qualidade.** Método: amostra sistemática de 35 arquivos (1 a cada 29) medida por contagem de asserts, mocks e `readFileSync`; abri 10 arquivos e li as primeiras 60-75 linhas de cada. Os percentuais abaixo são **estimativa minha** a partir disso, não medição.
   - Fortes (≈ 60% da amostra): calculadoras, services de regra, hooks e utilitários afirmam valores e contratos (`treinamentosDerivacoes.test.ts` 61 asserts sem mock; `rescisaoService.etapas.test.ts` prova o vocabulário do CHECK do banco; `ObrigacoesFiscaisPage.gerarGuias.test.tsx` cobre sucesso, parcial e duplicata).
   - Médios (≈ 30%): componentes de KPI que só conferem rótulo na tela. `DesligamentoKPIs.test.tsx:36-40` se chama "renders concluidos count" e não confere a contagem; `:31-33` aceita "pelo menos um '2' na tela".
   - Fracos (≈ 10%): testes de existência (`localTrabalhoService.test.ts:34-48`: `typeof x.listar === 'function'`) e testes de fonte por regex (`useNotificacoes.invalidacao.test.ts:18-34` conta ocorrências de string no arquivo).
   - Números agregados: 20.881 `expect`; 10.465 asserções de valor (`toBe/toEqual/toBeCloseTo/toHaveBeenCalledWith/toThrow`); 3.758 `toBeInTheDocument`; 1.237 fracas (`toBeDefined/toBeTruthy/toHaveBeenCalled()`), com ratchet em 239 no escopo do script (`scripts/.weak-assertions-baseline.json`, 205 em `services`).
3. **Edge Functions:** 79 funções; 49 com teste na própria pasta e 1 (`eventos-inbox`) testada em `_shared/`; **29 sem teste**. O baseline ainda diz 30 (`scripts/.edge-tests-baseline.json`), porque lista `tabelas-dominio`, que já tem teste: há folga para uma função nova entrar sem teste. Sem teste estão, entre outras, `admin-usuarios`, `criptografia`, `pix-lote`, `cnab-remessa`, `fgts-digital`, `dctfweb`, `exportacao`, `assinaturaDigital`, `auditoria`, `whatsapp-send`. 27 casos Deno com `ignore: !canRun` dependem de banco real.
4. **E2E: o que cobre de fato.**

| Fluxo crítico | Cobertura                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login / MFA   | Login real + TOTP no setup (`e2e/auth.setup.ts`), mas o portão de MFA é pulado (`e2e.yml:149`); não há spec que prove que `/admin/*` exige segundo fator |
| Colaborador   | Abrir detalhe e linha do tempo (`colaborador-trabalho-timeline.spec.ts`); sem criar/editar                                                               |
| Folha         | Só navegação (`post-cutover-smoke.spec.ts:17`, `modulos-criticos.spec.ts:20` "módulo carrega"); **nenhum** cálculo, fechamento ou holerite               |
| Ponto         | 1 teste "renderiza tela" em mobile (`e2e/mobile/ponto.spec.ts:8`) + espelho AFDT; sem bater ponto                                                        |
| Férias        | Listagem, filtro, navegação (`ferias.spec.ts:12-64`); sem solicitar/aprovar                                                                              |
| RBAC          | 3 testes de não-admin bloqueado + 19 públicos (rotas protegidas, erros de API) ✅                                                                        |

Além disso: `e2e/audit-checklist.spec.ts` e `e2e/fuzz-testing.spec.ts` (raiz) não casam com nenhum `testMatch` de `playwright.config.ts:42-112` e nunca rodam. A suíte roda contra `npm run dev` (`playwright.config.ts:120-121`), não contra o build de produção, e contra o **Supabase de produção** numa empresa sintética (`e2e.yml:70,206,227-231`; `decisoes-e-gaps.md:120-123`). 5. **Arquivo com acentuação corrompida:** `src/calculators/__tests__/rescisao-paridade-117.test.ts:1-3,43` (todos os acentos viraram `?`).

### Gaps para 10/10

G17.1 E2E não é gate e não cobre folha/ponto/férias de ponta a ponta · G17.2 RLS testada só sobre tabelas simplificadas e isolamento em banco real sem execução · G17.3 29 edges sem teste, várias de dinheiro e criptografia · G17.4 E2E em produção e sobre o servidor de dev · G17.5 sem piso de cobertura para a lógica crítica nem para Deno · G17.6 testes de KPI dependentes da data e esperas fixas no E2E · G17.7 carga nunca executada · G17.8 sem contrato com eSocial/FGTS.

### Ações corretivas

**A17.1 — RLS por papel sobre o schema final** · Impacto Alto · Esforço Médio · Tipo Código
Os 22 scripts atuais provam cada migration isolada; falta provar o resultado somado, em que uma policy permissiva antiga anula a nova. Adicionar `scripts/tests/migrations-p0-rls-papeis.sh` ao mesmo runner (`run-shard.sh:51`): restaura o schema real (dump só de estrutura do baseline + migrations), cria 2 empresas e 4 usuários (admin, RH, gestor, colaborador) e afirma por tabela sensível (sintaxe pgTAP; pode ser o helper `expect_denied` já existente):

```sql
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<user_colab_empresa_A>"}', true);
select is_empty($$ select 1 from public.folha_pagamento where empresa_id = '<B>' $$, 'colaborador de A não lê folha de B');
select throws_ok($$ update public.colaboradores set salario_base = 1 where id = '<outro>' $$, '42501');
```

Tabelas mínimas: `colaboradores`, folha e itens, holerites, ponto, férias, documentos, `user_roles`, `user_empresas`.
Aceite: roda em PR (job `p0-database-migrations`, promovido a check obrigatório com o padrão de sucesso explícito de `ci.yml:438-440`), ≥ 40 afirmações, e tirar uma policy faz o job falhar.

**A17.2 — Colocar `supabase/tests/` para rodar** · Impacto Alto · Esforço Baixo · Tipo Config
Depende de A5.1 (secrets do projeto de teste); depois A5.2 (falhar se ausentes).

**A17.3 — E2E de negócio, 5 fluxos** · Impacto Alto · Esforço Médio · Tipo Código
Novos specs em `e2e/authenticated/`, cada um criando e removendo o próprio dado em `beforeAll/afterAll`: (1) admitir colaborador → aparece na lista; (2) calcular folha do mês da empresa sintética → conferir líquido de 1 colaborador contra valor de ouro → fechar → holerite gerado; (3) bater ponto (entrada/saída) → espelho mostra as marcações; (4) solicitar férias → aprovar → saldo reduz; (5) acessar `/admin/usuarios` com sessão aal1 → portão de MFA aparece (rodar este projeto sem `VITE_E2E_BYPASS_MFA`). Mover ou apagar os 2 specs órfãos da raiz de `e2e/`.
Aceite: 5 specs verdes 10 vezes seguidas com `--repeat-each=10` e `retries: 0`.

**A17.4 — Zerar as edges sensíveis sem teste** · Impacto Alto · Esforço Médio · Tipo Código
Ordem: `pix-lote`, `cnab-remessa`, `criptografia`, `admin-usuarios`, `fgts-digital`, `dctfweb`, `exportacao`, `assinaturaDigital`. Para cada uma, no mínimo: sem JWT → 401; papel errado → 403; empresa alheia → 403/404; corpo inválido → 400; caminho feliz com cliente falso. Regravar já o baseline para 29 (`node scripts/ratchet-edge-tests.mjs --write`), depois ≤ 20, meta 0.

**A17.5 — Piso de cobertura para o que é crítico** · Impacto Médio · Esforço Baixo · Tipo Config

```ts
// vitest.config.ts → coverage
include: ['src/**/*.{ts,tsx}'],
thresholds: {
  lines: 72, functions: 57, branches: 61, statements: 68,
  'src/calculators/**': { lines: 95, branches: 90, functions: 95, statements: 95 },
  'src/utils/{rescisaoCalc,feriasCalc}*.ts': { lines: 90, branches: 85 },
  'src/schemas/**': { lines: 85 },
},
```

E `deno test --coverage` no job das edges com piso para `_shared/{inss,irrf,money,authz,idempotency}.ts`.
Aceite: remover um teste de `impostos.test.ts` derruba o job.

**A17.6 — Determinismo** · Impacto Médio · Esforço Baixo · Tipo Código
Regra ESLint para testes proibindo `new Date()` sem argumento e `Date.now()` fora de `vi.useFakeTimers()` (começar com ratchet, 42 arquivos). No E2E, trocar os 44 `waitForTimeout` por `expect(...).toBeVisible()`/`waitForResponse`, e transformar `test.skip(total === 0, …)` em preparação de dado (A17.3).

**A17.7 — Carga e contrato externo** · Impacto Médio · Esforço Médio · Tipo Código/Processo
Rodar `bridge-load.k6.js` em staging uma vez por release (dispatch), registrando p95 e taxa de erro em `infra/runbooks/BRIDGE_PERFORMANCE.md`. Validar os XML do eSocial contra os XSD oficiais versionados em `supabase/functions/enviar-esocial/xsd/` num teste Deno.

### Delta vs auditoria de 13/11/2026

| Item de 13/11                                         | Estado                                                                                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| "1248 testes vitest", "30 specs"                      | Hoje 993 arquivos / ~9.992 casos e 36 specs; a base cresceu                                                         |
| Evidência "msw"                                       | **Incorreta**: 0 imports (`rg "from 'msw" src e2e`)                                                                 |
| Gap "Lighthouse queued; baseline não publicada"       | Parcial (orçamento de bundle bloqueante); Lighthouse: NÃO VERIFICADO                                                |
| Gap "E2E já expôs flake de RBAC"                      | **Piorou**: suíte autenticada vermelha na main desde 18/11 segundo `decisoes-e-gaps.md:157`                         |
| Roadmap "testes de contrato p/ regras novas de folha" | **Fechado em boa parte**: paridade front × edge (`rescisao-paridade-117`, `ferias-paridade-115`, `paridade-fiscal`) |

### NÃO VERIFICADO / NÃO AUDITÁVEL

Execução das suítes, cobertura real, duração e flakiness (exigiria instalar dependências e os secrets). Estado atual do E2E autenticado na main. Se os thresholds do vitest estão de fato sendo atingidos hoje.

---

## 20. OPERAÇÕES (processos do time)

**Nota sugerida:** 6,5/10 — O fluxo de trabalho para um enxame de agentes está escrito e é coerente
(`AGENTS.md` §7: uma tarefa = uma branch = uma PR, squash, quem mergeia o quê), com automação de
vigilância rara (ruleset-sync, settings-guard, branch-hygiene, inventário semanal). O desenho, porém,
assume que o CI substitui a revisão humana: 0 aprovações, agente mergeia a própria PR, merge é produção.
Para folha de pagamento isso é pouco. Faltam hotfix, post-mortems como prática, backlog único e
comunicação de mudanças.

### Checklist

| Item                                 | Status | Evidência                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Git flow documentado                 | ✅     | `AGENTS.md:92-112` (trunk-based, squash, nome de branch com carimbo, proibido commitar em main ou em branch alheia), `docs/agentes/fluxo-git.md`                                                                                                                                                                                                      |
| Code review definido (quem, SLA)     | ⚠️     | Definido como **ausência** de revisão: "Mergeie sem aprovação PR sua pronta" (`AGENTS.md:105-106`), exceto regra 8 (`:107-108`) e caminhos do `CODEOWNERS`. Um único code owner (`CODEOWNERS:6-34`), que tem bypass (`ruleset-main.json:51`). Sem SLA. `CODE_REVIEW.md` é um relatório de maio, não um processo; `CONTRIBUTING.md:41` diz o contrário |
| Deploy documentado                   | ✅     | `AGENTS.md:85,110`, `arquitetura.md:53-78`, `infra/runbooks/CANONICAL_WORKFLOWS.md`                                                                                                                                                                                                                                                                   |
| Hotfix documentado                   | ❌     | `rg -i hotfix` em `AGENTS.md`, `CONTRIBUTING.md`, `docs/agentes`, `infra`: zero. Só a frase "corrija em branch nova (`fix:`) na mesma sessão" (`AGENTS.md:110-111`)                                                                                                                                                                                   |
| Gestão de incidentes                 | ⚠️     | Severidades e post-incident no runbook de segurança; 1 registro (`docs/auditoria/INCIDENTE_SERVICE_ROLE_HISTORICO_2026-12-13.md`); sem pasta de post-mortems, sem SLA para incidente de negócio                                                                                                                                                       |
| Backlog técnico visível e priorizado | ⚠️     | Vivo: `docs/qa/04-PLANO.md` + `05-PROGRESSO.md` (302 `[x]`, 13 `[~]`, 3 `[ ]`), `docs/agentes/decisoes-e-gaps.md`, `docs/pendencias/`. Concorrentes e parados: `PENDENCIAS.md` (28/10), `BACKLOG_11_ITEMS.md`, `CODE_TODOS.md`, `ROADMAP.md`, `PLANO_100.md`, `PLANO_50.md`, `PLANO_MELHORIAS.md`                                                     |
| Rotina de dependências               | ✅     | `dependabot.yml`: semanal para npm, actions e docker, agrupado, com `cooldown` de 7 dias; `npm audit` e `dependency-review` bloqueantes; lockfile único testado                                                                                                                                                                                       |
| Rotina de revisão de segurança       | ⚠️     | Automatizada: CodeQL 2×/semana (`security.yml:9-10`), Scorecard semanal, `settings-guard` e `ruleset-sync` diários, `canonical-probes` semanal, SLA de code scanning no `branch-hygiene-audit`. Humana/trimestral: só intenção (`BREAK_GLASS.md:48-50`, `SLO.md:5`), sem registro de execução                                                         |
| Troubleshooting / FAQ                | ❌     | `docs/TROUBLESHOOTING.md` (26 linhas genéricas, cita `VITE_API_URL`), `docs/FAQ.md` é de usuário final. O conhecimento real está espalhado nos comentários dos workflows                                                                                                                                                                              |
| Comunicação de mudanças              | ❌     | Sem release notes, changelog parado em julho; a única trilha são os títulos de PR. Tags: NÃO VERIFICADO                                                                                                                                                                                                                                               |

### Evidências principais

1. **O processo aguenta o volume? Em parte.**
   - A favor: regras anti-colisão (`AGENTS.md:97-102`), check de integridade do próprio `AGENTS.md` (`ci.yml:458-465`), auditoria semanal de branches órfãs e PRs paradas (`branch-hygiene-audit.yml`), inventário de apps com escrita (`infra/github/apps.md`), `analise-prs/` (dossiês e reconciliação de PRs), resgate de trabalho perdido (`scripts/audit-branch-resgate.mjs`, `ci.yml:491`).
   - Contra: (a) política estrita sem merge queue transforma N PRs simultâneas em N² execuções (dim. 5); (b) a existência de 8 arquivos com RESGATE no nome em `docs/auditoria/` (16/11 a 13/12) e de `analise-prs/` mostra que trabalho de agente já se perdeu ou duplicou mais de uma vez; (c) `apps.md:20` registra que 41 de 50 commits da main vinham de um único bot, com a decisão "aprovação humana obrigatória para PRs de agentes" (W32) pendente desde 15/10.
2. **O que entra em produção sem nenhum humano.** Fora dos caminhos do `CODEOWNERS`, qualquer PR com os 12 checks verdes mergeia e publica. Isso inclui `src/calculators/**`, `src/services/**` de folha/rescisão e todas as edges de cálculo (`calcular-folha`, `fechar-folha`, `calcular-rescisao`, `calcular-ferias`, `gerar-holerite`, `pix-lote`, `cnab-remessa`). O workflow `inventario-estado-semanal.yml:133-164` aprova os próprios runs e liga auto-merge (aceitável: só gera JSON de inventário).
3. **Restos que confundem o processo:** 146 arquivos `scripts/_tmp-*` de 247 em `scripts/` (`ls scripts | grep -c '^_tmp'`), 7 deles com credencial em texto (achados transversais); `supabase/FIX_APLICAR_REGISTRAR_AUDITORIA.sql` e `supabase/functions/eventos_inbox_handler_test.ts` soltos fora de lugar.

### Gaps para 10/10

G20.1 lógica de folha sem revisão humana obrigatória · G20.2 sem SLA de revisão para o que fica "aberto para o dono" (~128 PRs/issues abertas) · G20.3 hotfix não documentado · G20.4 post-mortem não é prática · G20.5 backlog em 7 lugares · G20.6 sem release notes para o RH (usuário) · G20.7 revisão trimestral de segurança sem registro · G20.8 lixo operacional em `scripts/`.

### Ações corretivas

**A20.1 — Code owner na lógica de dinheiro** · Impacto Alto · Esforço Baixo · Tipo Config

```
# .github/CODEOWNERS
/src/calculators/                         @adm01-debug
/src/utils/rescisaoCalc.ts                @adm01-debug
/supabase/functions/calcular-*/           @adm01-debug
/supabase/functions/fechar-folha/         @adm01-debug
/supabase/functions/reabrir-folha/        @adm01-debug
/supabase/functions/gerar-holerite/       @adm01-debug
/supabase/functions/pix-lote/             @adm01-debug
/supabase/functions/cnab-remessa/         @adm01-debug
/supabase/functions/pagar-desligamento/   @adm01-debug
/supabase/functions/admin-usuarios/       @adm01-debug
/supabase/functions/criptografia/         @adm01-debug
```

Como o dono não é dev, a PR desses caminhos deve trazer, no template, um quadro "antes × depois" com 3 holerites de exemplo calculados (script `npm run folha:comparar`), para a aprovação ser de negócio e não de código. Idealmente um segundo revisor técnico humano (mesmo que terceirizado, por hora) nesses caminhos.
Aceite: PR que altera `calcular-folha` fica bloqueada sem aprovação; o template mostra a diferença em reais.

**A20.2 — SLA e fila do dono** · Impacto Médio · Esforço Baixo · Tipo Processo
Label `aguarda-dono` aplicada pelo agente (regra 8). `branch-hygiene-audit` passa a listar essas PRs por idade e a enviar o resumo semanal pelo canal de A5.7. SLA: 2 dias úteis para regra 8; PR sem resposta em 14 dias é fechada com nota.
Aceite: número de PRs `aguarda-dono` com mais de 14 dias = 0 por 4 semanas.

**A20.3 — Hotfix** · Impacto Médio · Esforço Baixo · Tipo Documentação
Seção em `AGENTS.md` (10 linhas): quando é hotfix (S1/S2 em produção); primeiro reverter (rollback A13.1) e só depois corrigir; branch `claude/fix-…`; checks que continuam obrigatórios; quem pode usar o bypass do ruleset e que todo bypass gera post-mortem.

**A20.4 — Post-mortem como prática** · Impacto Médio · Esforço Baixo · Tipo Processo
`docs/postmortems/` com modelo (linha do tempo, impacto em colaboradores/valores, causa raiz, o que detectou, ação e dono). O fechamento das issues `healthcheck`, `post-deploy-smoke`, `e2e-main`, `canonical-deploy` passa a exigir o link. Primeiro caso a escrever: E2E vermelho desde 18/11 por 5 semanas.

**A20.5 — Um backlog** · Impacto Médio · Esforço Baixo · Tipo Processo
Eleger `docs/qa/05-PROGRESSO.md` (ou GitHub Issues com labels P0-P3) como único; migrar os itens vivos de `PENDENCIAS.md` e arquivar os outros seis (A7.2).

**A20.6 — Notas de versão para o RH** · Impacto Médio · Esforço Baixo · Tipo Processo
Com A5.5, gerar a cada release um resumo em linguagem de negócio ("o que mudou no cálculo de férias") e publicar na tela de novidades do sistema ou por e-mail.

**A20.7 — Revisão trimestral registrada** · Impacto Médio · Esforço Baixo · Tipo Processo
Issue recorrente (workflow com `schedule` trimestral) com checklist: acessos e papéis, apps com escrita (`apps.md`, parado em 15/10), rotação de segredos, ensaio de break-glass, ensaio de restore (A13.4), revisão de `.gitleaksignore` (184 linhas).

**A20.8 — Faxina** · Impacto Baixo · Esforço Baixo · Tipo Código
Apagar `scripts/_tmp-*` (146 arquivos) e adicionar a `.gitignore`; gate simples em `security-config` que reprova arquivo `_tmp-*` versionado.

### Delta vs auditoria de 13/11/2026

| Gap de 13/11                                       | Estado                                                                                                                  |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| "Sem runbook de incidentes além do notifica-falha" | **Fechado em parte**: existe `infra/runbooks/RESPOSTA_INCIDENTES.md` (segurança); falta o operacional e os responsáveis |
| "logs_sistema inativo"                             | Fora do meu recorte de arquivos; NÃO VERIFICADO                                                                         |

### NÃO VERIFICADO / NÃO AUDITÁVEL

Quantidade e idade reais de PRs/issues, quem de fato revisa e aprova, uso do bypass do ruleset, existência de tags/releases, se o W32 (aprovação humana para PR de agente) foi decidido.

---

## Números medidos

| Medida                                 | Valor                                                                     | Comando                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Workflows                              | 23 (5.060 linhas)                                                         | `wc -l .github/workflows/*`                                                           |
| Jobs em `ci.yml`                       | 13                                                                        | `awk '/^jobs:/{j=1;next} j && /^  [a-z0-9-]+:$/' ci.yml`                              |
| `uses:` pinados por SHA                | 98 de 98                                                                  | `grep -hE 'uses:' …/*.yml \| grep -vcE '@[0-9a-f]{40}'` = 0                           |
| `continue-on-error: true`              | 5 (contexto, graphify ×2, inventário ×2); 0 em `ci.yml`                   | `grep -n continue-on-error`                                                           |
| Runners                                | 26 `ubuntu-latest`, 16 `ubuntu-24.04`, 0 self-hosted                      | `grep -h runs-on`                                                                     |
| Checks obrigatórios no baseline        | 12                                                                        | `grep -c '"context"' infra/github/ruleset-main.json`                                  |
| Migrations                             | 1.629 arquivos: 1.358 `.sql` + 270 `.verify.sql`                          | `ls supabase/migrations \| grep -c`                                                   |
| Lista fechada no YAML                  | 166 arquivos                                                              | `awk 'NR>=133&&NR<=730' canonical-migrations.yml \| grep -cE '^\s+[0-9]{14}_.*\.sql'` |
| Scripts de rollback                    | 11 (10 migrations)                                                        | `ls supabase/rollback`                                                                |
| Testes front                           | 993 arquivos (549 tsx, 444 ts), 153.044 linhas, ~9.992 casos              | `find src -name '*.test.ts*'`; `rg -c '^\s*(it\|test)(\.each…)?\('`                   |
| Código front sem teste                 | 1.361 arquivos                                                            | `find src … ! -name '*.test.*'`                                                       |
| `expect(` / fortes / presença / fracas | 20.881 / 10.465 / 3.758 / 1.237                                           | `rg -c` por padrão                                                                    |
| Arquivos com `vi.mock` / chamadas      | 650 / 2.423                                                               | `rg -l`, `rg -c`                                                                      |
| Testes de fonte / snapshot / msw       | 43 / 0 / 0                                                                | `rg -l readFileSync…`, `toMatchSnapshot`, `from 'msw`                                 |
| `skip/only/todo` no front              | 3 (`skipIf` de banco ao vivo)                                             | `rg '\b(it\|test\|describe)\.(skip\|only\|todo…)'`                                    |
| Data sem fake timer                    | 42 arquivos                                                               | `comm -23` entre `new Date()\|Date.now()` e `useFakeTimers`                           |
| Edge Functions / com teste / sem       | 79 / 50 (49 na pasta + 1 em `_shared`) / 29; baseline 30                  | laço em `supabase/functions/*/` sem `_shared`; `scripts/.edge-tests-baseline.json`    |
| Scripts com `SET ROLE authenticated`   | 22 arquivos, 110 ocorrências                                              | `rg -l -i 'set (local )?role authenticated' scripts/tests`                            |
| Testes Deno                            | 133 arquivos, 866 `Deno.test`, 27 `ignore:`                               | `find`, `rg -c`                                                                       |
| E2E                                    | 36 specs, 91 `test(`, 18 `test.skip`, 44 `waitForTimeout`, 2 specs órfãos | `find e2e`, `rg`                                                                      |
| Simulações de migration                | 40 scripts                                                                | `ls scripts/tests/migrations-p*`                                                      |
| Thresholds vitest                      | linhas 72 / funções 57 / ramos 61 / statements 68                         | `vitest.config.ts:24-29`                                                              |
| `docs/`                                | 445 arquivos, 40 MB, 377 `.md`                                            | `find docs -type f \| wc -l`; `du -sh`                                                |
| `.md` na raiz                          | 32                                                                        | `ls *.md`                                                                             |
| Guias de molde                         | 32 de 33 em `docs/guides/`                                                | `rg -l 'Este guia cobre…'`                                                            |
| Runbooks                               | 14                                                                        | `ls infra/runbooks`                                                                   |
| `scripts/_tmp-*`                       | 146 de 247                                                                | `ls scripts \| grep -c '^_tmp'`                                                       |
| Variáveis `VITE_*` lidas no front      | 23 distintas (10 de mock)                                                 | `rg -o 'import\.meta\.env\.VITE_[A-Z0-9_]+' src -g '!*.test.*'`                       |
| `COMMENT ON TABLE/COLUMN`              | 167 (91 de tabela)                                                        | `rg -c -i 'comment on (table\|column)' supabase/migrations`                           |

## Achados transversais

1. **Segredo em texto (senha de conta de teste E2E).** `scripts/_tmp-diag-overflow-auditoria.mjs:26`, `scripts/_tmp-validar-animacao-auditoria-viewports.mjs:38`, `scripts/_tmp-shot-auditoria-filtros.mjs:22`, `scripts/_tmp-validar-interacao-auditoria.mjs:23`, `scripts/_tmp-validar-animacao-auditoria-v2.mjs:50`, `scripts/_tmp-validar-animacao-auditoria.mjs:39`, `scripts/_tmp-shot-treinamentos.mjs:26` e `PENDENCIAS.md:92` (que diz que a senha "já esteve pública" e pede a troca). Tipo: senha de usuário admin de teste do projeto de produção. Se foi rotacionada: NÃO VERIFICADO. O gitleaks não pega (não é formato de chave); vale regra própria em `.gitleaks.toml`.
2. **Dado de conta real em documentação.** `docs/ninebox-aprovacao-gestor-vinculo-*.sql` (2 arquivos; o nome de um deles contém primeiro nome de pessoa): linhas 4 e 131 trazem e-mail corporativo e `user_id` de contas reais; `CHANGELOG.md:21` traz e-mail de conta corporativa. 17 arquivos de `docs/` têm sequência em formato de CPF (não conferi se são sintéticos).
3. **Bypass de MFA do E2E: fechado no código.** `src/lib/e2eBypassMfa.ts:14,27` só aceita a variável em `import.meta.env.DEV`, e `scripts/audit-security-config.mjs:298-310` reprova leitura direta. Era o item 3 do Top 10 de 13/11. Falta só o teste E2E do portão (A17.3).
4. **E2E e previews usam o banco de produção**, numa empresa sintética; a limpeza apaga colaboradores e folha dessa empresa a cada run (`e2e.yml:217-226`). Risco de escrita fora do tenant sintético depende só do RLS.
5. **Dry-run de migration com lock em produção** sem `lock_timeout` (`canonical-migrations.yml:739-760`).
6. **45 páginas** mostram estado vazio sem tratar erro (`src/tests/estado-erro-varredura.test.ts:16,39`).
7. **Drift tipos × banco:** 64 tabelas no baseline de divergência (`scripts/.types-drift-baseline.json`, atualizado em 24/12).
8. **Bundle:** orçamento de 8.806 KB de JS no total e 908 KB no maior chunk (`scripts/.bundle-budget.json`).
9. **Observabilidade de fachada:** `monitoring/` tem moldes vazios de 6 fornecedores e `alertmanager.yml` sem receivers; `docs/SLO.md` descreve alertas que não têm para onde ir.
10. **Lógica de pagamento sem dono de revisão** e edges `pix-lote`/`cnab-remessa` sem teste, com chave de rollout por variável de build (`VITE_PAGAMENTO_VIA_EDGE`).
11. **Backup:** não há backup lógico fora do próprio projeto Supabase nem restore ensaiado (dim. 13).
12. **Apps com escrita no repositório:** dois agentes de IA com `Contents: write` e um webhook n8n devolvendo 404 desde 29/08 (`infra/github/apps.md:14,20`, revisão de 15/10).
13. **`arquitetura.md:22` chama o Supabase de "self-hosted"** enquanto todos os workflows apontam para `*.supabase.co`; vale confirmar com quem audita infraestrutura.
14. **Dependência sem uso:** `msw` (`package.json:192`). Duas pastas de edge para OCR (`OCR/` e `process-document-ocr/`).
