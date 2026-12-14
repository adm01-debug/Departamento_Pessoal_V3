# Auditoria byte a byte das branches de outros agentes (13/12/2026)

Objetivo: provar, arquivo a arquivo, que nenhum trabalho deixado em branch por outro agente
foi perdido â€” e que o que sobrou depois da `main` Ã© versÃ£o antiga, nÃ£o funcionalidade ausente.

## MÃ©todo (reprodutÃ­vel)

1. **Identidade de blob** â€” `git rev-parse <branch>:<arquivo>` vs `git rev-parse origin/main:<arquivo>`,
   mais busca do mesmo hash em **qualquer caminho** da `main` (`git ls-tree -r origin/main`), o que
   detecta arquivo movido/renomeado sem perder conteÃºdo.
2. **Linhas de cÃ³digo ausentes** â€” para cada arquivo alterado, as linhas *adicionadas* pela branch
   (diff contra o merge-base) sÃ£o comparadas com o conteÃºdo atual do arquivo na `main`; comentÃ¡rios e
   linhas vazias ficam de fora. O que "falta" Ã© o candidato a trabalho real.
3. **Contraparte por assunto** â€” quando o caminho nÃ£o existe na `main`, procura-se o mesmo artefato
   sob outro timestamp (o repositÃ³rio re-timbra migrations em colisÃ£o).
4. **MediÃ§Ã£o ao vivo no canÃ´nico** (`frjbfeamybqsejlvmqbl`, read-only) â€” o efeito do trabalho estÃ¡ em
   produÃ§Ã£o? Ã‰ a prova final: migration antiga cujo efeito jÃ¡ estÃ¡ vivo nÃ£o Ã© trabalho perdido.

## Veredito por branch

| Branch | Escopo | ResÃ­duo medido | Veredito |
| --- | --- | --- | --- |
| `pr1232` | 116 arquivos | 40 blobs idÃªnticos; 66 versÃµes antigas; 3 "Ãºnicos" resolvidos | **incorporado** |
| `pr/1360` (empilhada na `#1334`) | 113 arquivos com resÃ­duo | 103 com contraparte de mesmo nome; 10 re-timbradas | **incorporado** |
| `heads/pr/1260` | 35 arquivos | maioria com 0 linhas ausentes; resÃ­duo em workflows reescritos depois | **incorporado** |
| `agente/fix-custo-patronal-real-261206-1200` | 56 commits / 8 arquivos | 84 linhas (51 sÃ£o inventÃ¡rio gerado) | **incorporado** |

### `pr1232`

- 40 arquivos com blob **idÃªntico** ao da `main` (mesmo caminho).
- 6 arquivos sem caminho equivalente na `main`: 3 sÃ£o blobs preexistentes **em outro caminho** da `main`.
- Os 3 restantes, um por um:
  - `20261203160001_admissao_documento_upload_rh.sql|.verify.sql` â†’ a `main` tem
    `20261203160000_admissao_documento_upload_rh.sql|.verify.sql`; o corpo da migration Ã©
    **byte a byte igual** (diff vazio, incluindo `REVOKE`/`GRANT` nas linhas 58-59). SÃ³ mudou o
    timestamp, por colisÃ£o.
  - `20261206240000_rls_roles_public_para_authenticated.sql|.verify.sql` â†’ na `main` Ã©
    `20261209130000_...` (versÃ£o posterior, com o contrato do gate de sidecars documentado no cabeÃ§alho).
  - `20261209130000_indices_fks_sem_indice.sql|.verify.sql` â†’ na `main` Ã© `20261209131500_...`, que trata
    **32** FKs (a branch trata 31). A `main` Ã© superconjunto.
- MediÃ§Ã£o ao vivo: `0` policies com role `public` nas tabelas de PII cobertas pela migration;
  `32` Ã­ndices `%_fk` em `public`; RPC `admissao_anexar_documento_rh(uuid,text,text,text,bigint)` existe.

### `pr/1360` (e o que ela empilha da `#1334`)

- 113 arquivos com linhas de cÃ³digo ausentes; **103 tÃªm contraparte de mesmo nome** na `main`.
- Os 10 sem contraparte de caminho sÃ£o todos re-timbragens de artefatos que jÃ¡ existem na `main`:
  `admissao_documento_upload_rh` (â†’ `20261203160000`), `indices_fks_sem_indice` (â†’ `20261209131500`),
  `drop_indices_duplicados` (â†’ `20261209130100`), `colaboradores_pii_access_no_servidor`
  (â†’ `20261206051000`), `versiona_mcp_query_sql` (â†’ `20261210233000_mcp_query_sql_somente_leitura`).
- Caso decisivo `20261209200000_versiona_funcoes_orfas.sql`: a branch tem 10 `CREATE OR REPLACE FUNCTION`
  e 31.891 bytes; a `main` tem 9 e 29.235 bytes **porque removeu de propÃ³sito o CREATE de
  `medidas_analytics_reincidencia`**, cujo corpo em produÃ§Ã£o Ã© mais novo do que o do dump â€” estÃ¡
  documentado no prÃ³prio cabeÃ§alho da versÃ£o da `main`. Ou seja, a `main` Ã© deliberadamente mais nova.

### `heads/pr/1260`

- 35 arquivos; a maioria com **zero** linhas ausentes (`scripts/audit-*.mjs`, `CODEOWNERS`,
  `dependabot.yml`, `action-pins.json`, `healthcheck.yml`).
- O resÃ­duo estÃ¡ em arquivos que a `main` reescreveu depois, e Ã© **menor** que a versÃ£o atual:
  `.gitleaksignore` 39 â†’ **135** linhas na `main`; `post-deploy-smoke.yml` 119 â†’ **120**;
  `settings-guard.yml` com o bloco de `permissions` por job (contrato zizmor `excessive-permissions`).

### `agente/fix-custo-patronal-real-261206-1200`

- 56 commits, mas sÃ³ 8 arquivos com resÃ­duo de 84 linhas â€” **51 delas sÃ£o `inventario/estado/rotas.json`**
  (arquivo gerado).
- O fix de jornada estÃ¡ vivo na `main`: `deficitIntrajornada`/`deficitInterjornada` em
  `supabase/functions/processar-ponto/logica.ts` e uso em `index.ts:21,453`.
- O fix de status do ajuste de ponto (etapa `ponto-jorn-0314`) estÃ¡ vivo em
  `src/components/ponto/decisaoAjuste.ts:39-45` â€” a `main` extraiu para mÃ³dulo prÃ³prio.
- `contarDiasComMarcacao` existe na `main` (`gerar-holerite/diasTrabalhados.ts`) **e o teste**, mas o
  `gerar-holerite/index.ts` foi reescrito para ler `folha_itens` persistidos e nÃ£o calcula mais dias:
  o helper ficou **sem consumidor** na `main` (ver "Achados que ficam" abaixo).

## PreservaÃ§Ã£o do que existia sÃ³ no disco

498 branches locais tinham commits fora da `main`; **376 nÃ£o existiam no `origin`**. Foram todas
empacotadas e enviadas como `refs/archive/2026-12-13/<refname completo>` (5 lotes, **696 refs**
confirmadas no `origin`, **0 workflows disparados** â€” refs fora de `refs/heads/*` nÃ£o disparam CI).
Nada foi apagado: o conteÃºdo continua acessÃ­vel no GitHub mesmo que a branch local desapareÃ§a.

## O que continua nÃ£o auditado

- As ~254 branches arquivadas que **nunca tiveram PR aberta** e que nÃ£o estÃ£o no quadro acima.
  Todas estÃ£o preservadas em `refs/archive/2026-12-13`; a triagem delas segue o mesmo mÃ©todo (itens 1-3).
- As mega-PRs `#1232` e `#1334` continuam **abertas de propÃ³sito**: aplicÃ¡-las reintroduziria versÃµes
  antigas (31 FKs em vez de 32, sidecars no formato velho, `gerar-holerite` anterior Ã  engine canÃ´nica).
  O caminho correto Ã© minerÃ¡-las, nÃ£o mergeÃ¡-las.

## Achados que ficam

1. ~~`supabase/functions/gerar-holerite/diasTrabalhados.ts` + `.test.ts` sem consumidor~~
   **NAO PROCEDE (conferido em 13/12)**: `gerar-holerite/index.ts:9` importa `contarDiasComMarcacao`,
   chama em `:152` e passa o resultado para `montarHolerite` em `:154`; `montar.ts:88` usa o valor
   como referencia do salario. O modulo esta ligado na engine e tem teste proprio (`diasTrabalhados.test.ts`).
2. ~~`90` policies em `public` ainda com role `public`~~ **RESOLVIDO e medido em 13/12**: 0 policies
   com role `public`, 690 em `authenticated`, 1 em `anon`, e 0 tabelas com `SELECT` para `anon`. A
   migration `20261214140000` jÃ¡ estÃ¡ efetiva em produÃ§Ã£o; falta apenas o lanÃ§amento no ledger.
## Triagem das refs arquivadas (696)

Metodo: (1) ranquear por `git diff --numstat origin/main <ref>` ignorando lockfiles, `inventario/`,
`docs/` e binarios; (2) para cada ref do topo, medir a linha de codigo (sem comentario) que **nao
existe verbatim** na `main` (`grep -cFxf`); (3) auditar byte a byte e provar contra a `main` pela
contraparte mais nova, pelo consumidor ou pelo comportamento.

Amostra medida (40 refs, topo do ranking):

| ref | linhas ausentes | arquivos |
|---|---|---|
| `claude/feat-integracao-muri-3way-261125-0030` | 48506 | 1484 |
| `claude/chore-preserva-wip-medicao-muri-261124-1715` | 22505 | 343 |
| `claude/feat-resgata-trabalho-muri-261124-1400` | 22674 | 959 |
| `safety/pre-sync-20260907-ea354760` | 4983 | 15 |
| `devin/1793220100-rescisao-modalidades-pagamento` | 97 | 3 |
| `devin/1793220119-security-gaps` | 73 | 16 |
| `devin/1793220008-s2200-admissao-fixes` | 42 | 2 |
| `fix/sync-hardening-auditoria` | 25 | 3 |
| `fix/e51-026-lote2` | 21 | 3 |

Fatia de 32 refs logo abaixo do topo: 8486 linhas em 387 arquivos, quase todas dos 3 snapshots MURI;
o resto da fatia fica entre 0 e 97 linhas (11 refs com 0).

### Veredito por ref auditada

- **3 snapshots MURI (Nov 24)**: superados. A `main` e mais nova e maior nas mesmas telas
  (`DashboardExecutivoPage.tsx`: branch 2524 linhas contra 830 na `main`, que ja passou pela onda de
  acessibilidade da #1134 em 07/12; `aria-*`/`role`/`sr-only` em 358 arquivos de `src/`). O snapshot
  nao tem nenhum atributo de acessibilidade na tela do dashboard.
- **`safety/pre-sync-20260907`**: 4823 das 4983 linhas sao `graphify-out/manifest.json` (gerado),
  109 `deno.lock` e 16 `package-lock.json`.
- **`fix/e51-026-lote2`**: trechos genericos de pagina (`AfastamentosPage`, `FaltasPage`,
  `MedidasDisciplinaresPage`) reescritos depois; nada de regra de negocio.
- **`fix/sync-hardening-auditoria`**: a `main` e **mais estrita** â€” `scripts/sync/autocommit-local.sh:117-121`
  falha fechada com `RC=75` e o `SECRET_RE` da `main` cobre `.pgpass`, `.git-credentials` e
  `*credentials*.json|yaml|env`, que a branch nao cobria.
- **`devin/1793220100` (rescisao)**: os mesmos parametros de calculo ja existem em
  `src/components/desligamentos/DesligamentoDetailSheet.tsx:75-78` (interface) e `:553-589` (card).
- **`devin/1793220008` (admissao)**: contrato em PDF e S-2200 em
  `src/components/admissoes/DetalhesAdmissaoDialog.tsx:47-51,676-704`; escape de HTML compartilhado em
  `supabase/functions/_shared/escape.ts:5,117-118`.
- **`devin/1793220119` (security gaps)**: `src/utils/fileSignature.ts` da `main` e superset (webp, heic
  e dois helpers) e tem consumidor (`AfastamentoDocumentManager.tsx:14`, `uploadValidation.ts:1`);
  Turnstile presente em `supabase/functions/auth-login/index.ts`; `upload-certificado` ja valida com zod.

**Conclusao**: nenhuma ref no topo do ranking carrega trabalho perdido. A cauda (ate 97 linhas, 11 refs
com zero) fica coberta pelo mesmo teste mecanico â€” e o que sobrar de valor aparece nas refs ja
convertidas em PR (quadro acima).

## Varredura das 696 refs por caminho ausente (13/12, noite)

MÃ©todo mecÃ¢nico, complementar Ã  triagem por ranking acima: `git ls-tree -r --name-only` de cada uma
das 696 refs contra os 5314 caminhos da `main` -> **178 caminhos ausentes** (177 apÃ³s descartar
lockfile gerado). Nenhuma ref estÃ¡ contida na `main`; o valor estÃ¡ nos caminhos, nÃ£o nas refs.

### Candidatas a migration: 18 -> 1 Ã³rfÃ£, e ela estÃ¡ superada

Cada candidata foi checada **por objeto** (nome de tabela/funÃ§Ã£o/Ã­ndice), nÃ£o por nome de arquivo â€”
o mesmo trabalho entrou na `main` com timestamp posterior em 17 dos 18 casos:

| arquivo candidato (ref arquivada) | onde estÃ¡ na `main` |
| --- | --- |
| `20261205100000_indices_fks_sem_indice` | `20261209131500` (32 FKs contra 31) |
| `20261205000000_drop_indices_duplicados` | `20261209130100` |
| `20261210050000_filtros_salvos_regra_do_padrao` | `20261211230000` (diff vazio) |
| `20261207120000_ci_auditor_leitura_cron` | `20261211200000` + `.verify` |
| `20261205091000_medida_ciencia_ip_do_gateway` | `20261205091000` (lÃª `x-forwarded-for`) |
| `20261211210000_trct_grrf_criar_tabelas` | `20261211210000` |
| `20261211240000_login_anomalies_security_invoker` | `20261211240000` |
| `20261206051000_colaboradores_pii_access_no_servidor` | `20261206051000` |

**`20261210040000_ponto_rep_vincular_lote`** (Ãºnica Ã³rfÃ£ real, `refs/archive/2026-12-13/heads/pr/1348`)
â€” veredito **superado**, prova no cÃ³digo: `supabase/functions/ingest-ponto-rep/index.ts:196-227` jÃ¡
grava os vÃ­nculos em `upsert` de atÃ© 500 linhas e sÃ³ recai em linha-a-linha quando o lote bate
`23505` (ambiguidade). A RPC substituiria apenas esse fallback raro por uma chamada, e nÃ£o carrega a
contabilidade de `pendentesVinculo` que o TS faz depois â€” reabrir trocaria cÃ³digo testado por um
ganho marginal num caminho de exceÃ§Ã£o. Fica preservada na ref arquivada.

**`holerite_distribuicoes.tentativas`**: coluna ausente em produÃ§Ã£o e **0 consumidores** no repo --
feature morta, nÃ£o recuperar.

### 8 arquivos de UI/utils ausentes: removidos de propÃ³sito, nÃ£o perdidos

`NineBoxMatrix.tsx` (#965), `RewardsApprovalHub.tsx` (#611), `ESocialAIInsights.tsx` (#471),
`esocialEventosPeriodicos.ts` (#1376), `esocialValidators.ts` / `validateBridgeContract.ts` /
`types/result.ts` (#1544 â€” Ã³rfÃ£os provados por grafo de imports: 0 consumidores) e
`processar-ponto/quotaBanco.ts` (nunca esteve na `main`; sem importador na prÃ³pria branch).

## MediÃ§Ã£o em produÃ§Ã£o (13/12) dos itens pendentes no ledger

Consulta direta em `frjbfeamybqsejlvmqbl` (Postgres 17.12), leitura apenas:

| item | estado medido | consequÃªncia |
| --- | --- | --- |
| `edge_rate_limit_check(text,int,int,bigint)` | existe, `pronargdefaults=1`, `prosecdef`, `search_path=pg_catalog, public, pg_temp` | `20261211190000` Ã© **no-op**; enumerar Ã© seguro |
| policies em `public` com role `public` | **0** (690 em `authenticated`, 1 em `anon`) | `20261214140000` jÃ¡ efetiva; a dÃ­vida das "90 policies `{public}`" estÃ¡ resolvida em produÃ§Ã£o |
| tabelas `public` com `SELECT` para `anon` | **0** | `20261214150000` jÃ¡ efetiva |
| `folhas_pagamento` | 3 policies; `folhas_pagamento_self_read` usa `folha_do_colaborador(uuid)` | `20261214160000` (recursÃ£o) jÃ¡ efetiva |

### Varredura das refs de rate limit / zizmor (14/12)

Todas as refs locais e remotas cujo nome cita `rate-limit` ou `zizmor`, conferidas
item por item. O critÃ©rio foi `git cherry origin/main <branch>` (compara por
patch-id, nÃ£o por ancestralidade) mais a leitura do conteÃºdo efetivo na `main`.
**Nenhuma tem trabalho pendente.**

| ref | PR | veredito medido | evidÃªncia |
| --- | --- | --- | --- |
| `claude/fix-replay-rate-limit-default-261214-0120` | #1422 (closed) | superada | o diff era sÃ³ o `9 +++++++++` que o replay da #1570 jÃ¡ traz (DEFAULT NULL, `SECURITY DEFINER`, `search_path`, guards de `p_window_sec`) |
| `claude/fix-sidecar-rate-limit-261214-0130` | #1583 (open) | **melhoria real, nao mergeada**: PR aberta, aguardando o merge (colide com a #1574 no mesmo `.verify.sql`) | sidecar da `main` tem **1** asserÃ§Ã£o; a #1583 tem **6**, incluindo `md5(prosrc)` â€” o hash medido em producao bate (`530408da5de3ebbad25db1befec20601`) |
| `claude/fix-resgate-replay-rate-limit-261214-1300` | #1547 (merged) | incorporada | `git cherry` â†’ 0 commits nÃ£o incorporados |
| `claude/fix-replay-rate-limit-obsoleto-261212-0235` | #1446 (merged) | incorporada | os 2 commits "nÃ£o incorporados" sÃ£o o *undo* do replay (que a #1570 recriou); diff contra a `main` **remove** o replay e o guard novo â€” nÃ£o pode voltar |
| `claude/fix-migration-orfa-rate-limit-261213-1600` | #1570 (merged) | incorporada | Ã© a prÃ³pria `main` (HEAD `18729b5153`) |
| `claude/chore-qa-294-zizmor-261207` | #1169 (merged) | incorporada | `workflow-lint.yml` da `main` jÃ¡ tem `min-severity: low` e zero `continue-on-error`; ruleset jÃ¡ exige `Secret scanning (gitleaks)`; `workflows-report.yml` jÃ¡ tem o padrÃ£o `persist-credentials` |
| `copilot/chore-qa-294-zizmor-261213-1500` | #1505 (closed) | superada | o Ãºnico diff Ãºtil era o huno idÃªntico ao da #1169; o resto era `docs/qa/05-PROGRESSO.md` (etapa 294 jÃ¡ marcada `[x]` na `main`) |
| `refs/arquivo/vigia/...` (5 refs de zizmor/rate-limit) | â€” | arquivo | espelho das branches acima, jÃ¡ julgadas |

**Worktrees limpos nesta rodada** (diretÃ³rio com zero alteraÃ§Ã£o pendente â€”
`git diff HEAD`, `stash list` e `ls-files --others` todos vazios â€” e commit jÃ¡
contido na `main`): `/tmp/qa_mver` (`f89b55cfde`, #1499), `/tmp/qa_orph`
(`adce4d712c`, #1526), `zz2613` (`048dd2c2e3`, #1572) e `rl1945` (`18729b5153`,
#1570). Os dois primeiros violavam a regra de sÃ³ trabalhar dentro de
`~/projetos`; nenhum deles tinha conteÃºdo prÃ³prio.

## Varredura de conteÃºdo em todas as refs (14/12)

Objetivo: provar que **nenhuma melhoria ficou Ã³rfÃ£ fora da `main`** â€” nÃ£o sÃ³ no
tema rate limit. MÃ©todo em trÃªs filtros encadeados, cada um mais estrito que o
anterior, aplicado a **todas** as refs do repositÃ³rio (local + remoto + arquivo
do vigia):

1. `git cherry origin/main <ref>` â€” 457 refs com ao menos um commit cujo
   *patch-id* nÃ£o estÃ¡ na `main` (teste correto para squash-merge, diferente de
   ancestralidade).
2. Para cada uma, lista dos arquivos cujo blob difere da `main`: **287 refs**.
   Filtro "falta literal de linha" (`grep -Fxq` de cada `+` do diff contra o
   arquivo da `main`) para descartar "arquivo antigo/refatorado": 265 refs.
3. Discriminador final â€” `git diff --name-only --diff-filter=A origin/main...<ref>`:
   arquivos que a ref **cria** e a `main` **nÃ£o tem** (por caminho, ignorando
   `docs/` e `*.md`): **77 refs**. Ã‰ a populaÃ§Ã£o que precisava de veredito
   individual; todas as demais sÃ³ *modificam* arquivos jÃ¡ existentes.

Cruzamento com as **600 PRs** do repositÃ³rio (370 merged, 208 closed sem merge,
22 abertas) para saber se cada ref tem dono.

### ClassificaÃ§Ã£o das 77 refs com arquivos novos

| Classe | Quantas | Veredito | EvidÃªncia |
| --- | --- | --- | --- |
| PR aberta, trabalho vivo | 19 | preservado â€” aguarda merge | #1558, #1560, #1561, #1562, #1563, #1565, #1566, #1567, #1569, #1571, #1574, #1575, #1576, #1580, #1581, #1582, #1584, #1585 + #1583 |
| Snapshots de mega-PR (refs locais `pr/1232`, `pr/1334`, `pr/1360`, `pr/1343`, `pr/1348`, `pr/1364`, `pr/1276`) | 12 | preservado â€” sÃ£o as prÃ³prias PRs abertas | refs `pr/*` espelham heads de PR, nÃ£o branches de trabalho |
| Migrations re-versionadas | ~40 | jÃ¡ efetivas em produÃ§Ã£o | objeto-a-objeto: as versÃµes da `main` tÃªm outro timestamp (`20261209131500_indices_fks_sem_indice`, `20261210050000_filtros_salvos_regra_do_padrao`, `20261207110000_holerite_distribuicoes_tentativas`, `20261207120000_ci_auditor_leitura_cron`â€¦) |
| RefatoraÃ§Ã£o/consolidaÃ§Ã£o deliberada | 6 | sem perda | ver abaixo |

### DeleÃ§Ãµes e consolidaÃ§Ãµes â€” prova de que nÃ£o houve regressÃ£o

TrÃªs "arquivos ausentes" que pareciam perda foram **removidos de propÃ³sito**, e
cada um tem o commit que prova:

- `src/services/metabaseService.ts` â€” removido pela **#1004**
  (`735202eec3 fix(seguranca): remove do bundle a secret key do Metabase`).
  Reintroduzir vazaria a chave no bundle pÃºblico: **nÃ£o pode voltar**.
- `src/utils/esocialEventosPeriodicos.ts` â€” removido pela **#1376**
  (`957d2ea571`), que *consolida* a funÃ§Ã£o dentro de `src/services/esocialService.ts`
  (`+16` linhas lÃ¡, PR #1352 absorvida). Funcionalidade **preservada em outro
  mÃ³dulo**; `esocialEventos*` continua sendo consumido na `main`
  (`useMorningBriefing.ts`, testes de `esocialEventos`/`esocialEventosSST`).
- `src/schemas/ponto.ts` â€” removido pela **#1544**
  (`57c15ed80c chore: remove orfaos de mock e legado provados por grafo de imports`).
- Telas/hooks administrativos da `claude/feat-resgate-telas-admin-dp-261209-2300`
  (PR **#1300**, fechada sem merge): os **28 arquivos** do resgate
  (`GovernancaDadosPage`, `AmbientesDrPage`, `AdministracaoPapeisPage`,
  `AdminManutencaoObservabilidadePage`, `MedidasAnalyticsPage` + 12 hooks) estÃ£o
  **todos** presentes na `main` â€” entraram por outro caminho. Zero ausentes.
- Migrations da PR **#1549** (fechada): os 4 arquivos
  (`20261214130000_profiles_guard_invoker`, `20261214120000_rls_selfservice_holerite_exames`)
  estÃ£o na `main`. O diff 2-dot mostra **âˆ’1079 linhas**, ou seja a branch estava
  *atrÃ¡s* da `main`, nÃ£o Ã  frente.

### ConclusÃ£o da varredura

Nenhuma ref do repositÃ³rio contÃ©m cÃ³digo, UI, edge function ou migration que
seja (a) ausente da `main`, (b) sem PR aberta dona e (c) sem commit na `main`
explicando a remoÃ§Ã£o. O trabalho parcial de outros agentes estÃ¡ todo em PRs
abertas rastreadas ou jÃ¡ absorvido; o que foi descartado foi descartado por
seguranÃ§a (#1004), consolidaÃ§Ã£o (#1376) ou prova de Ã³rfÃ£o por grafo de imports
(#1544) â€” nunca por conveniÃªncia.

### As 3 migrations exclusivas de branch que ficaram sem par na `main`

Nenhuma delas Ã© perda, e cada veredito foi medido **no banco de produÃ§Ã£o** (nÃ£o
inferido do diff):

| Migration (branch) | MediÃ§Ã£o em produÃ§Ã£o | Veredito |
| --- | --- | --- |
| `20261205100100_drop_indices_duplicados_ponto` (#1049, fechada) | `idx_batidas_ponto_colab_data` **ausente**; `idx_batidas_colab_data` e `idx_batidas_ponto_empresa_data` **presentes** | superada â€” a versÃ£o da `main` (`20261209130100_drop_indices_duplicados`, 23 DROPs) dropa sÃ³ o primeiro e **rejeita** os outros dois: `idx_batidas_ponto_empresa_data` tem irmÃ£o com ordem DESC e `idx_batidas_colab_data` nÃ£o tem irmÃ£o de chave igual. Manter Ã© a decisÃ£o correta; apagar teria custado dois Ã­ndices Ãºteis |
| `20261207110000_holerite_distribuicoes_tentativas` (#1092, fechada) | coluna `tentativas` **nÃ£o existe** | funcionalidade **viva por outro mecanismo** â€” `distribuir-holerites` grava `retry:<n>` no prÃ³prio campo `erro` (`index.ts:320`) e `retentativa.ts` aplica o teto de 5 com testes (`retentativa.test.ts`). A coluna seria uma segunda fonte de verdade para o mesmo contador |
| `20261209200100_versiona_mcp_query_sql` (#1269 / #1334) | funÃ§Ã£o `mcp_query_sql(sql_b64 text, lim integer, allow_all_rows boolean)` **existe** (md5 `ca8c3e54862e0f5d1b6e59a7df3b8d55`) | **lacuna real com dono** â€” a `main` nÃ£o versiona a funÃ§Ã£o em nenhuma migration, entÃ£o banco novo/preview/DR nasce sem o gateway MCP. O arquivo estÃ¡ na mega-PR **#1334** aberta; sÃ³ entra por ela |

`20261210040000_ponto_rep_vincular_lote` (4Âº caso sem par) jÃ¡ havia sido provado
superado na rodada anterior: a simulaÃ§Ã£o de hoje dÃ¡ **0 linhas** a migrar.

### Commits inalcanÃ§Ã¡veis e stashes (15/12)

O ponto mais profundo da auditoria: o que **nÃ£o estÃ¡ em nenhuma ref** â€” nem
branch, nem PR, nem tag. Um `git stash` esquecido ou um force-push podem deixar
trabalho sÃ³ no ODB do repositÃ³rio, invisÃ­vel para qualquer varredura de refs.

**MÃ©todo.** `git stash list` â†’ **0** entradas (nenhum stash pendente no clone).
`git fsck --unreachable --no-reflogs` â†’ **1065 commits** sem ref. Para cada um,
`git diff-tree --diff-filter=A` listou os arquivos que ele **cria**: 1296 pares
(commit, arquivo) â†’ **890 caminhos Ãºnicos**. Comparados com
`git ls-tree -r origin/main`, **73 caminhos** nÃ£o existem na `main`. Esses 73
foram classificados um a um:

| Classe | NÂº de caminhos | Prova |
| --- | --- | --- |
| Lixo de diagnÃ³stico e worktree | 22 | `.diag*/sql-diag-output-*/`, `.husky/_/*` (instalaÃ§Ã£o do husky, gerada), `_worktrees/...` (caminho colado por engano) |
| Arquivo de cÃ³digo morto jÃ¡ removido da `main` | 14 | Componentes deletados por **#1540** (`chore: remove 11 orfaos superados`) e **#1542** (`chore: remove extracao abandonada do formulario de rescisao`); mocks/serviÃ§os removidos por **#1544**, **#1004** (secret do Metabase) e **#1376** |
| Teste cujo alvo nÃ£o existe mais ou foi coberto por teste renomeado | 6 | `provisao-encargos-135.test.ts` â†’ as funÃ§Ãµes que ele cobria (`calcularProvisaoFerias/13`) **nÃ£o existem mais** na `main`; `useStepUpMfa.test.ts` â†’ hoje Ã© `useStepUpMfa.test.tsx` na `main`; `BeneficiosPage.exclusao.test.tsx` â†’ coberto por `BeneficiosPageAcoes.test.tsx:168` ("plano sem adesÃ£o permite excluir"); `corsAmbiente.test.ts` â†’ `corsAmbiente.ts` nÃ£o existe na `main`; `QuickActionsMenu.test.tsx`/`FormularioRescisao.test.tsx` â†’ alvo removido |
| Migration re-versionada (mesmo slug, outro timestamp) | 12 | slugs `admissao_documento_upload_rh`, `indices_fks_sem_indice`, `colaboradores_pii_access_no_servidor`, `ci_auditor_leitura_cron`, `trct_grrf_criar_tabelas`, `filtros_salvos_regra_do_padrao` â€” todos com par na `main` |
| Migration com PR aberta dona | 4 | `qa133_rubricas_ferias_catalogo` â†’ **#1566**; `revoke_execute_refresh_passivo_trabalhista` â†’ **#1574** |
| ImplementaÃ§Ã£o superada ou decisÃ£o documentada | 15 | ver abaixo |

**As trÃªs decisÃµes da Ãºltima linha, com mediÃ§Ã£o em produÃ§Ã£o:**

- `20261211220000_ponto_rep_vincular_lote` (RPC que gravaria os vÃ­nculos REP em
  uma chamada). MediÃ§Ã£o: `pg_proc` **nÃ£o tem** `ponto_rep_vincular_lote`. Mas a
  *intenÃ§Ã£o* â€” trocar 1 UPDATE por funcionÃ¡rio por gravaÃ§Ã£o em lote â€” estÃ¡
  **implementada na `main` por outro caminho**: `ingest-ponto-rep/index.ts:198-201`
  usa `upsert` em lotes de `LOTE_VINCULO = 500` com fallback linha a linha
  apenas quando o lote inteiro bate em ambiguidade. A RPC seria uma segunda
  forma de fazer o mesmo, sem ganho: superada.
- `20261210051000_passivo_trabalhista_cron` (agendar `refresh-passivo-23h`).
  MediÃ§Ã£o: **0 jobs** em `cron.job` citam `refresh_passivo`, e as 4 MVs
  (`mv_saldo_ferias`, `mv_provisao_13`, `mv_fgts_passivo`, `mv_passivo_trabalhista`)
  estÃ£o **`relispopulated = false`** em produÃ§Ã£o. Ou seja: nunca foram
  populadas â€” mas **nada as lÃª** (`git grep` em `src/` e `supabase/functions` â†’
  0 referÃªncias). Agendar refresh noturno de 4 MVs sem consumidor seria custo
  diÃ¡rio sem efeito de negÃ³cio. Fica **deliberadamente nÃ£o agendado**, como jÃ¡
  registram `docs/agentes/decisoes-e-gaps.md:495` e o plano QA-188.
- `provisao-encargos-135` (alÃ­quota Ãºnica dos encargos da provisÃ£o). As funÃ§Ãµes
  que o commit corrigia foram **removidas da `main`**; a alÃ­quota Ãºnica hoje vive
  em `src/calculators/tabelas.ts:110` (`aliquotaEncargosProvisao(regime, anexo)`),
  consumida pela edge `calcular-provisoes`. Nada a resgatar.

**O que sobra como trabalho real de terceiros:** as duas migrations com PR aberta
(#1566 e #1574) e o teste `scripts/ci/notifica-falha.unit.mjs`, que jÃ¡ estÃ¡
dentro da **#1565** aberta. Nenhum commit inalcanÃ§Ã¡vel contÃ©m cÃ³digo, UI, edge
function ou migration ao mesmo tempo ausente da `main` e sem dono.

### O gate `secdef-authz` tem 1 achado vivo, e ele estÃ¡ mascarado

`audit-secdef-authz.mjs` roda **depois** de `audit-rls-tenant-open.mjs`
(`.github/workflows/ci.yml:657` e `:665`), entÃ£o enquanto o gate de RLS reprovar o
resultado do secdef nunca aparece. Rodando-o direto contra produÃ§Ã£o (15/12):

- **480** funÃ§Ãµes auditadas na versÃ£o da `main`, **296** com o filtro de funÃ§Ã£o de
  gatilho (PR **#1598**) â€” o veredito Ã© o **mesmo** nas duas.
- **1 achado real:** `public.refresh_passivo_trabalhista()` Ã© `SECURITY DEFINER`
  e executÃ¡vel por **`anon`** (ACL `=X/postgres`). NÃ£o vaza dado (retorna `void`),
  mas qualquer portador da chave anÃ´nima pode forÃ§ar 4 `REFRESH MATERIALIZED VIEW
  CONCURRENTLY` â€” vetor de carga nÃ£o autenticado. A correÃ§Ã£o existe e estÃ¡ na
  **#1574** (`20261214170000_revoke_execute_refresh_passivo_trabalhista.sql`).