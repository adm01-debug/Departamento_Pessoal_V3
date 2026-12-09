# Banco de dados — referência para agentes

Ler quando for rodar SQL, criar/aplicar migration, mexer em RLS, testar tela que escreve ou auditar o ledger.
Resumo das regras na seção 5 do `AGENTS.md`; aqui está o detalhe. Errar o banco já causou retrabalho real
(lote de julho/2026: 30 versões no ledger sem o DDL ter rodado — `infra/runbooks/RECONCILIACAO_DRIFT_MIGRATIONS.md`).

## Onde se trabalha

| Situação                                          | Banco                             | Como                                                                                               |
| ------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------- |
| Diagnóstico                                       | **produção, só leitura**          | `canonical-sql-diag.yml` (`workflow_dispatch`, read-only); nunca escrita para "testar"             |
| Migration nova                                    | arquivo em `supabase/migrations/` | PR → `validate` → merge na `main` → `apply` → `verify` (abaixo)                                    |
| Teste de comportamento de banco                   | **Postgres descartável**          | `npm run test:migrations*` (`scripts/tests/migrations-*.sh`, contêiner efêmero); nunca no canônico |
| Migration destrutiva, segredos, rotação de chaves | **só com o dono**                 | `infra/runbooks/ROTACAO_SEGREDOS.md`, `BREAK_GLASS.md`                                             |

**Não existe desvio para banco local.** `src/integrations/supabase/client.ts:11-12` exige
`VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` e usa exatamente o que estiver no `.env`; o
`VITE_SUPABASE_FUNCTIONS_BASE=/functions/v1` só faz as chamadas de edge passarem pelo proxy do Vite. Se o `.env`
aponta para o projeto canônico, **o `npm run dev` e o E2E escrevem em produção** — confira antes de testar tela
que grava.

## Banco CANÔNICO

`frjbfeamybqsejlvmqbl` — `project_id` em `supabase/config.toml:3` (corrigido em 30/08/2026; antes apontava para
o projeto errado). É o alvo de `canonical-migrations.yml` (`CANONICAL_REF`), `canonical-edge-functions.yml`,
`canonical-probes.yml` e `canonical-sql-diag.yml`.

### Bancos que NÃO são deste projeto (não escrever neles)

A sessão costuma carregar MCPs de Supabase de outros produtos do dono (Zapp Web V2, Gestão de Clientes, Gestão de
Produtos). Nome parecido, banco diferente: antes de qualquer escrita confira o ref do projeto contra
`supabase/config.toml`. Para este repo, escrita em banco **só** pelos workflows canônicos.

## Regras de migration

1. **Ledger não prova DDL aplicado.** `supabase_migrations.schema_migrations` registra que a versão foi
   _marcada_ como aplicada, não que o efeito existe no schema vivo. Toda aplicação exige **duas provas**: entrada
   no ledger **e** verificação do efeito (policy existe/sumiu, grant revogado, `search_path` setado).
2. **Canal único:** `canonical-migrations.yml` por `workflow_dispatch`, environment `production`. Nunca `psql`
   nem MCP direto contra produção fora desse workflow.
3. **Prova de intenção:** o input `confirm_project_ref` exige digitar `frjbfeamybqsejlvmqbl` por extenso.
4. **`apply` e `verify` só da `main`** (gate de branch no workflow): DDL em produção só parte de código mergeado —
   sidecar de branch aberta poderia desligar `default_transaction_read_only` e escrever no canônico.
5. **Escopo fechado:** editar o step "Preparar somente as migrações aprovadas" **substituindo** a lista pelo lote
   atual. Acumular reaplica `CREATE POLICY` não-idempotente e quebra com "policy already exists".
6. **`mode: validate` primeiro, sempre:** roda o lote dentro de `BEGIN … ROLLBACK` contra o banco real; corrigir e
   revalidar até `CANONICAL_MIGRATION_DRY_RUN_OK`.
7. **`mode: apply`:** mesma lista validada em `BEGIN … COMMIT`, com `INSERT … ON CONFLICT DO NOTHING` no ledger.
8. **Verificação é parte do workflow:** o step "Verificar objetos e ledger" consulta o catálogo (`pg_policies`,
   `has_function_privilege`…) e falha o job se o efeito não bater, mesmo com o `COMMIT` feito. Cada lote novo edita
   essa query; padrão em `20260924192541_p1_registros_ponto_role_policy.sql`.
9. **Sidecar `.verify.sql`:** toda migration que promete efeito verificável ganha
   `<versao>_<nome>.verify.sql` ao lado; `mode: verify` roda os sidecars da lista passada em `migration_files`.
10. **Falhou depois do `COMMIT`:** não "consertar" com outra migration no impulso — seguir
    `infra/runbooks/MIGRATIONS.md` ("O que fazer quando a verificação falhar depois do `COMMIT`") e
    `ROLLBACK_SCHEMA.md`.

11. **`CREATE TABLE IF NOT EXISTS` não redefine tabela existente.** Ele é silencioso: se a tabela já existe, o
    bloco inteiro é ignorado — inclusive as colunas que você "declarou". Foi assim que
    `supabase/migrations/20260509181501_4a2d0f1d-ae8b-44db-a4cf-1979dd0f353a.sql:27-34` passou a descrever um
    `audit_log` (`usuario_id`, `dados_antigos`, `timestamp`) que nunca existiu no schema vivo (`user_id`,
    `dados_anteriores`, `created_at`). O mesmo arquivo redefine `process_audit_log()` com um corpo que também
    não é o vivo (a função real grava em `public.auditoria_logs`). Antes de mexer em objeto existente, leia o
    catálogo (`information_schema.columns`, `pg_get_functiondef`) e escreva `ALTER TABLE` idempotente — nunca
    `CREATE TABLE IF NOT EXISTS` esperando mudança.

Checklist de PR que toca `supabase/migrations/`: `infra/runbooks/MIGRATIONS.md`.

## RLS e isolamento por empresa

Tabela ou coluna nova: RLS **ligada** e policies por `empresa_id` — o isolamento multiempresa é feito na policy, não
no front. O gateway `external-db-bridge` também escopa por `empresa_id`, mas não substitui a policy.

Quem cobra isso no CI (`ci.yml`, job "Integridade do banco canônico (live)"): `scripts/audit-rls-pii.mjs`
(regressão de RLS sobre PII), `audit-rls-least-privilege.mjs` (papel no caminho de escrita) e
`audit-rls-tenant-open.mjs` (política permissiva irrestrita em tabela multi-tenant). Mais: "P0 database migration
simulations" (3 shards) e "RLS live (pós-merge, não bloqueante)".

## Edge Functions

- Deploy só por `canonical-edge-functions.yml`: push na `main` quando `supabase/functions/**` ou `config.toml`
  mudam, PR roda apenas dry-run (`deno check` + diff, sem segredos), `workflow_dispatch` exige
  `confirm_project_ref`. Nunca `supabase functions deploy` na mão.
- `verify_jwt` é **deny-by-default**: função não listada em `supabase/config.toml` exige JWT. `verify_jwt = false`
  só para endpoint deliberadamente público e com justificativa escrita no próprio `config.toml` (hoje 8 funções) —
  cada uma com controle próprio (CORS allowlist, rate limit, CSRF).
- Gateway `external-db-bridge`: POST-only, JWT nos writes, CSRF fail-closed, rate limit, denylist de tabelas e
  allowlist de RPC. Detalhe e runbook de desempenho em `docs/agentes/arquitetura.md` e
  `infra/runbooks/BRIDGE_PERFORMANCE.md`.

## `canonical-sql-diag.yml` em modo não-PII: consertado em 21/11/2026

**Estado atual: funciona.** A `20261121200000_ci_auditor_grant_set_role.sql` (PR #791) concedeu `ci_auditor` ao
papel da conexão: validate run 44950842956 (`GRANT ROLE`, `CANONICAL_MIGRATION_DRY_RUN_OK`), apply run 44951018325
e diagnóstico com `allow_pii=false` run 44951290182, os três success. O guard W27 continua valendo: escreva a
consulta como manda a seção "Duas armadilhas" abaixo (o run 44951154557 reprovou por usar alias e `'public'`
literal em comparação; o 44951397125, por `pg_class.oid`). O texto a seguir é o histórico do defeito.

Até 21/11/2026, com `allow_pii=false`, o
`scripts/diag/run-sql-diag.mjs` prefixa a consulta com `SET LOCAL ROLE ci_auditor;`
(`:225`) e o psql morre antes de qualquer consulta:

```
ERROR:  permission denied to set role "ci_auditor"
##[error]a consulta falhou no canônico
```

Reproduzido em dois runs independentes, com consultas diferentes:
[44235639541](https://github.com/adm01-debug/Departamento_Pessoal_V3/actions/runs/44235639541)
(ledger) e
[44240698826](https://github.com/adm01-debug/Departamento_Pessoal_V3/actions/runs/44240698826)
(`pg_proc`).

**Causa raiz:** `supabase/migrations/20261015160000_ci_auditor_readonly_role.sql:19` faz
`CREATE ROLE ci_auditor WITH LOGIN ... NOINHERIT` e dá os GRANTs de leitura, mas **não existe
nenhum `GRANT ci_auditor TO <papel da conexão>` em todo o `supabase/`**. `SET ROLE` exige
pertencer ao papel; o papel existe, está configurado, e ninguém pode assumi-lo.

**Consequência prática:** toda consulta de diagnóstico read-only falha, e o modo
`allow_pii=true` (que pula o `SET LOCAL ROLE`, `:225`) passou a ser o único caminho — justamente
o que manda o resultado para artifact de retenção de 1 dia, baixável por qualquer usuário
autenticado do GitHub em repositório público. O controle desenhado para proteger virou o
controle que obriga a usar o caminho menos protegido.

**Correção é decisão do dono (regra 8):** um `GRANT ci_auditor TO <papel>` é DDL em produção, e
alterar o `SET LOCAL ROLE` no workflow é CI. Enquanto não houver decisão, para diagnóstico de
catálogo (`pg_catalog`, `information_schema`) use o modo `verify` do
`canonical-migrations.yml` com um sidecar, que roda com `default_transaction_read_only=on` e
**sem** `SET ROLE` — foi assim que as 5 migrations resgatadas foram provadas no banco.

### Pré-requisitos do `mode=verify` como alternativa (não é consulta livre)

O `mode=verify` do `canonical-migrations.yml` **não substitui** uma consulta ad-hoc. Ele tem três
exigências, e omiti-las aqui faria alguém tentar e falhar:

1. **a migration tem de estar no ledger** — o passo checa
   `count(*) = 1` em `supabase_migrations.schema_migrations` antes de rodar o sidecar
   (`canonical-migrations.yml:501-544`), e recusa migration pendente;
2. **a saída só pode ter linhas `ok`** — toda linha não-vazia é comparada com `ok` literal, então a
   consulta precisa ser reescrita como **asserção**, não como listagem. Listar as sobrecargas de
   `pg_proc` direto reprovaria o workflow;
3. **só roda a partir da `main`** — há um gate de branch (`canonical-migrations.yml:46-58`).

Ou seja: serve para **verificar um invariante** sobre o banco (foi assim que as 5 migrations
resgatadas foram provadas), não para explorar. Para exploração sem o papel `ci_auditor` não há hoje
caminho seguro — é o que o item acima pede para decidir.

### Duas armadilhas do guard W27, para quem for escrever uma consulta ali

O guard de PII em `scripts/diag/run-sql-diag.mjs:137-166` é conservador por regex, e duas coisas
legítimas reprovam sem relação com PII:

1. **`FROM (VALUES ...)`** — qualquer `FROM` sem schema explícito é tratado como `public`
   (`:146`), então uma lista literal basta para reprovar;
2. **alias de tabela** — o regex de referência qualificada (`:138`) casa **qualquer** `x.y`, e
   `p.proname` / `n.oid` entram como "schemas" desconhecidos. Consulta com alias reprova.

Escreva sem alias e com o nome completo (`pg_catalog.pg_proc`, `pronamespace =
'public'::regnamespace`) que o guard aceita.

## `Supabase Preview` vermelho na `main` NÃO é regressão (medido 2026-11-18)

O check `Supabase Preview` falha na `main` com `Remote migration versions not found in local
migrations directory.`. Já era vermelho antes dos merges de 2026-11-18 — **não é regressão de PR
nenhuma** e não é check obrigatório.

Causa medida: o ledger tem **316** versões sem arquivo no repo (DDL aplicada pelo Studio/Lovable em
jul/2026, `name` nulo ou UUID) e o repo tem **52** arquivos sem entrada no ledger. Das 52, medido arquivo por arquivo: **7 aplicadas, 2 supersedidas, 8 parciais, 19 ausentes e 16
não verificáveis** sem `db_query`. Ou seja **27 têm DDL que NÃO está viva** — trabalho mergeado na
`main` e nunca aplicado. **Não faça backfill do ledger**: registrar as que nunca rodaram esconderia
a lacuna para sempre. Uma delas é bug de produção agora: `govbr_auth_state` não tem `user_id`, e a
edge `auth-gov-br` insere essa coluna em `supabase/functions/auth-gov-br/index.ts:130`, então o
login com gov.br falha. Medição e as 27: `docs/auditoria/MIGRATIONS_ORFAS_MURI_2026-11-16.md` §12. Medição completa:
`docs/auditoria/MIGRATIONS_ORFAS_MURI_2026-11-16.md` §11.

Não reconcilie o ledger por conta própria: INSERT em `supabase_migrations.schema_migrations` de
produção é regra 8 do Fluxo Git. A integridade real é coberta por
`Integridade do banco canônico (live)`, que passa.

## Runbooks de banco (`infra/runbooks/`)

`MIGRATIONS.md` (processo auditável) · `RECONCILIACAO_DRIFT_MIGRATIONS.md` (drift de julho/2026) ·
`PROMOCAO_BANCO_PRODUCAO.md` · `ROLLBACK_SCHEMA.md` · `GRANTS_REVOGADOS.md` · `READ_REPLICA.md` ·
`PGBOUNCER_CONFIG.md` · `ROTACAO_SEGREDOS.md` · `BREAK_GLASS.md` · `RESPOSTA_INCIDENTES.md`.
Estado real do schema (tabelas, policies, edges): `inventario/estado/banco.json` e `docs/contexto/` na branch
`contexto` — gerados; se divergirem do código, o gerado vence e o divergente se regenera.

## Armadilha: `CREATE TABLE IF NOT EXISTS` que vira no-op silencioso

Migration que redeclara uma tabela já existente **não valida nada** — o DDL é descartado e o corpo segue.
Resultado: o arquivo versionado descreve colunas que a tabela real não tem, e ninguém percebe porque
não há erro na aplicação.

Caso medido (`20260509181501_4a2d0f1d-ae8b-44db-a4cf-1979dd0f353a.sql`): o bloco de `public.audit_log`
declara `usuario_id`, `dados_antigos` e `timestamp`; a tabela real (criada antes em
`20251220132737_c967489d-...`) tem `user_id`, `dados_anteriores` e `created_at`. A mesma migration define
`process_audit_log()`, mas a função viva no banco é outra: grava em `public.auditoria_logs`. A migration
já foi aplicada e **não deve ser editada no corpo** (isso desalinha o ledger) — o histórico está numa nota
no topo do arquivo.

Regra: antes de reescrever DDL de tabela existente, confira o catálogo
(`information_schema.columns`) e prefira `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`. Nome de coluna
errado em `CREATE TABLE IF NOT EXISTS` não falha, só mente.
