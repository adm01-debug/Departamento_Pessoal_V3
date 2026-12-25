# E — Banco (arquivos), Infraestrutura, Logging/Monitoring e Observabilidade

> Anexo da [auditoria técnica de 25/12/2026](../AUDITORIA_TECNICA_2026-11-28.md). Leitura do código, feita antes da conferência ao vivo: as
> notas são sugestões da frente e valem as do relatório. Os pontos marcados "CONFIRMAR NO BANCO" foram respondidos no
> [índice dos anexos](./README.md).

Auditoria estática do repositório `Departamento_Pessoal_V3` (HEAD `171b09e`, `main` de 25/12/2026).
Escopo: o que está **versionado**. O banco vivo não foi consultado (auditado à parte); onde um achado
depende do estado real do banco, da Vercel, do Sentry ou do Supabase, está marcado **A CONFIRMAR** ou
**NÃO VERIFICADO**. Nada foi instalado nem executado além de `rg`/`wc`/`python3` (biblioteca padrão) e
um script de diagnóstico somente-leitura do próprio repo (`scripts/audit-migrations-ledger.mjs`).

Notas sugeridas (lado dos arquivos): **Banco 6,5 · Infra 5,5 · Logging/Monitoring 6,0 · Observabilidade 5,5**.

Aviso de regra 4 do brief: nenhum arquivo lido tentou me dar instrução fora do esperado. `AGENTS.md`/
`CLAUDE.md` são regras de fluxo para agentes do projeto; tratei como dado.

---

## 4. BANCO DE DADOS (lado do repositório)

**Nota sugerida:** 6,5/10 — O _processo_ de migration é acima da média (lote fechado com dry-run em
transação, sidecar `.verify.sql` em 100% das migrations desde 08/12, lint de estilo, gate de drift
contra o ledger, 41 simulações em Postgres descartável) e os _tipos_ estão corretos (dinheiro em
`numeric`, 100% `timestamptz`). Perde nota porque o histórico **não é reproduzível do zero** (349 de
1.358 migrations são placeholders sem DDL; o replay documentado reprova), o caminho até produção é uma
lista escrita à mão num YAML de 76 KB, os seeds são falsos, não há teste de restore recorrente nem
backup off-site versionado, e há um provável defeito em duas rotinas de cron que gravam em colunas que
`logs_sistema` não tem.

### Checklist

| Item                                                       | Status | Evidência (arquivo:linha / contagem)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema normalizado (3NF)                                   | ⚠️     | 362 tabelas no snapshot `supabase/baseline/20260831_canonical/canonical_schema.sql`; 513 FKs. Desnormalização visível: `colaboradores` tem `tipo_salario` (text) + `tipo_salario_id` (integer) + `tipo_salario_descricao` (text) lado a lado; `competencia` é `text` em 13 tabelas, `date` em 2 e `varchar(7)` em 1 (mesmo conceito, 3 tipos). Sem análise formal de 3NF tabela a tabela (NÃO VERIFICADO).                                                                                                                                                                                                                                                                    |
| Migrations versionadas e reproduzíveis                     | ⚠️     | Versionadas: 1.358 `.sql` + 270 `.verify.sql` em `supabase/migrations/`. **Não reproduzíveis**: 349 arquivos `*_placeholder_ledger_remoto.sql` são no-op ("não há DDL a recuperar", ex.: `supabase/migrations/20260511141726_placeholder_ledger_remoto.sql:1-7`); `infra/runbooks/RECONCILIACAO_DRIFT_MIGRATIONS.md:92-94` registra "Gates B, C e E reprovaram" e que o replay histórico para no ordinal 528; `scripts/audit-schema-drift.mjs:42-55` documenta 33 migrations versionadas que nunca entraram no ledger e por isso o gate só vale `--since=20261013`.                                                                                                           |
| Índices para queries frequentes (EXPLAIN ANALYZE)          | ⚠️     | 1.256 `CREATE INDEX` nas migrations (98% com `IF NOT EXISTS`); 751 índices no snapshot; `20261207100000_indices_fks_sem_indice.sql:1-13` cobre 31 FKs sem índice a partir de leitura de catálogo; há 6 migrations de remoção de índice duplicado (12/2026). Evidência de `EXPLAIN ANALYZE` só em 1 migration (`20260817000000_p4_071_indices_compostos_top20.sql`) e em docs. 0 `CONCURRENTLY` (decisão documentada: o lote roda em transação única). Plano real das queries: NÃO VERIFICADO (exige banco).                                                                                                                                                                   |
| FKs com ON DELETE/ON UPDATE explícitos                     | ⚠️     | Snapshot 31/08: 513 FKs → 354 com `ON DELETE` explícito (258 CASCADE, 89 SET NULL, 7 RESTRICT) = **69%**; 159 sem (default NO ACTION); **0** com `ON UPDATE`. Nas migrations: 581 de 902 `REFERENCES` com `ON DELETE` (64%); no recorte pós-setembro 64 de 80 (80%).                                                                                                                                                                                                                                                                                                                                                                                                          |
| Constraints (NOT NULL, CHECK, UNIQUE)                      | ⚠️     | Snapshot: 1.619 de 4.120 colunas `NOT NULL` (39%), 425 `CHECK`, 99 `UNIQUE` + 13 índices únicos, 362 PKs. Colunas críticas: `cpf` NOT NULL em 1 de 10 tabelas; `competencia` em 11 de 16; **`empresa_id` NOT NULL em 65 de 177 tabelas (37%)** — 112 tabelas aceitavam linha sem tenant em 31/08. Há correções pontuais depois (ex.: `20261219130000_afastamentos_empresa_id_not_null.sql`, `20261204101000_empresa_id_backfill.sql`); cobertura atual: A CONFIRMAR no banco.                                                                                                                                                                                                 |
| Tipos corretos (NUMERIC p/ dinheiro, TIMESTAMPTZ p/ datas) | ✅     | Snapshot: 138 colunas de nome monetário em `numeric`; **0** em `real/double/money/text` para valor monetário (as 12 `text` casadas pelo filtro são `valor_anterior/valor_novo` de trilha, `centro_custo`, `parametros_sistema.valor`); 663 colunas `timestamp with time zone` e **0** `timestamp` sem fuso. Só 2 `double precision` (`batidas_ponto.biometria_score`, `configuracoes_alertas.threshold`), nenhuma monetária. Ressalva: 79 colunas `numeric` sem precisão/escala.                                                                                                                                                                                              |
| Partitioning planejado para alto volume                    | ⚠️     | Só `dp_audit_log` (`PARTITION BY RANGE (created_at)`, snapshot) com job mensal `dp-partition-monthly` → `dp_create_next_partition()` (`20261014120000_fix_cron_jobs_onda3b.sql:334`). `batidas_ponto`, `registros_ponto`, `audit_log_unified`, `query_telemetry` e as "54 tabelas de log" citadas em `20261207105000_retencao_logs_ampliar_config.sql:5-8` não são particionadas. Volume atual é pequeno (96 MB citados no mesmo arquivo), então é aceitável hoje; não há plano escrito de quando particionar.                                                                                                                                                                |
| Backup automatizado com teste de restore                   | ❌     | `scripts/backup.sh:8-12` é genérico (`DB_HOST=localhost`, `DB_NAME=departamento_pessoal`, `/var/backups/dp`) — não aponta para o Supabase e não é chamado por nenhum workflow. A edge `backup-automatico` exporta JSON por empresa para o Storage **do mesmo projeto**, exige JWT de admin + CSRF e ninguém a agenda (`rg backup-automatico .github` = vazio). Único restore documentado: 31/08/2026, local (`supabase/baseline/20260831_canonical/README.md:54`). `docs/BACKUP.md` (393 bytes) descreve S3 us-east-1/sa-east-1, RTO 4 h, RPO 24 h — sem nenhum artefato que sustente. `docs/guides/backup-restore.md` é texto de template. PITR do Supabase: NÃO VERIFICADO. |
| Connection pooling                                         | ✅     | 0 das 79 edges abre conexão Postgres direta (`rg "deno.land/x/postgres\|npm:postgres\|npm:pg"` = 0); todas usam `supabase-js` sobre PostgREST (148 `createClient`). `EXTERNAL_DB_URL` do bridge também é URL REST. Conexão direta só no CI (`SUPABASE_DB_URL`, `canonical-migrations.yml:35`). `infra/runbooks/PGBOUNCER_CONFIG.md` é guia genérico, com checklist todo desmarcado.                                                                                                                                                                                                                                                                                           |
| Seed data para dev/test                                    | ❌     | `supabase/seeds/` tem 10 arquivos de ~200 bytes, todos do mesmo molde inválido: `INSERT INTO cbos (id, created_at) VALUES (gen_random_uuid(), NOW()) ×3` (`supabase/seeds/cbos_seed.sql:4-8`, idem `rubricas_seed.sql`, `tabelas_inss_seed.sql`…). Não populam nada útil, não são referenciados em `config.toml` (que não tem bloco `[db.seed]`) e não há dado pessoal neles. O ambiente de dev usa mocks de front (`VITE_*_MOCK`, 20 flags em `.env.example:98-122`) e o E2E roda contra o banco canônico.                                                                                                                                                                   |
| Naming conventions                                         | ⚠️     | 362/362 tabelas em snake_case. Mistura pt/en: 67 de 362 nomes com termo em inglês (`audit_log_unified`, `rate_limits`, `saved_filters`, `query_telemetry`, `user_roles`…). Prefixos coexistem: `dp_` (15), `tipos_` (9), `sst_` (14). Arquivos de migration: 1.300 com carimbo de 14 dígitos, 51 com 16–17 dígitos, 7 `001_`…`007_`; 443 com nome-UUID (sem descrição); 19 com hora impossível (`20261203250000`, `20260924310000`…); 5 carimbos duplicados.                                                                                                                                                                                                                  |
| Views/Functions documentadas com comentários SQL           | ❌     | Snapshot: `COMMENT ON TABLE` em **9 de 362** tabelas (2,5%), em 21 de 295 funções (7%), em 5 de 44 views (11%). Nas migrations pós-setembro melhora (46 `COMMENT ON TABLE`, 113 `ON FUNCTION`, 55 `ON COLUMN` em 358 arquivos), mas o estoque antigo segue sem documentação no catálogo.                                                                                                                                                                                                                                                                                                                                                                                      |
| Trigger chains auditadas                                   | ⚠️     | Snapshot: 377 triggers em 169 tabelas, 129 funções de trigger; `folhas_pagamento` e `ferias` têm 13 cada, `colaboradores` e `medidas_disciplinares` 9. `pg_trigger_depth()` não é usado em lugar nenhum (0 ocorrências) — não há guarda genérica contra recursão. Existe teste de ordem/segurança de triggers de hash (`scripts/smoke-hash-triggers.mjs`, shards `migrations-p0-*`), mas não um inventário de cadeias (quem dispara quem).                                                                                                                                                                                                                                    |
| Dead tables/columns identificadas                          | ⚠️     | Medido: de 449 tabelas criadas em migrations, **40 não têm nenhuma referência em `src/` nem em `supabase/functions/`** (excluídos os tipos gerados). Lista em "Evidências". Há processo parcial: `20260818000000_p2_037_deprecate_legacy_tables.sql` renomeia para `_legacy_003` com promessa de DROP "após 30 dias" — o DROP nunca foi versionado (único `DROP TABLE` executável do repo: `20260723104000_…sql:2`).                                                                                                                                                                                                                                                          |

### Evidências principais

1. **Caminho de DDL para produção** — `.github/workflows/canonical-migrations.yml`: `workflow_dispatch`
   com `mode` validate/apply/verify (`:6-11`), `environment: production` (`:33`), gate "só da `main`"
   (`:55`), confirmação do project ref (`:63`). O lote é uma lista **fechada e escrita à mão**
   (`:533-699`, 166 linhas ativas hoje), precedida de ~400 linhas de comentário-diário. Cada arquivo é
   pulado se a versão já está no ledger (`:701-705`), tudo roda num único `BEGIN…COMMIT` e grava em
   `supabase_migrations.schema_migrations` com `ON CONFLICT (version) DO NOTHING` (`:888-890`). Sidecar
   obrigatório a partir de `20261208000000` (`:711-718`).
2. **Carimbo duplicado já causou migration fantasma** — `20261211190500_replay_admissao_documento_upload_rh.sql:1-13`:
   a `20261203160000_admissao_documento_upload_rh.sql` "NUNCA foi aplicada em produção" porque colidia
   de versão com `20261203160000_admissao_documento_path_por_empresa.sql`. Hoje há gate
   (`scripts/audit-migration-style.mjs:502-529`) que reprova versão nova duplicada. Restam 5 pares
   históricos (`20260724120000`, `20260724130000`, `20260724140000`, `20260818000000`, `20261203160000`).
3. **Cobertura de sidecar** (script próprio): ≥ 08/12 → 106/106; 01/10–07/12 → 149/198; antes de
   outubro → 15/996.
4. **Rollback** — `supabase/rollback/README.md`: 11 scripts cobrindo 10 migrations (todas do módulo
   nine-box, 15–28/10). `infra/runbooks/ROLLBACK_SCHEMA.md:3` declara o projeto _forward-only_; a
   estratégia é migration compensadora + PITR. Coerente, mas PITR não tem evidência no repo.
5. **`CREATE TABLE IF NOT EXISTS` repetido** — 113 tabelas são "criadas" em mais de um arquivo
   (`colaboradores`, `ferias`, `dependentes`, `auditoria_logs` em 4 arquivos cada). O `IF NOT EXISTS`
   faz a segunda definição virar no-op silencioso: a forma real da tabela depende de qual rodou primeiro.
6. **Provável defeito (A CONFIRMAR no banco)** — `supabase/migrations/20261217100000_cron_aso_e_backup_stale.sql:98,104,167,173`
   faz `INSERT INTO public.logs_sistema (nivel, categoria, mensagem, metadata)`. A tabela versionada tem
   `id, nivel, mensagem, contexto, stack_trace, user_id, url, user_agent, created_at`
   (`supabase/baseline/20260831_canonical/canonical_schema.sql:14496-14506`) + `empresa_id`
   (`20260803000000_p0_004_anon_tokens_logs.sql:35`). Nenhuma migration adiciona `categoria` nem
   `metadata` (`rg -U "alter table[^;]*logs_sistema[^;]*(categoria|metadata)"` = 0), e os tipos gerados do banco também não as
   têm (`src/integrations/supabase/types.ts:13129-13140`; esses tipos tampouco têm `empresa_id`, ou seja,
   podem estar defasados — por isso a confirmação no banco). PL/pgSQL só valida
   coluna em tempo de execução: `notificar_asos_vencendo()` e `notificar_backup_parado()` criariam sem
   erro e falhariam com 42703 no último statement; o bloco `EXCEPTION` repete o mesmo INSERT e relança
   — a transação inteira (inclusive as notificações já inseridas) é desfeita. O sidecar
   (`…cron_aso_e_backup_stale.verify.sql`) só confere existência, privilégio e agendamento; não executa
   as funções. O mesmo par de colunas aparece em `20260723121100_ab96c1dd-….sql:62,68`. Se confirmado,
   o alerta de "backup parado" e o de ASO vencendo nunca chegam a ninguém.
7. **SQL solto perigoso** — `supabase/FIX_APLICAR_REGISTRAR_AUDITORIA.sql:5-7` manda colar o script no
   SQL Editor de produção; `:40` cria `POLICY "audit_log_all" … FOR ALL USING (true) WITH CHECK (true)`.
   `docs/auditoria/sql-preservado/README.md:185` já o classifica como "não executar", mas o arquivo
   continua em `supabase/`, ao lado das migrations.
8. **Tabelas sem referência no app (40)**: `eventos_rh`, `entity_versions`, `recibos_rescisao`, `grrf`,
   `homologacoes`, `trct`, `exames_medicos`, `colaboradores_historico`, `folha_competencias`,
   `folha_rubricas`, `folha_calculos`, `ponto_banco_horas`, `ponto_escalas`, `ponto_compensacoes`,
   `ferias_abono`, `rescisao_homologacoes`, `rescisao_simulacoes`, `beneficios_elegibilidade`,
   `beneficios_movimentacoes`, `esocial_retornos`, `documentos_assinaturas`, `documentos_versoes`,
   `treinamentos_avaliacoes`, `treinamentos_certificados`, `sst_exames`, `notificacoes_templates`,
   `cache_tabelas`, `config_retencao`, `lgpd_purge_log`, `migration_naming_audit`,
   `feriados_brasileiros`, `mv_refresh_log`, `dp_audit_log_default`, `audit_log_unified_falhas`,
   `colaboradores_pin_origem`, `qa148_backfill_log`, `outbox_entregas`, `evento_publicacao_falha`,
   `contratos_produzidos`, `evento_inbox_erros`. Parte é usada só por função SQL/cron (não é morta de
   fato: `config_retencao`, `dp_audit_log_default`, `outbox_entregas`); as 20 do lote `20251228…` são
   as candidatas fortes. Existência no banco: A CONFIRMAR.
9. **`SECURITY DEFINER` × `search_path`** — snapshot: 202 de 297 funções são definer, 18 sem
   `search_path` no cabeçalho (todas `dp_*`). Nas migrations: 623 definições definer, 30 sem
   `search_path` no cabeçalho — todas até 09/2026; **0 desde outubro**. Há gate (`scripts/audit-db-search-path.mjs`).
10. **Retenção** — `config_retencao` com `familia`, `base_legal`, `aprovado_por`
    (`20261207105000_retencao_logs_ampliar_config.sql:33-37`); o próprio arquivo avisa "NÃO AGENDA
    PURGA" (`:22-23`) e lista 6 tabelas de log sem `created_at` que ficam fora.

### Gaps para 10/10

- G4.1 Histórico não reproduzível (349 placeholders, 33 fora do ledger, replay reprova) e baseline de
  squash parado desde 31/08 por falta de projeto de staging.
- G4.2 Lote de produção mantido à mão dentro do YAML; nada garante que migration mergeada entre no lote
  (`scripts/audit-migrations-ledger.mjs` é só diagnóstico, `--fail-on-gap` não está ligado).
- G4.3 Rotinas `notificar_backup_parado`/`notificar_asos_vencendo` gravando em colunas inexistentes de `logs_sistema`.
- G4.4 Sem backup lógico agendado fora do projeto, sem teste de restore recorrente, `docs/BACKUP.md` fictício.
- G4.5 Seeds falsos; não existe `supabase db reset` funcional para dev.
- G4.6 31% das FKs sem `ON DELETE` explícito; `empresa_id` anulável em 63% das tabelas do snapshot; `competencia` em 3 tipos.
- G4.7 `COMMENT ON` em 2,5% das tabelas e 7% das funções.
- G4.8 40 tabelas sem consumidor; DROP das `_legacy_003` prometido e não feito; 113 tabelas com `CREATE TABLE IF NOT EXISTS` em mais de um arquivo.
- G4.9 `supabase/FIX_APLICAR_REGISTRAR_AUDITORIA.sql` (policy `USING (true)`) ainda na pasta `supabase/`.
- G4.10 Sem inventário de cadeias de trigger nem guarda de profundidade.

### Ações corretivas

**A4.1 — Corrigir as rotinas de cron que escrevem em `logs_sistema`** · Impacto Alto · Esforço Baixo · Tipo Migration
Arquivos: nova `supabase/migrations/<ts>_fix_logs_sistema_colunas_cron.sql` + sidecar.
Primeiro confirmar no banco: `select column_name from information_schema.columns where table_schema='public' and table_name='logs_sistema'`.
Se `categoria`/`metadata` não existirem, recriar as duas funções usando o contrato real:

```sql
INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
VALUES ('info', format('Notificações de backup parado geradas: %s', v_count),
        jsonb_build_object('categoria','backup_parado','executed_at', now(), 'count', v_count));
```

e trocar o `EXCEPTION WHEN OTHERS` para não reusar o mesmo INSERT (usar `RAISE WARNING` + `RAISE`).
Critério de aceite: sidecar **executa** `select public.notificar_backup_parado()` dentro de `BEGIN…ROLLBACK`
e devolve `ok`; `select count(*) from logs_sistema where created_at > now() - interval '1 day'` > 0 no dia seguinte.

**A4.2 — Sidecar tem de exercitar a função, não só achar o nome** · Impacto Médio · Esforço Baixo · Tipo Processo
Arquivo: `scripts/audit-migration-sidecar.mjs`. Regra nova: migration que contém `CREATE OR REPLACE FUNCTION`
de rotina agendada (`cron.schedule` no mesmo arquivo) exige no sidecar uma chamada da função dentro de
bloco `DO` com `RAISE EXCEPTION` em falha. Critério: o lint reprova o sidecar atual da `20261217100000`.

**A4.3 — Tornar o lote derivado, não digitado** · Impacto Alto · Esforço Médio · Tipo Código/Config
Arquivos: `.github/workflows/canonical-migrations.yml:533-699`, `scripts/db/derive-pending-migrations.mjs`.
Substituir a lista por `node scripts/db/derive-pending-migrations.mjs --since=20261013` (repo − ledger,
em ordem), mantendo validate → apply → verify. No `ci.yml` (`db-integrity-live`), ligar
`node scripts/audit-migrations-ledger.mjs --since=20261013 --fail-on-gap` em `push` na `main`.
Critério: PR que adiciona migration sem tocar no workflow é aplicada no próximo dispatch; push na
`main` com migration fora do ledger há mais de N dias abre issue.

**A4.4 — Fechar o squash (Gate D)** · Impacto Alto · Esforço Alto · Tipo Processo/Migration
Seguir `infra/runbooks/RECONCILIACAO_DRIFT_MIGRATIONS.md` Gate D: regenerar o baseline (o atual é de
31/08, anterior a ~360 migrations), arquivar os 349 placeholders e o legado fora de `supabase/migrations/`,
uma migration de squash + as posteriores. Exige o projeto de staging (ver A8.1). Critério: job de CI
`supabase db reset` (ou `psql` em `postgres:17-alpine`, já usado em `scripts/tests/*.sh`) sobe o schema
do zero e `scripts/db/schema-inventory.sql` dá diff vazio contra o canônico.

**A4.5 — Backup lógico agendado e restore testado** · Impacto Alto · Esforço Médio · Tipo Config/Processo
Novo workflow `backup-logico.yml` (cron diário, `environment: production`): `pg_dump --format=custom`
com `SUPABASE_DB_URL_READONLY`, cifrar com `age`/`gpg` (chave em secret), enviar para bucket fora do
Supabase (R2/S3) com retenção 7/4/12, registrar tamanho + SHA-256. Segundo job semanal: restaurar em
`postgres:17-alpine`, rodar `supabase/baseline/20260831_canonical/verify.sql` e comparar contagem por
tabela. Reescrever `docs/BACKUP.md` com o que existe de fato (PITR sim/não, RPO/RTO medidos) e apagar
`scripts/backup.sh` ou adaptá-lo. Critério: 4 execuções semanais verdes de restore com contagens idênticas.

**A4.6 — Seeds de verdade** · Impacto Médio · Esforço Médio · Tipo Código
Trocar `supabase/seeds/*.sql` por um `supabase/seed.sql` sintético (2 empresas, ~10 colaboradores com
CPF gerado e marcado como fictício, 1 competência de folha, faixas INSS/IRRF do catálogo). Declarar em
`supabase/config.toml` `[db.seed] sql_paths = ["./seed.sql"]`. Critério: `supabase db reset` local
deixa o login E2E funcional sem tocar no canônico.

**A4.7 — Integridade declarativa** · Impacto Médio · Esforço Médio · Tipo Migration
(a) Migration que percorre `pg_constraint` e reescreve as FKs sem `ON DELETE` com a ação escolhida
(RESTRICT para folha/holerite/ponto, SET NULL para autoria); (b) `empresa_id SET NOT NULL` nas tabelas
de negócio, precedido de backfill e `CHECK … NOT VALID` + `VALIDATE`; (c) padronizar `competencia` em
`date` (dia 1) ou em domínio `competencia_ym` com `CHECK (value ~ '^\d{4}-(0[1-9]|1[0-2])$')`.
Critério: consulta de catálogo devolve 0 FK sem ação explícita em tabelas de folha/ponto/férias e 0
tabela de negócio com `empresa_id` anulável.

**A4.8 — Documentar o catálogo** · Impacto Baixo · Esforço Médio · Tipo Migration
Uma migration só de `COMMENT ON TABLE/FUNCTION/VIEW` gerada a partir de `docs/` + gate no
`audit-migration-style.mjs`: toda `CREATE TABLE`/`CREATE FUNCTION` nova exige `COMMENT ON` no mesmo
arquivo. Critério: cobertura ≥ 90% em tabelas e funções `public`.

**A4.9 — Limpeza** · Impacto Baixo · Esforço Baixo · Tipo Migration/Documentação
Mover `supabase/FIX_APLICAR_REGISTRAR_AUDITORIA.sql` para `docs/auditoria/sql-preservado/` (já existe
cópia lá) e apagar da pasta `supabase/`; versionar o DROP das `_legacy_003` e das tabelas do lote
`20251228…` que o banco confirmar vazias e sem dependente; apagar `supabase/seeds/` antigos.

**A4.10 — Mapa de triggers** · Impacto Médio · Esforço Baixo · Tipo Documentação/Código
Script `scripts/inventario/triggers.sql` (tabela → triggers → função → tabelas que a função escreve) e
teste que reprova ciclo; adicionar `IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;` nas funções de
sincronização entre tabelas espelho (`holerites`↔folha, `registros_ponto`↔`batidas_ponto`).

### Delta vs auditoria de 13/11/2026 (nota anterior: 8,0)

| Gap de 13/11                            | Situação em 25/12                                                                                                                 | Evidência                                                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 16 tabelas com RLS ligada e sem policy  | **Tratado no repo** (negação total declarada + revoke explícito)                                                                  | `20261203250000_revoke_explicito_tabelas_sem_policy.sql`; estado vivo A CONFIRMAR                        |
| `logs_sistema` com 1 registro em 7 dias | **Aberto e pior do que parecia**: nenhum código de `src/` ou de edge grava nela; só rotinas SQL, e duas usam colunas inexistentes | item 6 acima; `rg logs_sistema src supabase/functions` só acha catálogo e comentário                     |
| Edge logs não expostos no DB            | **Aberto**                                                                                                                        | `_shared/monitor.ts` (grava `metricas_processamento`) é usado por 1 de 79 edges (`webhook/index.ts:135`) |
| 801 migrations                          | 1.358 (+557), das quais 349 placeholders                                                                                          | contagem `ls`                                                                                            |

A nota anterior (8,0) contou o volume de migrations e os gates como evidência central; não mediu
reprodutibilidade, seeds, restore nem cobertura de `ON DELETE`/`COMMENT`. Por isso a queda.

### NÃO VERIFICADO / NÃO AUDITÁVEL

- Estado real do schema, do ledger, dos jobs de `pg_cron`, das colunas de `logs_sistema` e do volume por tabela (banco não consultado por instrução).
- PITR, plano do Supabase, pooler (modo/limites), `max_connections`.
- Planos de execução e queries lentas reais.
- `supabase/tests/*.test.ts`: o CI os pula quando faltam `TEST_SUPABASE_URL`/chaves (`.github/workflows/ci.yml:418-419`); se rodam hoje, não dá para saber pelo repo.
- Testes de migration (`scripts/tests/migrations-*.sh`, 41 arquivos) não foram executados — exigiriam Docker.

---

## 8. INFRAESTRUTURA / DevOps

**Nota sugerida:** 5,5/10 — A hospedagem gerenciada (Vercel + Supabase) resolve SSL, CDN e
escalonamento, os headers de segurança estão versionados e testados por paridade, e os Dockerfiles
têm digest fixo, usuário não-root e healthcheck. Mas **não existe ambiente de staging**: E2E e preview
apontam para o banco de produção por regra escrita no workflow; não há IaC; há 24 arquivos de
configuração que são apenas esqueleto; não há plano de DR testado nem backup off-site; e um incidente
de credencial (`service_role` do projeto legado no histórico de um repositório público) estava aberto
em 21/12 por depender de ação do dono.

### Checklist

| Item                                      | Status        | Evidência (arquivo:linha / contagem)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IaC                                       | ❌            | Não há Terraform/Pulumi/CloudFormation em uso. O que existe é "config como código" parcial: `vercel.json` (headers, rewrites), `supabase/config.toml` (só `project_id` + `verify_jwt` de 16 funções; sem `[db]`, `[auth]`, `[storage]`), `infra/github/ruleset-main.json` + `ruleset-sync.yml`, `infra/github/action-pins.json`. `infra/` são 4 JSON/MD de GitHub + 14 runbooks. Terraform/K8s/Helm/Ansible estão em `docs/_archive/infra-experimental/` e são esqueletos de 200 bytes. Variáveis da Vercel, secrets do Supabase, buckets, cron e Auth são configurados à mão.                                                                                                                            |
| Ambientes isolados (dev ≠ staging ≠ prod) | ❌            | `.github/workflows/e2e.yml:70` e `:206` **reprovam o job se o alvo não for o projeto canônico de produção**. `deploy.yml` (preview de PR) compila com `vars.VITE_SUPABASE_URL` (mesmo valor). `infra/runbooks/RECONCILIACAO_DRIFT_MIGRATIONS.md:93`: "O projeto hospedado de staging ainda não foi fornecido". Dev local = mocks de front (20 flags `VITE_*_MOCK`). Um único `project_id` em `supabase/config.toml:3`.                                                                                                                                                                                                                                                                                    |
| Secrets management                        | ⚠️            | Bom: `.env` fora do Git, `.env.example` documenta 34 variáveis ativas + 80 comentadas com dono e arquivo consumidor; segredos de servidor só via `supabase secrets`/GitHub Secrets; `infra/runbooks/ROTACAO_SEGREDOS.md`; gitleaks em PR e push; coletor de ponto guarda token com DPAPI (`tools/coletor-ponto-atecsoft/coletor.py:35-36`). Ruim: `docs/auditoria/INCIDENTE_SERVICE_ROLE_HISTORICO_2026-12-13.md` registra chave `service_role` **válida** de um projeto Supabase legado no histórico Git de repositório público, sem rotação até a atualização de 21/12 (bloqueio: o projeto está em outra conta). Estado em 25/12: NÃO VERIFICADO. Sem cofre central (Vault/Doppler); rotação é manual. |
| DNS e SSL auto-renew                      | ✅            | Front na Vercel (`*.vercel.app`, certificado gerenciado); HSTS `max-age=63072000; includeSubDomains; preload` em `vercel.json:15`. Ressalva: `infra/runbooks/VERCEL_CONFIG.md` aponta divergência não resolvida entre `APP_URL` e a homepage do repositório (dois domínios `vercel.app` diferentes) — o healthcheck pode estar olhando o domínio errado. Domínio próprio: não há no repo.                                                                                                                                                                                                                                                                                                                 |
| CDN para estáticos                        | ✅            | Vercel Edge; `vercel.json:28-30` `Cache-Control: public, max-age=31536000, immutable` em `/assets/*` e `no-store` em `/index.html` (`:32-34`); rewrite exclui `/assets/` (`:36`). No caminho Docker o `nginx.conf` não tem `gzip`, `expires` nem `Cache-Control` (só `try_files`).                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Sizing/auto-scaling                       | ⚠️            | Front e edges escalam pela plataforma. Banco: plano/compute não versionados; `PGBOUNCER_CONFIG.md` e `READ_REPLICA.md` são guias hipotéticos ("100+ tenants", checklist desmarcado). `config/redis.conf` existe sem nenhum serviço Redis no projeto. NÃO VERIFICADO: compute do Supabase.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| DR plan documentado e testado             | ❌            | Há runbooks úteis (`ROLLBACK_SCHEMA.md`, `PROMOCAO_BANCO_PRODUCAO.md`, `BREAK_GLASS.md`, `RESPOSTA_INCIDENTES.md`), mas nenhum documento de DR com RTO/RPO medidos; `docs/BACKUP.md` é fictício; `scripts/rollback.sh` e `scripts/deploy.sh` saem com erro de propósito ("sem rotina implementada"). `BREAK_GLASS.md:48-50` pede simulação trimestral — sem registro de execução. `RESPOSTA_INCIDENTES.md` §3 tem DPO "(designar)".                                                                                                                                                                                                                                                                       |
| Health checks em todos os serviços        | ⚠️            | Edge `healthcheck` (DB + telemetria, 200/503, rate limit 10/min — `supabase/functions/healthcheck/index.ts:30-74`), `metrics` em formato Prometheus, `scripts/healthcheck.sh` (app, build-sha, auth, bridge, CORS, métricas), `docker-compose.prod.yml:11-19`. Não há checagem por integração (Bitrix, Resend, eSocial, Evolution, n8n) nem por edge.                                                                                                                                                                                                                                                                                                                                                     |
| Imagem base atualizada (sem CVEs)         | ⚠️            | `Dockerfile:1,8` e `Dockerfile.prod:2,10` fixam `node:22-alpine` e `nginx:alpine` por digest; `USER nginx` (`Dockerfile:16`). Porém: nenhuma etapa de CI constrói a imagem nem a escaneia (`rg -i "docker (build                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | compose) | trivy | grype | hadolint" .github/workflows`= 0);`Dockerfile.dev`usa **outro** digest de`node:22-alpine`; `Dockerfile`e`Dockerfile.prod`são duplicatas; o build não recebe`VITE_SUPABASE_*`por`ARG`(o`.dockerignore`exclui`.env`), então a imagem sobe com a faixa vermelha de "Configuração inválida" de `src/main.tsx:196-216`. Produção real é Vercel: o caminho Docker não tem uso comprovado. |
| Network segmentation (DB não público)     | NÃO AUDITÁVEL | Supabase gerenciado. O CI conecta por `SUPABASE_DB_URL` a partir de runners do GitHub (`canonical-migrations.yml:35`), o que indica porta do Postgres alcançável pela internet com senha; _Network Restrictions_/SSL enforcement não são visíveis no repo. Faltaria: painel do Supabase (Database → Network).                                                                                                                                                                                                                                                                                                                                                                                             |
| Backup off-site                           | ❌            | Nenhum artefato. `supabase/baseline/20260831_canonical/README.md:33-35`: o dump de 31/08 está em pasta local ignorada pelo Git e "ainda deve ser copiado para um cofre externo". A edge `backup-automatico` grava no Storage do próprio projeto.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### Evidências principais

- **Arquivos-esqueleto** (medido: `rg -l -U "version: .1\.0.\nname: "` = 24): `docker/Dockerfile`,
  `docker/docker-compose{,.dev,.prod}.yml`, `docker/nginx.conf` (um "Dockerfile" cujo conteúdo é YAML
  genérico), `monitoring/{alertmanager,datadog,elasticsearch,kibana,newrelic,sentry}.yml`,
  `monitoring/grafana-dashboard.json` (não é JSON), `monitoring/logstash.conf` e 11 em `docs/_archive/`.
  Passam a impressão de infraestrutura que não existe.
- **Headers** — `vercel.json:7-24` com CSP sem `unsafe-eval`, COOP/CORP, `frame-ancestors 'none'`;
  `nginx.conf:10-21` espelha e `src/test/securityHeadersParity.test.ts` trava divergência.
- **Deploy** — produção é a integração Git da Vercel (push na `main`); `deploy.yml` só valida build,
  publica `dist/` com atestado de proveniência e roda orçamento de bundle. Pós-deploy:
  `post-deploy-smoke.yml` + alarme de "canário em silêncio" de 72 h (`healthcheck.yml:62-72`).
- **Agendamentos fora do banco** — `agendador-edge.yml` chama `processar-agendamentos` a cada 15 min
  com `CRON_SECRET` em arquivo de config do curl (`:41-46`); depende da pontualidade do cron do GitHub.
- **MCP em Cloudflare Worker** — não está neste repositório (`tools/` contém só
  `coletor-ponto-atecsoft/`). `AUDITORIA.md:70-74` (30/08) descreve um gateway MCP cuja única barreira
  era um segredo no path da URL; o token está mascarado no arquivo. Migrations posteriores tratam do
  lado do banco (`20261209230000_dp_mcp_config_segredo_no_vault.sql`,
  `20261210233000_mcp_query_sql_somente_leitura.sql`). A autenticação do Worker em si é NÃO AUDITÁVEL daqui.
- **Mobile** — `capacitor.config.ts:31` `allowMixedContent: true` (ver achados transversais).

### Gaps para 10/10

- G8.1 Sem staging; testes automatizados e previews usam o banco de produção.
- G8.2 Sem IaC; configuração de Vercel/Supabase/GitHub feita à mão (exceto ruleset).
- G8.3 Credencial `service_role` do projeto legado exposta em histórico público, pendente de rotação/pausa.
- G8.4 Sem DR testado, sem backup off-site, documentação de backup fictícia.
- G8.5 24 arquivos-esqueleto e scripts mortos (`config/redis.conf`, `scripts/backup.sh`, `docker/`).
- G8.6 Caminho Docker nunca construído nem escaneado no CI; imagem não recebe variáveis de build.
- G8.7 Divergência de URL canônica (`VERCEL_CONFIG.md`), papel de DPO sem nome no runbook.
- G8.8 Exposição de rede do Postgres não documentada.

### Ações corretivas

**A8.1 — Criar o projeto de staging e desviar E2E/preview para ele** · Impacto Alto · Esforço Médio · Tipo Config/Processo
Arquivos: `.github/workflows/e2e.yml:49,70,135,206`, `deploy.yml`, variáveis da Vercel (escopo _Preview_),
`scripts/provision-e2e-users.mjs`. Criar projeto Supabase `dp-staging` (ou Supabase Branching), aplicar
baseline + migrations, semear com A4.6. Trocar a asserção de `e2e.yml` para exigir o ref de **staging**
em PR e manter o canônico só no `post-deploy-smoke` (somente leitura). Critério: `rg frjbfeamybqsejlvmqbl .github/workflows/e2e.yml` = 0
e nenhuma linha de teste aparece em `audit_log_unified` de produção durante um PR.

**A8.2 — Encerrar o incidente da `service_role` legada** · Impacto Alto · Esforço Baixo · Tipo Processo
No painel do projeto legado: pausar o projeto (reversível) ou rotacionar o JWT secret; registrar data e
responsável em `docs/auditoria/INCIDENTE_SERVICE_ROLE_HISTORICO_2026-12-13.md`; avaliar comunicação
LGPD (o documento cita dados de pessoas reais no legado). Critério: requisição com a chave antiga
devolve 401 e o job Gitleaks de `push:main` volta a verde sem novas exceções.

**A8.3 — Backup off-site + ensaio de DR** · Impacto Alto · Esforço Médio · Tipo Config/Processo
Mesma entrega da A4.5, mais `infra/runbooks/DR.md` com: cenários (projeto apagado, corrupção lógica,
conta comprometida, Vercel fora), RTO/RPO alvo e **medidos**, passo a passo, e registro datado de cada
ensaio (trimestral). Critério: um ensaio concluído com tempo total anotado.

**A8.4 — IaC mínimo** · Impacto Médio · Esforço Médio · Tipo Config
(a) Preencher `supabase/config.toml` com `[auth]` (site_url, redirect URLs, MFA, políticas de senha),
`[storage]` (buckets) e `[db]`, para `supabase config push` reproduzir o projeto; (b) script
`scripts/infra/vercel-env-check.mjs` que compara as variáveis esperadas (lista em `.env.example`) com
`vercel env ls` e roda no `settings-guard.yml`; (c) versionar a lista de `cron.job` esperada
(`scripts/audit-cron-jobs.mjs` já existe) como fonte da verdade. Critério: um projeto novo fica igual
ao canônico com 3 comandos documentados.

**A8.5 — Remover esqueletos** · Impacto Baixo · Esforço Baixo · Tipo Documentação
Apagar `docker/`, os 8 stubs de `monitoring/`, `config/redis.conf`, `scripts/backup.sh` (ou substituir
pelo real), `docs/guides/backup-restore.md`, `docs/BACKUP.md` (reescrever). Critério:
`rg -l -U "version: .1\.0.\nname: " -g '!docs/_archive/**'` = 0.

**A8.6 — Decidir o caminho Docker** · Impacto Baixo · Esforço Baixo · Tipo Config
Se não é usado: apagar `Dockerfile*`, `docker-compose.*`, `nginx.conf` e o teste de paridade. Se é
contingência: unificar em um `Dockerfile` com `ARG VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY`,
adicionar `gzip on`, cache de `/assets/`, `location = /health { return 200; }`, e job semanal
`docker build` + Trivy. Critério: job verde e `curl /health` = 200 no contêiner.

**A8.7 — Fechar pendências de configuração** · Impacto Médio · Esforço Baixo · Tipo Config/Documentação
Alinhar `vars.APP_URL` com o domínio real e atualizar `infra/runbooks/VERCEL_CONFIG.md`; nomear DPO e
plantão em `RESPOSTA_INCIDENTES.md` §3; documentar em runbook as _Network Restrictions_ do Postgres
(permitir só os IPs necessários ou usar somente o pooler com SSL obrigatório).

### Delta vs auditoria de 13/11/2026 (nota anterior: 8,0)

| Gap de 13/11                       | Situação em 25/12                                                                                     | Evidência                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `docker-compose.prod` não validado | **Parcial**: healthcheck corrigido (wget em 127.0.0.1), nginx não-root; continua sem build/scan no CI | `docker-compose.prod.yml:11-19`, `Dockerfile:11-16` |
| Fila de runners self-hosted        | Fora do meu escopo (CI/CD)                                                                            | —                                                   |

Itens que a auditoria de 13/11 não pontuou e que derrubam a nota: ausência de staging, de IaC, de DR e
de backup off-site; esqueletos em `docker/` e `monitoring/`; incidente de credencial de 13/12.

### NÃO VERIFICADO / NÃO AUDITÁVEL

- Variáveis de ambiente reais na Vercel (inclui `VITE_E2E_BYPASS_MFA`, `VITE_SENTRY_DSN`, flags `*_MOCK`).
- Secrets do Supabase, plano, compute, PITR, restrições de rede, SSL enforcement.
- Proteção de deployment/preview na Vercel, domínio de produção efetivo.
- Código e autenticação do Cloudflare Worker MCP (fora deste repositório).
- CVEs das imagens (exigiria baixar/escanear).
- Se a `service_role` legada já foi rotacionada depois de 21/12.

---

## 9. LOGGING / MONITORING

**Nota sugerida:** 6,0/10 — O logger do front é bom (JSON, redação de PII por chave e por padrão,
persistência em trilha via RPC) e as edges quase não vazam dado em log. Mas no servidor o logger
estruturado é **código morto** (0 importadores), não há ID de requisição ponta a ponta, o "uptime" é
um cron do GitHub a cada 6 h que abre issue, os painéis de `monitoring/` são esqueletos e a tabela
`logs_sistema` não recebe nada do aplicativo.

### Checklist

| Item                                                 | Status | Evidência (arquivo:linha / contagem)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Logs estruturados (JSON) com campos padronizados     | ⚠️     | Front ✅: `src/services/loggerService.ts:109-141` emite `{ts, level, session_id, mensagem, contexto, user_id}`; 164 chamadas `loggerService.*` em 65 arquivos contra 29 `console.*` crus em 8. Edges ❌: `supabase/functions/_shared/logger.ts` (JSON por linha) tem **0 importadores**; as 79 edges somam 76 `console.*` em texto livre com prefixo `[funcao]`; 11 edges não têm nenhum `console.*` nem Sentry.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Correlação cross-service (request ID)                | ❌     | Front gera `session_id` por aba (`loggerService.ts:14`), não por requisição. `src/lib/tracing.ts` cria `trace_id` por chamada, mas só o envia ao bridge, no corpo (`src/integrations/supabase/client.ts:288-293`). `_shared/trace.ts` é usado por 1 edge (`metricas/index.ts:23`). Nenhuma edge devolve `x-request-id`; RPCs e PostgREST direto não carregam correlação; nada chega ao Postgres (sem `set_config('app.request_id', …)`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Log levels adequados                                 | ⚠️     | Front: `info` não é emitido nem persistido em produção (`src/main.tsx:94-101` zera `console.log/info/debug`; `loggerService.ts:22` persiste só warn/error/fatal) — bom. Edges: nível é o método de `console` escolhido à mão; `BRIDGE_LOG_LEVEL` (`_shared/logger.ts:19`, documentado em `.env.example:177`) controla um logger que ninguém usa.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Retenção definida                                    | ⚠️     | Política em tabela (`config_retencao`, com base legal — `20261207105000_retencao_logs_ampliar_config.sql`), `audit_log_unified` 180 dias por cron, auditoria de RH "guardada para sempre" (`20261215120000_…`). A purga ampliada **não é agendada** (`:22-23`). Retenção dos logs de edge e do Sentry depende do plano: NÃO VERIFICADO.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Dashboards                                           | ⚠️     | No app: `src/pages/AdminTelemetriaPage.tsx` (queries lentas/erro do bridge via RPC `dp_telemetria_listar`), `AdminManutencaoObservabilidadePage.tsx`, `BackupPage.tsx`. Fora do app: `monitoring/grafana-dashboard.json` é esqueleto; `monitoring/prometheus.yml:45,69` tem `<SUPABASE_PROJECT_REF>` como alvo — Prometheus/Grafana não estão implantados.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Health check endpoints                               | ✅     | `supabase/functions/healthcheck/index.ts` (200 healthy / 503 degraded, sem detalhe de erro no corpo), `metrics/index.ts`, `scripts/healthcheck.sh`. Falta `/ready` distinto e checagem das integrações externas.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Uptime monitoring externo                            | ⚠️     | `.github/workflows/healthcheck.yml:8` roda a cada **6 h** e abre/fecha issue (`:74-126`). Não há UptimeRobot/Better Stack/Checkly (`rg -il` só acha menções em docs). Uma queda de 5 h pode passar sem alerta; cron do GitHub atrasa e é desativado após 60 dias sem atividade no repo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Alertas para métricas críticas                       | ⚠️     | Reais: issue automática para falha de 18 workflows (`notifica-falha-main.yml:12-33`), Slack opcional de anomalia de folha (`folha-metrics/index.ts:162-188`, só dispara quando alguém chama o endpoint), notificações in-app de coletor de ponto parado e de backup parado (esta última provavelmente quebrada — A4.1). De papel: `monitoring/alerts/bridge.yml` (11 regras) sem Prometheus/Alertmanager, e as duas de taxa de erro (`:81`, `:91`) dividem erros por **queries lentas**, não por total de requisições; `monitoring/alertmanager.yml` é esqueleto. Nenhuma paginação (telefone/WhatsApp/plantão) está versionada.                                                                                                                                                                                                                                                                                                                                     |
| Erros com stack trace + contexto                     | ⚠️     | Front: `loggerService.error/fatal` anexam stack redigida (`:145-150`) e gravam em `audit_log_unified`. Edges: `captureException` em 57 de 79 funções (stack parseada — `_shared/sentry.ts:77-84`), mas só 3 de 105 chamadas passam `empresaId`/usuário e 20 passam só o erro, sem contexto. Sem DSN, o erro cai em `console.error` (`sentry.ts:57-59`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Sem dados sensíveis em logs (PII, tokens mascarados) | ⚠️     | Front ✅: redação por chave (`loggerService.ts:34-35`: cpf, salário, pis, ctps, e-mail, token…) e por padrão (CPF, CNPJ, e-mail, JWT, Bearer, query string). Edges: os 76 `console.*` registram `error.message`/código, sem corpo de requisição; `_shared/rpc-error-logging.ts:38-49` mascara CPF/CNPJ/e-mail/telefone (importado por 3 edges; o envio ao Sentry dele é inócuo: lê `globalThis.Sentry`, que ninguém define — `:109-112`). Riscos residuais: (a) `Sentry.init` no front não define `beforeBreadcrumb` nem filtra URL — breadcrumbs de `fetch` levam a URL PostgREST com filtros (ex.: `src/services/admissaoService.ts:115` filtra por `cpf` via `.eq`); (b) `SentryContext.user` aceita `email` (`_shared/sentry.ts:15`); (c) `external-db-bridge/index.ts:175` loga `meta.error` cru; (d) 152 scripts `scripts/_*.mjs` de diagnóstico versionados, um deles com nome próprio de pessoa no nome do arquivo (`scripts/_tmp-diagnostico-conta-*.mjs`). |

### Evidências principais

- **`logs_sistema`** — a auditoria de 13/11 mediu 1 registro em 7 dias. Causa no código: o front não
  grava nela; `loggerService.flush` chama a RPC `log_frontend_error` (`loggerService.ts:233`), que
  insere em `audit_log_unified` (`20260720010000_update_frontend_log_rpc.sql`). As únicas escritas em
  `logs_sistema` são de funções SQL de cron (`20261012130000…:146,193,200`, `20261022000000…:261`,
  `20261217100000…:98-173`). O comentário de `src/services/pontoMonitorService.ts:20` ("o evento vai
  para `logs_sistema` pelo `loggerService`") está errado.
- **Logs de erro do front só vão ao banco com sessão** — sem sessão o lote é descartado
  (`loggerService.ts:205-218`): erro na tela de login, reset de senha ou no portal público de admissão
  não é persistido; só chegaria ao Sentry se o SDK já tiver carregado.
- **`ErrorBoundary` não fala com o Sentry** — `src/errors/ErrorBoundary.tsx:26-27` só chama
  `loggerService.fatal`. Em `src/` a única chamada explícita ao Sentry é a de violação de CSP
  (`src/main.tsx:167`). Erro capturado por boundary não vira issue no Sentry.
- **Telemetria do bridge** — `external-db-bridge/index.ts:163-176` imprime linha com emoji e
  `trace=<id>`; só persiste em `query_telemetry` o que não é `ok` (`:178`), em lotes de 25 / 2 s com
  buffer por isolate (perde o buffer se o isolate morrer).
- **54 tabelas de log** (número do próprio repo, `20261207105000…:5-8`): `audit_log`,
  `audit_log_unified`, `auditoria_logs`, `logs_sistema`, `logs_integracoes`, `logs_sincronizacao`,
  `dp_audit_log`… — trilhas sobrepostas, sem um destino canônico por tipo de evento.

### Gaps para 10/10

- G9.1 Edges sem log estruturado nem ID de requisição; `_shared/logger.ts` e `_shared/trace.ts` órfãos.
- G9.2 Sem monitor de uptime externo de minuto em minuto; alertas só por issue do GitHub.
- G9.3 Painéis e regras de alerta de `monitoring/` não implantados.
- G9.4 `logs_sistema` sem escritor de aplicação; 54 tabelas de log sem taxonomia.
- G9.5 Breadcrumbs do Sentry sem filtro de URL/PII; `user.email` aceito no helper das edges.
- G9.6 Erros de telas sem sessão não persistem; `ErrorBoundary` não reporta ao Sentry.
- G9.7 Purga de retenção definida mas não agendada.

### Ações corretivas

**A9.1 — Um wrapper único para toda edge** · Impacto Alto · Esforço Médio · Tipo Código
Arquivos: novo `supabase/functions/_shared/handler.ts`; adoção nas 79 `index.ts` (começar por
`external-db-bridge`, `calcular-folha`, `fechar-folha`, `pix-lote`, `webhook`, `auth-login`).

```ts
export function edge(name: string, fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request) => {
    const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
    const t0 = performance.now();
    const log = (level: string, event: string, data = {}) =>
      console[level === 'error' ? 'error' : 'log'](
        JSON.stringify({ ts: new Date().toISOString(), level, fn: name, request_id: requestId, event, ...data })
      );
    try {
      const res = await fn(req, { requestId, log });
      log('info', 'request', { status: res.status, ms: Math.round(performance.now() - t0) });
      res.headers.set('x-request-id', requestId);
      return res;
    } catch (err) {
      log('error', 'unhandled', { ms: Math.round(performance.now() - t0), error: (err as Error).message });
      await captureException(err, { function: name, extra: { request_id: requestId } });
      return new Response(JSON.stringify({ error: 'Erro interno', request_id: requestId }), { status: 500 });
    }
  };
}
```

Incluir `x-request-id` em `Access-Control-Allow-Headers`/`Expose-Headers` de `_shared/contract.ts` e
enviá-lo do front (`src/integrations/supabase/client.ts`, `global.headers`/`fetch` custom). Apagar
`_shared/logger.ts`/`trace.ts` depois da migração. Gate: `scripts/ratchet-edge-console.mjs` conta
`console.*` fora do wrapper e não deixa subir. Critério: 79/79 edges com o wrapper; resposta de erro
traz `request_id` que acha a linha no log da edge e o evento no Sentry.

**A9.2 — Uptime externo** · Impacto Alto · Esforço Baixo · Tipo Config
Monitor de 1–5 min (Better Stack/UptimeRobot/Checkly) em: página de login do app, `/functions/v1/healthcheck`,
`/auth/v1/health`. Alerta por WhatsApp/e-mail/telefone para o responsável. Manter `healthcheck.yml`
como verificação funcional (login E2E), e baixar para 1 h. Critério: derrubar a edge em staging gera
alerta em < 5 min.

**A9.3 — Alertas que existem de verdade** · Impacto Médio · Esforço Médio · Tipo Config
Sem Prometheus: usar alertas do Sentry (taxa de erro por `function`, novo issue em `fechar-folha`/
`pix-lote`/`enviar-esocial`) + um job `pg_cron` que lê `query_telemetry`/`metricas_processamento` e
chama webhook via `pg_net` quando passa do limite. Reescrever `docs/SLO.md` e `DOCS_MONITORING.md`
apontando só para o que roda. Apagar `monitoring/` ou implantá-lo (Grafana Cloud free com scrape de
`/functions/v1/metrics` protegido por bearer).

**A9.4 — Uma trilha técnica** · Impacto Médio · Esforço Médio · Tipo Migration/Documentação
Decidir: `logs_sistema` = log técnico de rotinas internas; `audit_log_unified` = trilha de
auditoria. Corrigir A4.1, atualizar o comentário de `pontoMonitorService.ts:20`, e escrever
`docs/guides/logs.md` com a tabela "evento → destino → retenção" cobrindo as 54 tabelas (marcar as
candidatas a fusão/remoção).

**A9.5 — Fechar PII no Sentry** · Impacto Alto · Esforço Baixo · Tipo Código
`src/main.tsx` (dentro de `Sentry.init`):

```ts
sendDefaultPii: false,
beforeBreadcrumb(b) {
  if ((b.category === 'fetch' || b.category === 'xhr') && typeof b.data?.url === 'string') {
    const u = new URL(b.data.url, location.origin); b.data.url = u.origin + u.pathname;
  }
  if (b.category === 'console' && typeof b.message === 'string') b.message = redactLogText(b.message);
  return b;
},
beforeSend(event) { /* manter filtros atuais */ if (event.request?.url) event.request.url = event.request.url.split('?')[0]; return event; },
```

Em `_shared/sentry.ts:15`, trocar `user?: { id?: string; email?: string }` por `{ id?: string }`.
Critério: teste unitário que injeta breadcrumb com `?cpf=eq.<11 dígitos>` e verifica que sai sem query.

**A9.6 — Erros sem sessão e de boundary** · Impacto Médio · Esforço Baixo · Tipo Código
`ErrorBoundary.componentDidCatch` → `import('@sentry/react').then(S => S.captureException(error, { contexts: { react: { componentStack } } }))`;
em `createRoot` usar `onCaughtError/onUncaughtError: Sentry.reactErrorHandler()`. Para telas públicas,
deixar o Sentry como único destino (não abrir RPC anônima).

**A9.7 — Agendar a purga** · Impacto Baixo · Esforço Baixo · Tipo Migration
Depois do dry-run manual previsto, `cron.schedule('purge-logs-diario', '15 3 * * *', $$select public.purge_old_records(false)$$)`
com sidecar que confere o job ativo. Critério: `lgpd_purge_log` com linha diária.

### Delta vs auditoria de 13/11/2026 (nota anterior: 7,5)

| Gap de 13/11                                                                              | Situação em 25/12                                                                                                                                                                       | Evidência                    |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| "Volume real: 1 registro em 7 dias — telemetria de auditoria quase nula" (`logs_sistema`) | **Aberto.** Diagnóstico agora é de código: o app nunca grava nessa tabela; o destino real é `audit_log_unified`. Além disso, duas rotinas que deveriam gravar usam colunas inexistentes | `loggerService.ts:233`; A4.1 |
| `captureException` nas edges citado como evidência positiva                               | **Parcial**: 57/79, sem contexto na maioria                                                                                                                                             | contagem                     |
| partições mensais de `dp_audit_log`                                                       | Mantido; job mensal versionado                                                                                                                                                          | `20261014120000…:334`        |

Novo desde 13/11: redação de PII trabalhista no logger do front (QA-047), política de retenção com
base legal, vigia de falha estendida a 18 workflows, alarme de canário em silêncio.

### NÃO VERIFICADO / NÃO AUDITÁVEL

- Volume atual de `logs_sistema`, `audit_log_unified`, `query_telemetry` (banco).
- Retenção de logs das Edge Functions no Supabase e de eventos no Sentry (plano).
- Se `SENTRY_DSN` está configurado nas edges (sem ele, `captureException` é só `console.error`).
- Se `SLACK_WEBHOOK_URL` está configurado e quem lê as issues de alerta.

---

## 10. OBSERVABILIDADE

**Nota sugerida:** 5,5/10 — Há rastreamento de erros com Sentry no front (replay mascarado, tracing a
10%) e um Sentry "leve" em 72% das edges, mais uma telemetria própria do bridge com tela de admin.
Faltam: tracing distribuído, métricas RED por função (só o bridge, e com taxa de erro enviesada),
métricas USE, SLOs medidos (existem só no papel, apoiados em um Prometheus que não roda), feature
flags de runtime, e o rastreio de release continua desligado por padrão.

### Checklist

| Item                                                        | Status | Evidência (arquivo:linha / contagem)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 pilares: logs + métricas + traces                         | ⚠️     | Logs: seção 9. Métricas: `metrics` (saúde + bridge), `metricas` (KPIs por empresa), `folha-metrics`, MVs de dashboard. Traces: só no navegador (`Sentry.browserTracingIntegration()`, `src/main.tsx:31`, `tracesSampleRate: 0.1` `:38`). Nenhum span de servidor.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Distributed tracing cross-service                           | ❌     | Sem `tracePropagationTargets` em `Sentry.init` (`rg` = 0): `sentry-trace`/`baggage` não vão para `*.supabase.co` (origem diferente). O helper das edges envia só eventos de exceção, sem `trace_id` em tags (`_shared/sentry.ts:66-86`). Correlação existente: `trace_id` no corpo, apenas front→bridge→`query_telemetry` (`external-db-bridge/index.ts:397-400`, `:193`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Métricas RED por endpoint                                   | ❌     | `_shared/monitor.ts` (duração + status por função em `metricas_processamento`) é usado por 1 de 79 edges (`webhook/index.ts:135`). O endpoint `metrics` expõe só o bridge. **Taxa de erro enviesada**: `metrics/index.ts:116-118` conta o "total" em `query_telemetry`, mas o bridge só grava ali o que não é `ok` (`external-db-bridge/index.ts:178`) — o denominador são só as lentas + com erro, não o total de requisições.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Métricas USE de infra                                       | ❌     | Nada versionado (CPU/memória/conexões/IO do Postgres, invocações/duração das edges). `monitoring/prometheus.yml:35,78,88` aponta para `node-exporter`/`postgres-exporter`/`nginx-exporter`, que não existem no repo. Painel nativo do Supabase: NÃO VERIFICADO.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Métricas de negócio                                         | ⚠️     | `folha-metrics` (idempotência/falhas de folha em 24 h), `metricas` (colaboradores, eSocial, processamento), RPC `get_indicadores_pessoal` sobre 4 MVs (`mv_headcount_daily`, `mv_turnover_rate`, `mv_ferias_balance`, `mv_afastamento_summary`). Consumidas por tela; sem série histórica exportada nem alerta (exceto Slack opcional).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Profiling (CPU, memória, queries lentas)                    | ⚠️     | Queries lentas do bridge em `query_telemetry` + `AdminTelemetriaPage`; `pg_stat_statements` citado em 3 migrations (leitura para o papel `ci_auditor`). Sem profiling de edge (CPU/memória) nem do front além do tracing amostrado. Chamadas PostgREST diretas (fora do bridge) não entram na telemetria.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Error tracking centralizado (Sentry)                        | ⚠️     | Front: DSN por env, init assíncrono só em produção (`src/main.tsx:19-23`), replay com `maskAllText/maskAllInputs/blockAllMedia` (`:32-36`), source maps (`vite.config.ts:91-106`, `:124`). Problemas: `release: VITE_SENTRY_RELEASE ?? 'dp-v2@unknown'` (`main.tsx:25`) — nenhum workflow nem o `vite.config.ts` define essa variável a partir do SHA (o SHA vai só para a meta `build-sha`, `vite.config.ts:64-74`); `environment: import.meta.env.MODE` (`:26`) faz preview e produção se chamarem "production"; `ignoreErrors` descarta `'Failed to fetch'` (`:80`), escondendo queda de edge/rede; erro pego por `ErrorBoundary` não é enviado. Edges: 57/79 com `captureException`; **sem Sentry**: `external-db-bridge`, `webhook`, `sincronizar-bitrix`, `eventos-despachante`, `eventos-inbox`, `colaboradores-api`, `admin-usuarios`, `admin-retencao-auditoria`, `disparo-webhooks`, `calendario-api`, `alertas-preditivos`, `folha-metrics`, `manutencao-observabilidade`, `metabase-embed`, `parse-afdt`, `relatorio`, `tabelas-dominio`, `training-image-dispatch`, `training-image-generate`, `webpush-key`, `zapp-sync-identidades`, `backup`. |
| SLIs/SLOs definidos                                         | ⚠️     | `docs/SLO.md:11-16` define 6 SLOs (disponibilidade 99,5%, p95 do bridge < 2 s, erro < 2%…) "medidos por" alertas de `monitoring/alerts/bridge.yml` — que não são avaliados por nenhum Prometheus. Sem orçamento de erro calculado, sem relatório mensal. Inconsistência: `SLO.md` diz p95 < 2 s; a regra de alerta é > 5 s (`monitoring/alerts/bridge.yml:14`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Runbook linkado aos alertas                                 | ⚠️     | No papel, sim: `docs/SLO.md:30-36` (mapa alerta → runbook) e `annotations.runbook` nas regras (`monitoring/alerts/bridge.yml:22,33,56`); a issue de healthcheck cita `infra/runbooks/RESPOSTA_INCIDENTES.md` (`healthcheck.yml:87`). Como os alertas Prometheus não disparam, o vínculo real é só o da issue.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Debug em produção sem deploy (feature flags, remote config) | ❌     | Não há sistema de feature flag (`rg -i "feature_?flag\|remote.?config"` em `src/` e edges = só 1 mock). Os interruptores são `VITE_*` de build (20+ em `.env.example`), que exigem novo deploy. Nível de log das edges não é ajustável (A9.1). `parametros_sistema` existe para regra de negócio, não para depuração.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### Evidências principais

- **`SENTRY_RELEASE_TRACKING`** — continua _opt-in_ em `vite.config.ts:103-105`; `rg SENTRY_ .github/workflows` = 0.
  Se está ligado no painel da Vercel: NÃO VERIFICADO.
- **Source maps** — `build.sourcemap: !!process.env.VITE_SENTRY_DSN` (`vite.config.ts:124`) gera mapas
  completos quando há DSN; o plugin não tem `sourcemaps.filesToDeleteAfterUpload`, então, salvo
  comportamento padrão do plugin 11.27 que eu não pude verificar sem instalar, os `.map` ficam em `dist/`
  e são servidos publicamente (A CONFIRMAR abrindo um `.map` em produção). O repositório é público, logo o risco é baixo, mas o
  comportamento não é o usual (`'hidden'` + apagar após upload).
- **Web Vitals** — o pacote `web-vitals` não está em `package.json` nem é importado; LCP/CLS/INP só
  chegam pelo tracing do Sentry (10% das cargas). Lighthouse CI existe (`lighthouserc.cjs`) como
  medição de laboratório.
- **Endpoint `metrics` público** — `verify_jwt = false` e sem bearer (`metrics/index.ts:230`
  justifica: só séries agregadas, com rate limit de 60/min por IP). Aceitável, mas expõe volume e taxa
  de erro do sistema a qualquer um.
- **Documentação aspiracional** — `DOCS_MONITORING.md` §"Responsabilidades APM — Sentry / Datadog /
  New Relic" e `docs/MONITORING.md` descrevem Datadog, New Relic, Grafana e Alertmanager que não
  existem no projeto.

### Gaps para 10/10

- G10.1 Sem tracing distribuído; o servidor não gera spans.
- G10.2 Sem RED por edge; taxa de erro do bridge com denominador errado.
- G10.3 Sem USE (ao menos conexões, CPU e disco do Postgres; invocações e p95 das edges).
- G10.4 SLOs não medidos e inconsistentes com as regras.
- G10.5 Release/ambiente do Sentry mal definidos; `Failed to fetch` ignorado; 22 edges sem Sentry.
- G10.6 Sem feature flags/config remota; sem Web Vitals de campo.
- G10.7 Documentação descreve ferramentas inexistentes.

### Ações corretivas

**A10.1 — Release e ambiente corretos no Sentry** · Impacto Alto · Esforço Baixo · Tipo Config/Código
`vite.config.ts`: `define: { 'import.meta.env.VITE_SENTRY_RELEASE': JSON.stringify(process.env.VITE_SENTRY_RELEASE ?? sha) }`
(o `sha` já é calculado em `:74`), e passar o mesmo valor em `sentryVitePlugin({ release: { name: sha } })`.
`src/main.tsx:26`: `environment: import.meta.env.VITE_VERCEL_ENV ?? import.meta.env.MODE` (expor
`VERCEL_ENV` como `VITE_VERCEL_ENV`). Ligar `SENTRY_RELEASE_TRACKING=1` primeiro em Preview, depois em
Production. Nas edges, `supabase secrets set SENTRY_RELEASE=<sha>` no `canonical-edge-functions.yml`.
Critério: evento de produção no Sentry mostra `release = <sha do deploy>` e `environment = production`;
evento de preview mostra `preview`.

**A10.2 — Tracing front → edge** · Impacto Médio · Esforço Médio · Tipo Código
`Sentry.init({ tracePropagationTargets: [/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1/] })`;
liberar `sentry-trace, baggage, x-request-id` no CORS de `_shared/contract.ts`; no wrapper da A9.1, ler
`sentry-trace`, pôr `trace_id` em `tags` do evento e enviar um item `transaction` no envelope
(`op: 'http.server'`, duração, status). Critério: um erro em `calcular-folha` aparece no Sentry ligado
ao trace da navegação que o causou.

**A10.3 — RED por edge e correção do denominador** · Impacto Médio · Esforço Baixo · Tipo Código/Migration
O wrapper da A9.1 grava `(fn, status, ms)` em `metricas_processamento` via `EdgeRuntime.waitUntil`
(amostrando sucessos, 100% dos erros). View `v_edge_red_1h` (taxa, erro %, p50/p95 por função) e
exposição em `metrics`. Corrigir também o denominador das regras `monitoring/alerts/bridge.yml:81,91`. No bridge, gravar um contador agregado de sucessos por minuto (ou amostrar
`ok` a 1/20 com peso) para que `bridge_error_rate` use o total real. Critério: `metrics` devolve
`departamento_pessoal_edge_requests_total{fn=…,status=…}` para as 79 funções.

**A10.4 — SLOs medidos** · Impacto Médio · Esforço Baixo · Tipo Documentação/Migration
Reduzir `docs/SLO.md` a 3 SLOs mensuráveis hoje: disponibilidade (monitor externo da A9.2), p95 e
erro do bridge (view da A10.3), sucesso do fechamento de folha (`folha-metrics`). Job mensal que grava
o resultado em `docs/slo/AAAA-MM.md`. Alinhar limiar de alerta com o SLO (2 s × 5 s).

**A10.5 — Cobrir as 22 edges sem Sentry e parar de ignorar `Failed to fetch`** · Impacto Médio · Esforço Baixo · Tipo Código
Resolvido pela adoção do wrapper (A9.1). No front, tirar `'Failed to fetch'` de `ignoreErrors`
(`src/main.tsx:80`) e, no lugar, amostrar em `beforeSend` (ex.: 10%) com tag `network_error`.

**A10.6 — Feature flags de runtime** · Impacto Médio · Esforço Médio · Tipo Migration/Código
Tabela `feature_flags (chave text pk, habilitada boolean, empresa_id uuid null, payload jsonb, updated_by, updated_at)`
com RLS (leitura autenticada, escrita admin + auditoria), RPC `flags_para_mim()`, hook `useFlag('x')`
com cache de 60 s. Migrar os `VITE_*_MOCK`/`VITE_PAGAMENTO_VIA_EDGE` que fazem sentido em runtime e
incluir `log_level` por edge (lido pelo wrapper). Critério: ligar/desligar uma flag muda o
comportamento em < 2 min sem deploy e deixa trilha em `audit_log_unified`.

**A10.7 — Web Vitals de campo** · Impacto Baixo · Esforço Baixo · Tipo Código
`onLCP/onINP/onCLS` (pacote `web-vitals`, ~2 KB) → `Sentry.setMeasurement` ou `metrics.distribution`;
ou subir `tracesSampleRate` para 1.0 só em `pageload` via `tracesSampler`.

**A10.8 — Documentação honesta** · Impacto Baixo · Esforço Baixo · Tipo Documentação
Reescrever `DOCS_MONITORING.md` e `docs/MONITORING.md` descrevendo apenas Sentry + telemetria própria

- monitor externo; remover seções de Datadog/New Relic/Grafana ou marcá-las "não implantado".

### Delta vs auditoria de 13/11/2026 (nota anterior: 7,5)

| Gap de 13/11                                                   | Situação em 25/12                                                                        | Evidência                                                    |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `SENTRY_RELEASE_TRACKING` desligado (`vite.config.ts:100-103`) | **Aberto** — mesma lógica opt-in, agora em `:103-105`; nenhum workflow define a variável | `vite.config.ts:103-105`; `rg SENTRY_ .github/workflows` = 0 |
| DSN/env não verificáveis                                       | **Continua não verificável** pelo repo                                                   | —                                                            |
| Source maps ativos via `sentryVitePlugin`                      | Mantido (`vite.config.ts:91-106`)                                                        | —                                                            |

Novo desde 13/11: máscara explícita do replay (QA-047, `main.tsx:27-36`); timeout de 3 s no envio ao
Sentry das edges (`_shared/sentry.ts:95-109`); `src/lib/tracing.ts` (trace_id por requisição ao
bridge); tela `/admin/telemetria` via RPC com escopo de empresa (`20261210040000_telemetria_rpc_admin.sql`).
A auditoria anterior não avaliou tracing distribuído, RED/USE, SLO medido nem feature flags — daí a diferença.

### NÃO VERIFICADO / NÃO AUDITÁVEL

- Projeto Sentry: se recebe eventos, volume, alertas configurados, releases registradas, retenção.
- `VITE_SENTRY_DSN`, `VITE_SENTRY_RELEASE`, `SENTRY_AUTH_TOKEN`, `SENTRY_RELEASE_TRACKING` na Vercel; `SENTRY_DSN` nas edges.
- Painéis nativos do Supabase/Vercel (uso de CPU, invocações, analytics) e se alguém os acompanha.
- `pg_stat_statements` habilitado e consultado (banco).

---

## Números medidos

| Medida                                                   | Valor                                                                                                                                                    | Como                                                           |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Arquivos em `supabase/migrations/`                       | 1.629 (1.358 `.sql` + 270 `.verify.sql` + 1 `_template.md`)                                                                                              | `ls \| wc -l` + `python3` por extensão                         |
| Padrões de nome                                          | 1.300 carimbo de 14 dígitos · 51 de 16–17 dígitos · 7 `NNN_` · 443 com nome-UUID                                                                         | regex em `python3`                                             |
| Migrations por mês (carimbo de 14 dígitos)               | 2024-01:1 · 2024-12:2 · 2025-01:1 · 2025-12:57 · 2026-03:52 · 04:3 · 05:210 · 06:34 · **07:555** · 08:27 · 09:54 · 10:73 · 11:71 · 12:160                | `Counter(f[:6])`                                               |
| Pico diário                                              | 110 (23/07), 100 (12/07), 98 (28/07)                                                                                                                     | `Counter(f[:8])`                                               |
| Placeholders no-op                                       | 349 (`*_placeholder_ledger_remoto.sql`; 85 em 05/2026, 17 em 06, 247 em 07)                                                                              | `ls \| grep placeholder \| cut -c1-6 \| uniq -c`               |
| Carimbos duplicados                                      | 5 pares                                                                                                                                                  | agrupamento por prefixo                                        |
| Carimbos com hora impossível                             | 19                                                                                                                                                       | `HH>23` ou `MM>59`                                             |
| Nomes "fix-like"                                         | 105                                                                                                                                                      | regex `fix\|hotfix\|corrig\|repair\|revert\|rollback`          |
| Maior migration                                          | 404.548 bytes (`20261214200000_catalogo_cbo_cnae.sql`)                                                                                                   | `os.path.getsize`                                              |
| Bytes totais de migrations                               | 5.834.829                                                                                                                                                | soma                                                           |
| Sidecars `.verify.sql`                                   | 106/106 (≥ 08/12) · 149/198 (01/10–07/12) · 15/996 (antes)                                                                                               | `python3`                                                      |
| Rollbacks                                                | 11 arquivos para 10 migrations                                                                                                                           | `ls supabase/rollback`                                         |
| Lote ativo no workflow                                   | 166 arquivos, 165 versões distintas; 139 de 304 (desde 01/10) fora do lote atual — em geral lotes anteriores já aplicados, não necessariamente pendência | `node scripts/audit-migrations-ledger.mjs --since=20261001`    |
| `CREATE TABLE`                                           | 610 (599 com `IF NOT EXISTS`); 454 nomes distintos; 113 em mais de um arquivo                                                                            | `scripts mig_stats.py` (regex)                                 |
| `CREATE INDEX`                                           | 1.256 (1.231 `IF NOT EXISTS`, 0 `CONCURRENTLY`)                                                                                                          | idem                                                           |
| Funções                                                  | 876 `CREATE OR REPLACE` + 5 `CREATE`; 623 `SECURITY DEFINER`, 30 sem `search_path` no cabeçalho (0 desde 10/2026)                                        | idem                                                           |
| Policies                                                 | 2.003 `CREATE POLICY`; 2.787 `DROP POLICY IF EXISTS`; 30 `DROP POLICY` fail-closed                                                                       | idem                                                           |
| `REFERENCES` com `ON DELETE`                             | 581/902 (64%); pós-setembro 64/80                                                                                                                        | idem                                                           |
| `COMMENT ON` nas migrations                              | TABLE 90 · COLUMN 75 · FUNCTION 166 · VIEW 27 · POLICY 10                                                                                                | idem                                                           |
| Colunas float / `timestamp` sem fuso                     | 1 (`threshold FLOAT`) / 0 colunas (10 ocorrências são variáveis locais)                                                                                  | idem                                                           |
| `DROP TABLE` / `DROP COLUMN` executáveis                 | 1 / 1                                                                                                                                                    | idem                                                           |
| Snapshot 31/08 — tabelas / colunas / NOT NULL            | 362 / 4.120 / 1.619                                                                                                                                      | `schema_stats.py` sobre `canonical_schema.sql`                 |
| Snapshot — FKs                                           | 513: CASCADE 258 · SET NULL 89 · RESTRICT 7 · sem ação 159 · `ON UPDATE` 0                                                                               | idem                                                           |
| Snapshot — CHECK / UNIQUE / PK                           | 425 / 99 (+13 índices únicos) / 362                                                                                                                      | idem                                                           |
| Snapshot — funções / definer / definer sem `search_path` | 297 / 202 / 18                                                                                                                                           | idem                                                           |
| Snapshot — triggers                                      | 377 em 169 tabelas; 129 funções; máx. 13 (`folhas_pagamento`, `ferias`)                                                                                  | `grep -cE '^CREATE .*TRIGGER'` + `sort -u`                     |
| Snapshot — `COMMENT ON`                                  | TABLE 9/362 · FUNCTION 21/295 · VIEW 5/44                                                                                                                | regex                                                          |
| Snapshot — `empresa_id` NOT NULL                         | 65 de 177 tabelas; `cpf` 1/10; `competencia` 11/16                                                                                                       | `money_cols.py`                                                |
| Snapshot — tipos de `competencia`                        | text 13 · date 2 · varchar(7) 1                                                                                                                          | `rg -o`                                                        |
| Tabelas sem referência em `src/` e edges                 | 40 de 449                                                                                                                                                | `dead_tables.py` (corpus de 2.710 arquivos, sem tipos gerados) |
| Seeds                                                    | 10 arquivos, ~200 bytes cada, mesmo molde                                                                                                                | `wc -c` + leitura                                              |
| Testes de migration                                      | 41 `scripts/tests/migrations-*.sh` (18 p0, 19 p1)                                                                                                        | `ls \| wc -l`                                                  |
| Edge functions                                           | 79 pastas com `index.ts` (+ `_shared`)                                                                                                                   | `os.listdir`                                                   |
| Edges com `captureException`/`withSentry`                | 57 de 79                                                                                                                                                 | `edge_stats.py`                                                |
| Edges que importam `_shared/logger.ts`                   | 0                                                                                                                                                        | idem                                                           |
| Edges que usam `_shared/trace.ts` / `monitor.ts`         | 1 / 1                                                                                                                                                    | idem                                                           |
| `console.*` nas edges (fora `_shared` e testes)          | 76; 11 edges sem `console` e sem Sentry                                                                                                                  | idem                                                           |
| Edges com driver Postgres direto                         | 0                                                                                                                                                        | idem                                                           |
| `captureException(` nas edges                            | 105 chamadas; 20 sem contexto; 3 com empresa/usuário                                                                                                     | `rg -c`                                                        |
| Front — `loggerService.*` / `console.*` cru              | 164 em 65 arquivos / 29 em 8                                                                                                                             | `rg -c`                                                        |
| Front — chamadas explícitas ao Sentry                    | 1 (`main.tsx:167`)                                                                                                                                       | `rg`                                                           |
| `.env.example`                                           | 17.523 bytes; 34 variáveis ativas + 80 comentadas                                                                                                        | `grep -cE`                                                     |
| `verify_jwt` em `config.toml`                            | 13 `false`, 3 `true` (demais no padrão)                                                                                                                  | `grep -cE '^verify_jwt'`                                       |
| Arquivos-esqueleto                                       | 24 (13 fora de `docs/_archive`)                                                                                                                          | `rg -l -U`                                                     |
| Workflows                                                | 23                                                                                                                                                       | `ls`                                                           |
| Runbooks                                                 | 14 em `infra/runbooks/`                                                                                                                                  | `find`                                                         |
| Scripts `scripts/_*.mjs` de diagnóstico                  | 152 (146 `_tmp-*`)                                                                                                                                       | `ls \| grep -c`                                                |

## Achados transversais

1. **Segurança/segredos (grave)** — `docs/auditoria/INCIDENTE_SERVICE_ROLE_HISTORICO_2026-12-13.md`:
   chave `service_role` válida de um projeto Supabase legado no histórico Git de repositório público,
   com dados de pessoas reais segundo o próprio documento; em 21/12 a rotação dependia do dono e o job
   Gitleaks de `push:main` ficava vermelho por isso. Conferir se foi resolvido.
2. **Dado pessoal × CI** — `.github/workflows/canonical-sql-diag.yml:21-28`: com `allow_pii=true` o
   resultado da consulta vira artifact que "qualquer usuário autenticado no GitHub pode baixar"
   durante 1 dia, sob a premissa escrita de que "o banco canônico usa apenas dados sintéticos". Se o
   canônico tem dado real de colaborador (sistema de folha em produção), isso é vazamento em potencial.
   Confirmar a premissa no banco e, se falsa, remover o modo ou cifrar o artifact.
3. **Testes escrevem em produção** — `e2e.yml:70,206` exige o projeto canônico; E2E autenticado cria
   e altera registros no banco de produção (usuários `e2e@…` e não-admin). Vale para Testes e Data Integrity.
4. **Mensagem de erro interna ao cliente** — `supabase/functions/_shared/monitor.ts:44-47` devolve
   `error.message` cru em resposta 500 (usado por `webhook`).
5. **`VITE_METABASE_SECRET_KEY`** ainda listada em `.env.example:128` (com aviso "NÃO PREENCHA" e teste
   que trava a leitura em `src/`); melhor remover a linha.
6. **`capacitor.config.ts:31`** `allowMixedContent: true` no Android — permite conteúdo HTTP dentro do
   app; `appId` ainda é o genérico `br.com.empresa.departamento-pessoal` (`:24`).
7. **`MIGRATION_GUIDE.md`** não é sobre banco: é um guia de upgrade de react-router/zod/date-fns de
   01/2026, com exemplos genéricos. Nome induz a erro; o runbook real é `infra/runbooks/MIGRATIONS.md`.
8. **Higiene do repositório** — 152 scripts descartáveis em `scripts/_*.mjs` (um com nome próprio de
   pessoa no nome do arquivo: tipo de dado = prenome), `.git-msg.tmp` na raiz, um arquivo de auditoria
   de 1,4 MB (`docs/auditoria/LEVANTAMENTO_EXAUSTIVO_2026-11-29/19-infra-ci-deploy-observabilidade.md`),
   `renovate.json` coexistindo com Dependabot, `supabase/baseline/20260924/roles.json` (37 nomes de
   role do Postgres) em repositório público.
9. **Migration de depreciação duplicada** — `20260818000000_p2_037_deprecate_legacy_tables.sql` e
   `20260818000001_p2_037_deprecate_legacy_tables.sql` são duas versões do mesmo trabalho; divergem no
   critério que decide se `ferias` é a tabela legada (`:56` testa `empresa_id`; na segunda, `:58` testa
   `data_inicio`). O rename de `ferias` só ocorre com a tabela vazia (`:61-63`), então o risco é baixo;
   vale conferir no banco qual das duas rodou.
10. **Workflow de migrations como diário** — `canonical-migrations.yml` tem ~400 linhas de comentário
    histórico antes da lista do lote; o conhecimento operacional deveria estar em
    `infra/runbooks/MIGRATIONS.md`/changelog, e o YAML enxuto (ligado à A4.3).
