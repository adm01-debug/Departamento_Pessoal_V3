# Auditoria byte a byte das branches de outros agentes (13/12/2026)

Objetivo: provar, arquivo a arquivo, que nenhum trabalho deixado em branch por outro agente
foi perdido — e que o que sobrou depois da `main` é versão antiga, não funcionalidade ausente.

## Método (reprodutível)

1. **Identidade de blob** — `git rev-parse <branch>:<arquivo>` vs `git rev-parse origin/main:<arquivo>`,
   mais busca do mesmo hash em **qualquer caminho** da `main` (`git ls-tree -r origin/main`), o que
   detecta arquivo movido/renomeado sem perder conteúdo.
2. **Linhas de código ausentes** — para cada arquivo alterado, as linhas *adicionadas* pela branch
   (diff contra o merge-base) são comparadas com o conteúdo atual do arquivo na `main`; comentários e
   linhas vazias ficam de fora. O que "falta" é o candidato a trabalho real.
3. **Contraparte por assunto** — quando o caminho não existe na `main`, procura-se o mesmo artefato
   sob outro timestamp (o repositório re-timbra migrations em colisão).
4. **Medição ao vivo no canônico** (`frjbfeamybqsejlvmqbl`, read-only) — o efeito do trabalho está em
   produção? É a prova final: migration antiga cujo efeito já está vivo não é trabalho perdido.

## Veredito por branch

| Branch | Escopo | Resíduo medido | Veredito |
| --- | --- | --- | --- |
| `pr1232` | 116 arquivos | 40 blobs idênticos; 66 versões antigas; 3 "únicos" resolvidos | **incorporado** |
| `pr/1360` (empilhada na `#1334`) | 113 arquivos com resíduo | 103 com contraparte de mesmo nome; 10 re-timbradas | **incorporado** |
| `heads/pr/1260` | 35 arquivos | maioria com 0 linhas ausentes; resíduo em workflows reescritos depois | **incorporado** |
| `agente/fix-custo-patronal-real-261206-1200` | 56 commits / 8 arquivos | 84 linhas (51 são inventário gerado) | **incorporado** |

### `pr1232`

- 40 arquivos com blob **idêntico** ao da `main` (mesmo caminho).
- 6 arquivos sem caminho equivalente na `main`: 3 são blobs preexistentes **em outro caminho** da `main`.
- Os 3 restantes, um por um:
  - `20261203160001_admissao_documento_upload_rh.sql|.verify.sql` → a `main` tem
    `20261203160000_admissao_documento_upload_rh.sql|.verify.sql`; o corpo da migration é
    **byte a byte igual** (diff vazio, incluindo `REVOKE`/`GRANT` nas linhas 58-59). Só mudou o
    timestamp, por colisão.
  - `20261206240000_rls_roles_public_para_authenticated.sql|.verify.sql` → na `main` é
    `20261209130000_...` (versão posterior, com o contrato do gate de sidecars documentado no cabeçalho).
  - `20261209130000_indices_fks_sem_indice.sql|.verify.sql` → na `main` é `20261209131500_...`, que trata
    **32** FKs (a branch trata 31). A `main` é superconjunto.
- Medição ao vivo: `0` policies com role `public` nas tabelas de PII cobertas pela migration;
  `32` índices `%_fk` em `public`; RPC `admissao_anexar_documento_rh(uuid,text,text,text,bigint)` existe.

### `pr/1360` (e o que ela empilha da `#1334`)

- 113 arquivos com linhas de código ausentes; **103 têm contraparte de mesmo nome** na `main`.
- Os 10 sem contraparte de caminho são todos re-timbragens de artefatos que já existem na `main`:
  `admissao_documento_upload_rh` (→ `20261203160000`), `indices_fks_sem_indice` (→ `20261209131500`),
  `drop_indices_duplicados` (→ `20261209130100`), `colaboradores_pii_access_no_servidor`
  (→ `20261206051000`), `versiona_mcp_query_sql` (→ `20261210233000_mcp_query_sql_somente_leitura`).
- Caso decisivo `20261209200000_versiona_funcoes_orfas.sql`: a branch tem 10 `CREATE OR REPLACE FUNCTION`
  e 31.891 bytes; a `main` tem 9 e 29.235 bytes **porque removeu de propósito o CREATE de
  `medidas_analytics_reincidencia`**, cujo corpo em produção é mais novo do que o do dump — está
  documentado no próprio cabeçalho da versão da `main`. Ou seja, a `main` é deliberadamente mais nova.

### `heads/pr/1260`

- 35 arquivos; a maioria com **zero** linhas ausentes (`scripts/audit-*.mjs`, `CODEOWNERS`,
  `dependabot.yml`, `action-pins.json`, `healthcheck.yml`).
- O resíduo está em arquivos que a `main` reescreveu depois, e é **menor** que a versão atual:
  `.gitleaksignore` 39 → **135** linhas na `main`; `post-deploy-smoke.yml` 119 → **120**;
  `settings-guard.yml` com o bloco de `permissions` por job (contrato zizmor `excessive-permissions`).

### `agente/fix-custo-patronal-real-261206-1200`

- 56 commits, mas só 8 arquivos com resíduo de 84 linhas — **51 delas são `inventario/estado/rotas.json`**
  (arquivo gerado).
- O fix de jornada está vivo na `main`: `deficitIntrajornada`/`deficitInterjornada` em
  `supabase/functions/processar-ponto/logica.ts` e uso em `index.ts:21,453`.
- O fix de status do ajuste de ponto (etapa `ponto-jorn-0314`) está vivo em
  `src/components/ponto/decisaoAjuste.ts:39-45` — a `main` extraiu para módulo próprio.
- `contarDiasComMarcacao` existe na `main` (`gerar-holerite/diasTrabalhados.ts`) **e o teste**, mas o
  `gerar-holerite/index.ts` foi reescrito para ler `folha_itens` persistidos e não calcula mais dias:
  o helper ficou **sem consumidor** na `main` (ver "Achados que ficam" abaixo).

## Preservação do que existia só no disco

498 branches locais tinham commits fora da `main`; **376 não existiam no `origin`**. Foram todas
empacotadas e enviadas como `refs/archive/2026-12-13/<refname completo>` (5 lotes, **696 refs**
confirmadas no `origin`, **0 workflows disparados** — refs fora de `refs/heads/*` não disparam CI).
Nada foi apagado: o conteúdo continua acessível no GitHub mesmo que a branch local desapareça.

## O que continua não auditado

- As ~254 branches arquivadas que **nunca tiveram PR aberta** e que não estão no quadro acima.
  Todas estão preservadas em `refs/archive/2026-12-13`; a triagem delas segue o mesmo método (itens 1-3).
- As mega-PRs `#1232` e `#1334` continuam **abertas de propósito**: aplicá-las reintroduziria versões
  antigas (31 FKs em vez de 32, sidecars no formato velho, `gerar-holerite` anterior à engine canônica).
  O caminho correto é minerá-las, não mergeá-las.

## Achados que ficam

1. ~~`supabase/functions/gerar-holerite/diasTrabalhados.ts` + `.test.ts` sem consumidor~~
   **NAO PROCEDE (conferido em 13/12)**: `gerar-holerite/index.ts:9` importa `contarDiasComMarcacao`,
   chama em `:152` e passa o resultado para `montarHolerite` em `:154`; `montar.ts:88` usa o valor
   como referencia do salario. O modulo esta ligado na engine e tem teste proprio (`diasTrabalhados.test.ts`).
2. ~~`90` policies em `public` ainda com role `public`~~ **RESOLVIDO e medido em 13/12**: 0 policies
   com role `public`, 690 em `authenticated`, 1 em `anon`, e 0 tabelas com `SELECT` para `anon`. A
   migration `20261214140000` já está efetiva em produção; falta apenas o lançamento no ledger.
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
- **`fix/sync-hardening-auditoria`**: a `main` e **mais estrita** — `scripts/sync/autocommit-local.sh:117-121`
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
com zero) fica coberta pelo mesmo teste mecanico — e o que sobrar de valor aparece nas refs ja
convertidas em PR (quadro acima).

## Varredura das 696 refs por caminho ausente (13/12, noite)

Método mecânico, complementar à triagem por ranking acima: `git ls-tree -r --name-only` de cada uma
das 696 refs contra os 5314 caminhos da `main` -> **178 caminhos ausentes** (177 após descartar
lockfile gerado). Nenhuma ref está contida na `main`; o valor está nos caminhos, não nas refs.

### Candidatas a migration: 18 -> 1 órfã, e ela está superada

Cada candidata foi checada **por objeto** (nome de tabela/função/índice), não por nome de arquivo —
o mesmo trabalho entrou na `main` com timestamp posterior em 17 dos 18 casos:

| arquivo candidato (ref arquivada) | onde está na `main` |
| --- | --- |
| `20261205100000_indices_fks_sem_indice` | `20261209131500` (32 FKs contra 31) |
| `20261205000000_drop_indices_duplicados` | `20261209130100` |
| `20261210050000_filtros_salvos_regra_do_padrao` | `20261211230000` (diff vazio) |
| `20261207120000_ci_auditor_leitura_cron` | `20261211200000` + `.verify` |
| `20261205091000_medida_ciencia_ip_do_gateway` | `20261205091000` (lê `x-forwarded-for`) |
| `20261211210000_trct_grrf_criar_tabelas` | `20261211210000` |
| `20261211240000_login_anomalies_security_invoker` | `20261211240000` |
| `20261206051000_colaboradores_pii_access_no_servidor` | `20261206051000` |

**`20261210040000_ponto_rep_vincular_lote`** (única órfã real, `refs/archive/2026-12-13/heads/pr/1348`)
— veredito **superado**, prova no código: `supabase/functions/ingest-ponto-rep/index.ts:196-227` já
grava os vínculos em `upsert` de até 500 linhas e só recai em linha-a-linha quando o lote bate
`23505` (ambiguidade). A RPC substituiria apenas esse fallback raro por uma chamada, e não carrega a
contabilidade de `pendentesVinculo` que o TS faz depois — reabrir trocaria código testado por um
ganho marginal num caminho de exceção. Fica preservada na ref arquivada.

**`holerite_distribuicoes.tentativas`**: coluna ausente em produção e **0 consumidores** no repo --
feature morta, não recuperar.

### 8 arquivos de UI/utils ausentes: removidos de propósito, não perdidos

`NineBoxMatrix.tsx` (#965), `RewardsApprovalHub.tsx` (#611), `ESocialAIInsights.tsx` (#471),
`esocialEventosPeriodicos.ts` (#1376), `esocialValidators.ts` / `validateBridgeContract.ts` /
`types/result.ts` (#1544 — órfãos provados por grafo de imports: 0 consumidores) e
`processar-ponto/quotaBanco.ts` (nunca esteve na `main`; sem importador na própria branch).

## Medição em produção (13/12) dos itens pendentes no ledger

Consulta direta em `frjbfeamybqsejlvmqbl` (Postgres 17.12), leitura apenas:

| item | estado medido | consequência |
| --- | --- | --- |
| `edge_rate_limit_check(text,int,int,bigint)` | existe, `pronargdefaults=1`, `prosecdef`, `search_path=pg_catalog, public, pg_temp` | `20261211190000` é **no-op**; enumerar é seguro |
| policies em `public` com role `public` | **0** (690 em `authenticated`, 1 em `anon`) | `20261214140000` já efetiva; a dívida das "90 policies `{public}`" está resolvida em produção |
| tabelas `public` com `SELECT` para `anon` | **0** | `20261214150000` já efetiva |
| `folhas_pagamento` | 3 policies; `folhas_pagamento_self_read` usa `folha_do_colaborador(uuid)` | `20261214160000` (recursão) já efetiva |

### Varredura das refs de rate limit / zizmor (14/12)

Todas as refs locais e remotas cujo nome cita `rate-limit` ou `zizmor`, conferidas
item por item. O critério foi `git cherry origin/main <branch>` (compara por
patch-id, não por ancestralidade) mais a leitura do conteúdo efetivo na `main`.
**Nenhuma tem trabalho pendente.**

| ref | PR | veredito medido | evidência |
| --- | --- | --- | --- |
| `claude/fix-replay-rate-limit-default-261214-0120` | #1422 (closed) | superada | o diff era só o `9 +++++++++` que o replay da #1570 já traz (DEFAULT NULL, `SECURITY DEFINER`, `search_path`, guards de `p_window_sec`) |
| `claude/fix-sidecar-rate-limit-261214-0130` | #1583 (open) | **melhoria real, nao mergeada**: PR aberta, aguardando o merge (colide com a #1574 no mesmo `.verify.sql`) | sidecar da `main` tem **1** asserção; a #1583 tem **6**, incluindo `md5(prosrc)` — o hash medido em producao bate (`530408da5de3ebbad25db1befec20601`) |
| `claude/fix-resgate-replay-rate-limit-261214-1300` | #1547 (merged) | incorporada | `git cherry` → 0 commits não incorporados |
| `claude/fix-replay-rate-limit-obsoleto-261212-0235` | #1446 (merged) | incorporada | os 2 commits "não incorporados" são o *undo* do replay (que a #1570 recriou); diff contra a `main` **remove** o replay e o guard novo — não pode voltar |
| `claude/fix-migration-orfa-rate-limit-261213-1600` | #1570 (merged) | incorporada | é a própria `main` (HEAD `18729b5153`) |
| `claude/chore-qa-294-zizmor-261207` | #1169 (merged) | incorporada | `workflow-lint.yml` da `main` já tem `min-severity: low` e zero `continue-on-error`; ruleset já exige `Secret scanning (gitleaks)`; `workflows-report.yml` já tem o padrão `persist-credentials` |
| `copilot/chore-qa-294-zizmor-261213-1500` | #1505 (closed) | superada | o único diff útil era o huno idêntico ao da #1169; o resto era `docs/qa/05-PROGRESSO.md` (etapa 294 já marcada `[x]` na `main`) |
| `refs/arquivo/vigia/...` (5 refs de zizmor/rate-limit) | — | arquivo | espelho das branches acima, já julgadas |

**Worktrees limpos nesta rodada** (diretório com zero alteração pendente —
`git diff HEAD`, `stash list` e `ls-files --others` todos vazios — e commit já
contido na `main`): `/tmp/qa_mver` (`f89b55cfde`, #1499), `/tmp/qa_orph`
(`adce4d712c`, #1526), `zz2613` (`048dd2c2e3`, #1572) e `rl1945` (`18729b5153`,
#1570). Os dois primeiros violavam a regra de só trabalhar dentro de
`~/projetos`; nenhum deles tinha conteúdo próprio.

## Varredura de conteúdo em todas as refs (14/12)

Objetivo: provar que **nenhuma melhoria ficou órfã fora da `main`** — não só no
tema rate limit. Método em três filtros encadeados, cada um mais estrito que o
anterior, aplicado a **todas** as refs do repositório (local + remoto + arquivo
do vigia):

1. `git cherry origin/main <ref>` — 457 refs com ao menos um commit cujo
   *patch-id* não está na `main` (teste correto para squash-merge, diferente de
   ancestralidade).
2. Para cada uma, lista dos arquivos cujo blob difere da `main`: **287 refs**.
   Filtro "falta literal de linha" (`grep -Fxq` de cada `+` do diff contra o
   arquivo da `main`) para descartar "arquivo antigo/refatorado": 265 refs.
3. Discriminador final — `git diff --name-only --diff-filter=A origin/main...<ref>`:
   arquivos que a ref **cria** e a `main` **não tem** (por caminho, ignorando
   `docs/` e `*.md`): **77 refs**. É a população que precisava de veredito
   individual; todas as demais só *modificam* arquivos já existentes.

Cruzamento com as **600 PRs** do repositório (370 merged, 208 closed sem merge,
22 abertas) para saber se cada ref tem dono.

### Classificação das 77 refs com arquivos novos

| Classe | Quantas | Veredito | Evidência |
| --- | --- | --- | --- |
| PR aberta, trabalho vivo | 19 | preservado — aguarda merge | #1558, #1560, #1561, #1562, #1563, #1565, #1566, #1567, #1569, #1571, #1574, #1575, #1576, #1580, #1581, #1582, #1584, #1585 + #1583 |
| Snapshots de mega-PR (refs locais `pr/1232`, `pr/1334`, `pr/1360`, `pr/1343`, `pr/1348`, `pr/1364`, `pr/1276`) | 12 | preservado — são as próprias PRs abertas | refs `pr/*` espelham heads de PR, não branches de trabalho |
| Migrations re-versionadas | ~40 | já efetivas em produção | objeto-a-objeto: as versões da `main` têm outro timestamp (`20261209131500_indices_fks_sem_indice`, `20261210050000_filtros_salvos_regra_do_padrao`, `20261207110000_holerite_distribuicoes_tentativas`, `20261207120000_ci_auditor_leitura_cron`…) |
| Refatoração/consolidação deliberada | 6 | sem perda | ver abaixo |

### Deleções e consolidações — prova de que não houve regressão

Três "arquivos ausentes" que pareciam perda foram **removidos de propósito**, e
cada um tem o commit que prova:

- `src/services/metabaseService.ts` — removido pela **#1004**
  (`735202eec3 fix(seguranca): remove do bundle a secret key do Metabase`).
  Reintroduzir vazaria a chave no bundle público: **não pode voltar**.
- `src/utils/esocialEventosPeriodicos.ts` — removido pela **#1376**
  (`957d2ea571`), que *consolida* a função dentro de `src/services/esocialService.ts`
  (`+16` linhas lá, PR #1352 absorvida). Funcionalidade **preservada em outro
  módulo**; `esocialEventos*` continua sendo consumido na `main`
  (`useMorningBriefing.ts`, testes de `esocialEventos`/`esocialEventosSST`).
- `src/schemas/ponto.ts` — removido pela **#1544**
  (`57c15ed80c chore: remove orfaos de mock e legado provados por grafo de imports`).
- Telas/hooks administrativos da `claude/feat-resgate-telas-admin-dp-261209-2300`
  (PR **#1300**, fechada sem merge): os **28 arquivos** do resgate
  (`GovernancaDadosPage`, `AmbientesDrPage`, `AdministracaoPapeisPage`,
  `AdminManutencaoObservabilidadePage`, `MedidasAnalyticsPage` + 12 hooks) estão
  **todos** presentes na `main` — entraram por outro caminho. Zero ausentes.
- Migrations da PR **#1549** (fechada): os 4 arquivos
  (`20261214130000_profiles_guard_invoker`, `20261214120000_rls_selfservice_holerite_exames`)
  estão na `main`. O diff 2-dot mostra **−1079 linhas**, ou seja a branch estava
  *atrás* da `main`, não à frente.

### Conclusão da varredura

Nenhuma ref do repositório contém código, UI, edge function ou migration que
seja (a) ausente da `main`, (b) sem PR aberta dona e (c) sem commit na `main`
explicando a remoção. O trabalho parcial de outros agentes está todo em PRs
abertas rastreadas ou já absorvido; o que foi descartado foi descartado por
segurança (#1004), consolidação (#1376) ou prova de órfão por grafo de imports
(#1544) — nunca por conveniência.

### As 3 migrations exclusivas de branch que ficaram sem par na `main`

Nenhuma delas é perda, e cada veredito foi medido **no banco de produção** (não
inferido do diff):

| Migration (branch) | Medição em produção | Veredito |
| --- | --- | --- |
| `20261205100100_drop_indices_duplicados_ponto` (#1049, fechada) | `idx_batidas_ponto_colab_data` **ausente**; `idx_batidas_colab_data` e `idx_batidas_ponto_empresa_data` **presentes** | superada — a versão da `main` (`20261209130100_drop_indices_duplicados`, 23 DROPs) dropa só o primeiro e **rejeita** os outros dois: `idx_batidas_ponto_empresa_data` tem irmão com ordem DESC e `idx_batidas_colab_data` não tem irmão de chave igual. Manter é a decisão correta; apagar teria custado dois índices úteis |
| `20261207110000_holerite_distribuicoes_tentativas` (#1092, fechada) | coluna `tentativas` **não existe** | funcionalidade **viva por outro mecanismo** — `distribuir-holerites` grava `retry:<n>` no próprio campo `erro` (`index.ts:320`) e `retentativa.ts` aplica o teto de 5 com testes (`retentativa.test.ts`). A coluna seria uma segunda fonte de verdade para o mesmo contador |
| `20261209200100_versiona_mcp_query_sql` (#1269 / #1334) | função `mcp_query_sql(sql_b64 text, lim integer, allow_all_rows boolean)` **existe** (md5 `ca8c3e54862e0f5d1b6e59a7df3b8d55`) | **lacuna real com dono** — a `main` não versiona a função em nenhuma migration, então banco novo/preview/DR nasce sem o gateway MCP. O arquivo está na mega-PR **#1334** aberta; só entra por ela |

`20261210040000_ponto_rep_vincular_lote` (4º caso sem par) já havia sido provado
superado na rodada anterior: a simulação de hoje dá **0 linhas** a migrar.
