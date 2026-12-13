# Classificação das 42 migrations fora da lista fechada (2026-12-14)

Escopo: todo arquivo em `supabase/migrations/*.sql` que **não** está na lista fechada de
`.github/workflows/canonical-migrations.yml`. Estado medido direto no projeto de produção
(`frjbfeamybqsejlvmqbl`) em 2026-12-14.

Cada migration foi: (a) executada em `BEGIN … ROLLBACK` para provar se aplica ou não, e
(b) cruzada com o estado real de produção (policies, funções, colunas, ledger) para provar
o efeito **real**, não o nominal.

## 1. Vigentes — efetivadas e agora registradas no ledger (19)

Estas estavam em produção mas fora de `supabase_migrations.schema_migrations`, o que fazia o
pipeline listá-las para sempre como pendentes. Foram registradas com `statements` = conteúdo
do arquivo (rastreável e reversível). **Nenhum SQL novo foi executado** — o estado já era esse.

| Versão | Prova do estado em produção |
| --- | --- |
| `20260317001935`, `20260317002451` | 8 views já com `security_invoker=true` |
| `20260317130255` | 30 FKs de `colaborador_id` presentes |
| `20260317212233` | superada por `20261214090000` (publicação realtime com 13 tabelas) |
| `20260719150000`, `20260724150000` | buckets com policy por tenant (`tenant_*_comprovantes_despesas` etc.) |
| `20260724000100` | `admin@teste.com` ausente de `auth.users` (0 linhas) |
| `20260724000200` | `desligamentos.empresa_id` já `NOT NULL` |
| `20260724002000` | `jornadas.nome` e `turnos.nome` já `NOT NULL` |
| `20260724140001` | `backup_logs_tenant_select` presente |
| `20260802000000` | views com `security_invoker` |
| `20260816000000` | `backup_logs_*`, `salario_historico` cobertas pelo modelo `tenant_*` |
| `20260819000000` | `user_empresa_id()` atual é superior (ORDER BY `is_default`) |
| `20260912140000` | rotinas `dp_assert_rls`, `dp_audit_log_*`, `dp_catalog_pii` existem |
| `20260925120000`, `20260925130000` | colunas de storage e policy de delete por tenant |
| `20261005000000`, `20261005010000` | `onboarding_kits`/auditoria cobertos por `tenant_*` |
| `20261026090000` | exclusão autorizada de ciclos já vigente |

## 2. Aplicadas agora (1)

- `20261214120000_rls_selfservice_holerite_exames` — ver seção 4.

## 3. Duplicadas no ledger — o conteúdo já está lá com outro número (5)

O repositório foi reescrito entre o push e o commit; o mesmo SQL entrou no banco com a versão
do push. Recriar o arquivo com o número antigo duplicaria a migração.

| Arquivo local | Versão já no ledger |
| --- | --- |
| `20260724000700_fix_rls_recrutamento_onboarding.sql` | `20260718220000` (as 5 tabelas já têm policy escopada) |
| `20260724000900_fix_rls_atrasos_adicionais_gratificacoes.sql` | `20260724002100_fix_rls_remaining_cross_tenant_tables` |
| `20260724120000_atomic_rate_limit_rpc.sql` | `20260724120001_atomic_rate_limit_rpc` (função presente) |
| `20260912151000_p1_function_search_path.sql` | `20260912143344_p1_function_search_path` |
| `20260912152000_p0_pgcrypto_routine_search_path.sql` | `20260912144208_p0_pgcrypto_routine_search_path` |

## 4. O que faltava de verdade — corrigido agora

**Self-service indisponível.** Medição em produção: `folhas_pagamento`, `folha_itens`,
`exames` e `desligamentos` só tinham policy de RH/gestor (`*_rh_manage`). O colaborador comum
não enxergava o próprio holerite (`HoleritesPage`), os próprios exames (`ExamesPage`) nem o
próprio desligamento. Corrigido por `20261214120000` (políticas `*_self_read` via
`colaboradores.user_id = auth.uid()`), aditivas — RH e gestor inalterados.

## 5. Obsoletas / histórico — não aplicar (17)

| Arquivo | Motivo (medido) |
| --- | --- |
| `20260509152204`, `20260509154818` | seeds de demonstração (empresa demo não existe em produção) |
| `20260720040000_fix_jornada_fk_ordering.sql` | exige `colaboradores.jornada_id`, coluna inexistente |
| `20260724001300_fix_audit_log_acao_constraint.sql` | check violado por linha real já gravada |
| `20260724110000_p3_057_v_login_anomalies.sql` | views `v_login_anomalies*` já existem (security definer) |
| `20260724130002`, `20260724130003` | placeholders de ledger, no-op por definição |
| `20260725120000_p4_071_compound_indexes.sql` | enum `status_colaborador` não tem `admissao` |
| `20260725130000_p5_077_passivo_trabalhista.sql` | objeto sem consumidor no app |
| `20260726110000_p2_037_consolidate_duplicates.sql` | consolidação já refletida no schema atual |
| `20260726120000_p4_068_connection_pooling.sql` | objeto sem consumidor no app |
| `20260730000000_seed_admissao_onboarding_desligamento_avaliacao.sql` | seed de demonstração |
| `20260815000000_p1_023_naming_pattern.sql` | rename já refletido; objetos sem consumidor |
| `20260817010000_p4_072_materialized_views_dashboards.sql` | enum `tipo_contrato` não tem `CLT` |
| `20260820000000_p0_fix_auditoria_rpc.sql` | RPCs `registrar_auditoria`/`listar_auditoria` já com as assinaturas novas |
| `20260821000000_p0_rls_dashboard_audit.sql` | 18 policies `*_tenant_select` já existem; reaplicar recriaria SELECT sem filtro de dono |
| `20261005020000_onboarding_modelo_b_convergencia.sql` | convergência já aplicada pelo modelo `tenant_*` |
| `20261012130000_rotinas_agendadas_falhando.sql` | `fn_atualizar_status_ferias_diario()` mudou de retorno |

> Nota sobre `20260821000000`: ela **seria** a candidata natural para o self-service, mas o
> `USING` dela libera SELECT para toda a empresa (e `empresa_id IS NULL`), o que exporia holerite
> e exame de um colega para outro. Por isso a correção real foi feita com escopo de dono.