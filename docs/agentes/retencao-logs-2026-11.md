# Tabelas de log sem política de retenção — levantamento real (TR-22 / etapa 235)

**Data da medição:** 2026-12-07 · **Banco:** `frjbfeamybqsejlvmqbl` · **Método:** Management API (`/database/query`), somente `SELECT`

> O plano previa rodar `canonical-sql-diag.yml` duas vezes. A CI do GitHub está parada desde
> 01:02 UTC de 07/12 (issue #1078, 0 runs `in_progress`), então as consultas foram executadas
> pela Management API. As duas consultas são as do plano, com uma adaptação:
> `config_retencao` **não existe em produção** (ver etapa 234), então o `NOT IN` sobre ela
> foi omitido — o que na prática é o mesmo que `NOT IN (conjunto vazio)`.

## Resumo

| Métrica                                                                         | Valor                                        |
| ------------------------------------------------------------------------------- | -------------------------------------------- |
| Tabelas de log/auditoria/telemetria (regex do plano, sem as 6 falsas positivas) | **54**                                       |
| Dessas, sem nenhuma rotina de expurgo                                           | **32**                                       |
| Volume total dessas tabelas                                                     | **36 MB** (banco inteiro: 96 MB)             |
| Cron jobs de retenção ativos                                                    | **43**, todos `succeeded` na última execução |

## O achado que muda a etapa

A política `config_retencao` **não é** a retenção efetiva do sistema. Ela nunca existiu no banco
(etapa 234). A retenção real roda por **43 cron jobs independentes**, cada um chamando uma função
específica. Não há uma tabela única que diga "quanto tempo fica" — o prazo está **codificado dentro
de cada função**.

### Cobertura medida

| Tabela                                 | Rotina que expurga                                               |
| -------------------------------------- | ---------------------------------------------------------------- |
| `audit_log_unified` (24 MB — a maior)  | `enforce_log_retention` (180d) + `maintenance_archive_old_audit` |
| `pii_access_logs` (3,5 MB)             | `purge_pii_access_logs(180)`                                     |
| `login_attempts` (2,5 MB)              | `enforce_log_retention` (90d)                                    |
| `audit_log` (1,8 MB)                   | `_purge_audit_log_internal(365)`, mensal                         |
| `query_telemetry`                      | `enforce_log_retention` (30d)                                    |
| `dp_audit_log` + 9 partições           | `dp_run_retention` 90d e 730d, diário                            |
| `logs_sistema`                         | `cleanup-logs-sistema-daily`                                     |
| `ferias_reconciliacao_logs`            | `purgar_ferias_reconciliacao_logs_diario`                        |
| `login_rate_limits`, `rate_limit_logs` | `cleanup-rate-limits-daily`                                      |

## Consulta 1 — volume real (saída colada)

```sql
SELECT c.relname, c.reltuples::bigint AS linhas_estimadas,
       pg_total_relation_size(c.oid) AS bytes
FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
  AND c.relkind IN ('r','p') AND c.relname ~ '(log|audit|auditoria|telemetr)'
ORDER BY bytes DESC;  -- + NOT IN das 6 falsas positivas
```

| #   | Tabela                               | Linhas (est.) | Tamanho | Coluna de data | Rotina que expurga                                           |
| --- | ------------------------------------ | ------------- | ------- | -------------- | ------------------------------------------------------------ |
| 1   | `audit_log_unified`                  | 26303         | 24 MB   | `NENHUMA`      | enforce_log_retention (180d) + maintenance_archive_old_audit |
| 2   | `pii_access_logs`                    | 5617          | 3520 kB | `created_at`   | purge_pii_access_logs (180d, min 30d)                        |
| 3   | `login_attempts`                     | 4241          | 2504 kB | `created_at`   | enforce_log_retention (90d)                                  |
| 4   | `audit_log`                          | 1205          | 1856 kB | `created_at`   | _purge_audit_log_internal (365d, mensal)                     |
| 5   | `auditoria_logs`                     | 566           | 984 kB  | `created_at`   | nenhuma                                                      |
| 6   | `query_telemetry`                    | 86            | 256 kB  | `created_at`   | enforce_log_retention (30d)                                  |
| 7   | `dp_audit_log_2026_07`               | 59            | 200 kB  | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 8   | `ferias_audit_log`                   | 26            | 184 kB  | `created_at`   | nenhuma                                                      |
| 9   | `dp_audit_log_2026_11`               | 30            | 168 kB  | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 10  | `dp_audit_log_2026_10`               | 31            | 168 kB  | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 11  | `dp_audit_log_2026_09`               | 31            | 168 kB  | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 12  | `dp_audit_log_2026_08`               | 31            | 168 kB  | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 13  | `dp_audit_log_2026_12`               | 1             | 128 kB  | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 14  | `premiacoes_auditoria`               | 10            | 104 kB  | `created_at`   | nenhuma                                                      |
| 15  | `whatsapp_mensagens_logs`            | 32            | 96 kB   | `created_at`   | nenhuma                                                      |
| 16  | `dp_audit_log_2027_01`               | 0             | 80 kB   | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 17  | `dp_audit_log_default`               | 0             | 80 kB   | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 18  | `login_lockouts`                     | 7             | 80 kB   | `created_at`   | nenhuma                                                      |
| 19  | `dp_audit_log_2027_02`               | 0             | 80 kB   | `created_at`   | dp_run_retention 90d + 730d (via particao-pai)               |
| 20  | `dp_audit_config`                    | 3             | 64 kB   | `NENHUMA`      | **nenhuma**                                                  |
| 21  | `backup_logs`                        | 1             | 64 kB   | `NENHUMA`      | nenhuma                                                      |
| 22  | `auditoria`                          | 0             | 56 kB   | `created_at`   | **nenhuma**                                                  |
| 23  | `logs_sistema`                       | 13            | 56 kB   | `created_at`   | cleanup-logs-sistema-daily                                   |
| 24  | `lgpd_retencao_logs`                 | 16            | 48 kB   | `created_at`   | nenhuma                                                      |
| 25  | `despesas_aprovacoes_log`            | 9             | 48 kB   | `created_at`   | nenhuma                                                      |
| 26  | `folha_auditoria`                    | 0             | 48 kB   | `created_at`   | nenhuma                                                      |
| 27  | `webhook_logs`                       | 0             | 40 kB   | `created_at`   | nenhuma                                                      |
| 28  | `audit_logs`                         | 0             | 40 kB   | `created_at`   | nenhuma                                                      |
| 29  | `ferias_reconciliacao_logs`          | 0             | 40 kB   | `NENHUMA`      | purgar_ferias_reconciliacao_logs_diario                      |
| 30  | `login_rate_limits`                  | 0             | 40 kB   | `created_at`   | cleanup-rate-limits-daily                                    |
| 31  | `folha_eventos_auditoria`            | 0             | 32 kB   | `created_at`   | **nenhuma**                                                  |
| 32  | `ferias_aprovacoes_log`              | 0             | 32 kB   | `created_at`   | **nenhuma**                                                  |
| 33  | `conformidade_ponto_logs`            | 0             | 32 kB   | `timestamp`    | **nenhuma**                                                  |
| 34  | `auditoria_contratual`               | 0             | 32 kB   | `created_at`   | **nenhuma**                                                  |
| 35  | `ponto_auditoria`                    | 0             | 32 kB   | `created_at`   | **nenhuma**                                                  |
| 36  | `rate_limit_logs`                    | 0             | 32 kB   | `created_at`   | cleanup-rate-limits-daily                                    |
| 37  | `trilha_auditoria_ponto`             | 0             | 32 kB   | `created_at`   | **nenhuma**                                                  |
| 38  | `provisao_auditoria`                 | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 39  | `provisao_logs`                      | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 40  | `fgts_digital_logs`                  | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 41  | `esocial_transmissao_logs`           | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 42  | `audit_log_unified_archive`          | 0             | 24 kB   | `NENHUMA`      | sem expurgo - so arquiva                                     |
| 43  | `logs_sincronizacao`                 | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 44  | `logs_integracoes`                   | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 45  | `log_envio_relatorios`               | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 46  | `medidas_disciplinares_workflow_log` | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 47  | `ponto_auditoria_fraude`             | 0             | 24 kB   | `created_at`   | **nenhuma**                                                  |
| 48  | `webhooks_logs`                      | 0             | 24 kB   | `created_at`   | nenhuma                                                      |
| 49  | `auditoria_acesso_bancario`          | 0             | 16 kB   | `created_at`   | **nenhuma**                                                  |
| 50  | `audit_log_unified_falhas`           | 0             | 16 kB   | `NENHUMA`      | nenhuma                                                      |
| 51  | `automacao_logs`                     | 0             | 16 kB   | `created_at`   | **nenhuma**                                                  |
| 52  | `integracao_logs`                    | 0             | 16 kB   | `created_at`   | **nenhuma**                                                  |
| 53  | `bitrix24_sync_logs`                 | 0             | 16 kB   | `created_at`   | **nenhuma**                                                  |
| 54  | `dp_audit_log`                       | 183           | 0 bytes | `created_at`   | dp_run_retention 90d + 730d (diario)                         |

## Consulta 2 — coluna de data de cada tabela

```sql
SELECT table_name, column_name FROM information_schema.columns
WHERE table_schema='public'
  AND column_name IN ('created_at','executed_at','data_hora','timestamp','ocorrido_em');
```

### Tabelas sem `created_at` — **não podem** entrar na `config_retencao` como está

`purge_old_records` filtra por `created_at` literal (`20260724130000:131`). Estas tabelas de log
**não têm** essa coluna, então incluí-las na configuração faria a função explodir ou ignorá-las:

- `audit_log_unified` (24 MB) — **tem `occurred_at`** e já é coberta por `enforce_log_retention`
- `audit_log_unified_archive` (24 kB) — destino do arquivamento
- `audit_log_unified_falhas` (16 kB) — **sem nenhuma coluna de data**
- `backup_logs` (64 kB) — a `20260725100000:150` só registra se `config_retencao` existir
- `dp_audit_config` (64 kB)
- `ferias_reconciliacao_logs` (40 kB) — tem `executado_em`, coberta por cron próprio

## Tabelas com `created_at` e **sem nenhuma** rotina de expurgo (32)

Estas são as candidatas naturais à `config_retencao` (etapa 236) — já têm a coluna certa.

| Tabela                               | Linhas | Tamanho | Triggers |
| ------------------------------------ | ------ | ------- | -------- |
| `auditoria`                          | 0      | 56 kB   | 4        |
| `folha_eventos_auditoria`            | 0      | 32 kB   | 4        |
| `ferias_aprovacoes_log`              | 0      | 32 kB   | 3        |
| `conformidade_ponto_logs`            | 0      | 32 kB   | 3        |
| `auditoria_contratual`               | 0      | 32 kB   | 4        |
| `ponto_auditoria`                    | 0      | 32 kB   | 4        |
| `trilha_auditoria_ponto`             | 0      | 32 kB   | 4        |
| `provisao_auditoria`                 | 0      | 24 kB   | 5        |
| `provisao_logs`                      | 0      | 24 kB   | 2        |
| `fgts_digital_logs`                  | 0      | 24 kB   | 2        |
| `esocial_transmissao_logs`           | 0      | 24 kB   | 2        |
| `logs_sincronizacao`                 | 0      | 24 kB   | 2        |
| `logs_integracoes`                   | 0      | 24 kB   | 2        |
| `log_envio_relatorios`               | 0      | 24 kB   | 2        |
| `medidas_disciplinares_workflow_log` | 0      | 24 kB   | 0        |
| `ponto_auditoria_fraude`             | 0      | 24 kB   | 4        |
| `auditoria_acesso_bancario`          | 0      | 16 kB   | 0        |
| `automacao_logs`                     | 0      | 16 kB   | 2        |
| `integracao_logs`                    | 0      | 16 kB   | 2        |
| `bitrix24_sync_logs`                 | 0      | 16 kB   | 2        |

## Armadilha confirmada: `audit_log_unified` não é fonte de verdade, é cópia

13 tabelas têm trigger `trg_fwd_audit_unified` chamando `fwd_to_audit_unified()`:
`audit_log`, `audit_logs`, `auditoria`, `auditoria_contratual`, `auditoria_logs`, `ferias_audit_log`,
`folha_auditoria`, `folha_eventos_auditoria`, `ponto_auditoria`, `ponto_auditoria_fraude`,
`premiacoes_auditoria`, `provisao_auditoria`, `trilha_auditoria_ponto`.

Tudo que entra numa delas é copiado para `audit_log_unified`. Consequência:

1. **`audit_log_unified` não pode ser tratada como morta** por uso baixo no front — ela recebe
   escrita por trigger e é a tabela consultada por `get_audit_trail` / `listar_auditoria`.
2. **Expurgar só `audit_log_unified` deixa 12 cópias vivas.** `enforce_log_retention` apaga 180d de
   `audit_log_unified`, mas `auditoria_logs` (566 linhas), `ferias_audit_log` e `premiacoes_auditoria`
   **não têm expurgo próprio**. O dado "expurgado" continua no banco, na tabela origem.
3. Por isso a etapa 236 precisa tratar **origem e unified juntas** — apagar uma só dá falsa
   conformidade.

## Divergências do plano (medidas)

1. **54 tabelas, não ~43.** O plano estimava 43 pelo que as migrations declaravam.
2. **"Sem política de retenção" não significa "sem expurgo".** 22 das 54 já têm rotina. O problema
   real é que o prazo está **espalhado em 43 cron jobs**, não numa configuração. Não há como um
   auditor responder "por quanto tempo vocês guardam X?" sem ler código.
3. **A `config_retencao` da etapa 234 nasce sem efeito prático.** Ela cria a tabela e a função,
   mas nenhum cron a usa ainda — é a etapa 236 que liga as duas coisas.
4. **`pii_access_logs` já tem retenção** (`purge-pii-access-logs-daily`, 180d) — o plano não sabia.
5. **36 MB de log em 96 MB de banco.** O custo hoje é baixo, como o plano dizia; o problema é só conformidade.
6. **Há cron duplicado**: `purge-idempotency-daily` e `purge_expired_idempotency_keys_daily` chamam a
   mesma função; `purge-rate-limits-hourly` e `cleanup-rate-limits-daily` também se sobrepõem.

## Próximos passos gerados por este levantamento

1. **Etapa 236:** ao ligar `config_retencao`, incluir as 32 tabelas da lista acima **e** as 12 origens
   da seção da armadilha, com o mesmo prazo da `audit_log_unified` (180d).
2. **Tabelas sem coluna de data** (`audit_log_unified_falhas`, `dp_audit_config`) precisam ganhar
   `created_at` antes de qualquer configuração, ou ficam fora e documentadas como exceção.
3. **Consolidar os 43 cron jobs** não é necessário agora — mas um teste de catálogo que compare
   "tabelas de log" com "tabelas cobertas" detectaria a próxima regressão.

---

## Prazos aprovados em producao (etapa 236)

Medido no canonico `frjbfeamybqsejlvmqbl` em **2026-12-07** (apply) e reconferido em **2026-12-12**.
`20261207105000_retencao_logs_ampliar_config.sql` encheu `public.config_retencao` com **37 linhas, todas
`ativo = true`**. Cada linha carrega `aprovado_por = 'decisao dev senior - etapa 236'`: o prazo foi
decidido por quem executou a etapa, **nao pelo dono do negocio** — a decisao continua pendente de
ratificacao e e o que libera (ou nao) a purga real.

| Familia        | Prazo            | Tabelas                                                                                                                                                                                                                                                                                      |
| -------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auditoria_rh` | 1.825 d (5 anos) | 14: `audit_log`, `audit_logs`, `auditoria`, `auditoria_contratual`, `auditoria_logs`, `ferias_audit_log`, `folha_auditoria`, `folha_eventos_auditoria`, `ponto_auditoria`, `ponto_auditoria_fraude`, `premiacoes_auditoria`, `provisao_auditoria`, `provisao_logs`, `trilha_auditoria_ponto` |
| `acesso_pii`   | 730 d (2 anos)   | `pii_access_logs`                                                                                                                                                                                                                                                                            |
| `log_tecnico`  | 365 d            | 13: `automacao_logs`, `bitrix24_sync_logs`, `despesas_aprovacoes_log`, `esocial_transmissao_logs`, `fgts_digital_logs`, `integracao_logs`, `log_envio_relatorios`, `logs_integracoes`, `logs_sincronizacao`, `logs_sistema`, `webhook_logs`, `webhooks_logs`, `whatsapp_mensagens_logs`      |
| `seguranca`    | 90 d             | `auditoria_acesso_bancario`, `login_lockouts`, `login_rate_limits`, `rate_limit_logs`                                                                                                                                                                                                        |
| `workflow_rh`  | 730 d            | `ferias_aprovacoes_log`, `medidas_disciplinares_workflow_log`                                                                                                                                                                                                                                |
| avulsas        | 90 d             | `login_attempts`, `query_telemetry`                                                                                                                                                                                                                                                          |
| avulsas        | 60 d             | `lgpd_fila_limpeza`                                                                                                                                                                                                                                                                          |

## O que esta ligado, e o que NAO esta

- **Ligado, e so isso:** o cron `jobid 73` (`lgpd-retention-dry-run`, diario as 03:00) **insere
  `dry_run = true`** em `lgpd_fila_limpeza` — planeja a limpeza, nunca apaga.
- **Desligado:** nenhum dos 41 cron jobs ativos chama `purge_old_records(..., dry_run => false)` para
  estas 37 tabelas. A retencao efetiva continua sendo as funcoes antigas por tabela
  (`enforce_log_retention`, `_purge_audit_log_internal`, `purge_pii_access_logs`,
  `purgar_ferias_reconciliacao_logs_antigos`, `purge_expired_idempotency_keys`).
- **Verificacao executada (12/12/2026):**
  `SELECT * FROM public.purge_old_records('webhook_logs', 365, 100, true);` devolveu
  `deleted_count = 0 | batch_count = 0 | dry_run = t` — a funcao conta o que _seria_ apagado e nao apaga.

## Como ligar (decisao do dono, com custo)

1. Rodar o dry-run de cada uma das 37 tabelas e somar `deleted_count`. Colar o total na PR.
2. So entao criar o cron de purga real, por familia, comecando por `log_tecnico` (365 d) — e a familia
   de menor risco legal e a de maior volume.
3. `auditoria_rh` (5 anos) e `acesso_pii` (2 anos) por ultimo: sao as duas familias em que apagar demais
   vira problema de conformidade, nao economia de disco.

## Excecoes conhecidas

- `dp_audit_log_*` e particionada: o caminho certo e `DROP PARTITION`, nao `DELETE` linha a linha — fora
  desta configuracao de proposito.
- Tabelas sem `created_at` (`audit_log_unified_falhas`, `dp_audit_config`) ficaram fora: `purge_old_records`
  depende da coluna de data.
