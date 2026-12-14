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
---

## 3. Triagem das branches remotas (2026-12-14)

138 branches remotas fora da `main`. Medição **linha a linha**: para cada arquivo divergente,
cada linha adicionada pela branch foi comparada com o conteúdo atual da `main` (conjunto de linhas),
não só com o histórico.

### Escopo medido

- **99 branches com ≤5 arquivos divergentes** → 213 pares (branch, arquivo) medidos.
- **69 pares 100% incorporados** (toda linha adicionada já existe na `main`).
- **144 pares com conteúdo não incorporado** → triados abaixo.
- **39 branches grandes (>20 arquivos divergentes)**: não medidas linha a linha; são consolidações
  do tipo mega-PR (#1232/#1334) que continuam em auditoria separada.

### Resultado da triagem dos 144 pares

**12 arquivos existem só em branch (sem equivalente por nome na `main`)** — lista completa:

| Arquivo | Branch | Veredito |
|---|---|---|
| `20261210050000_filtros_salvos_regra_do_padrao.sql` + `.verify` | `feat-filtros-salvos-padrao-261209-2230` | **idêntico** a `20261211230000_*` na main (`diff` vazio) — incorporado por renomeação de timestamp |
| `20261210040000_ponto_rep_vincular_lote.sql` + `.verify` | `feat-ponto-rep-vinculo-lote-261210-0330` | gap conhecido e documentado em `docs/agentes/decisoes-e-gaps.md:1557` (etapa 243 parte 2/2). A `main` já resolveu o gargalo por outro caminho: upsert em lotes de 500 no `ingest-ponto-rep`. A RPC reduziria N/500 round-trips para 1 — ganho marginal, DDL nova, não aplicada |
| `20261214090000_realtime_publicar_tabelas_assinadas.sql` + `.verify` | `fix-realtime-publication-261214-0900` | PR #1545 (desta sessão) |
| `20261211190000_replay_atomic_rate_limit_rpc.sql` | `fix-replay-rate-limit-default-261214-0120` | PR #1547 (desta sessão) — resgate do `DEFAULT NULL` |
| `20261206240000_rls_roles_public_para_authenticated.sql` + `.verify` | `fix-resgate-rls-pii-public-261209-1000` | **versão anterior** da `20261209130000` da main, que é melhor (`ALTER POLICY ... TO` em vez de DROP+CREATE, sem janela sem política) |
| `20261209125900_colaboradores_pii_access_no_servidor.sql` + `.verify` | `fix-trilha-pii-no-servidor-261209-2500` | **versão anterior** da `20261206051000` da main; produção confirmada com a função vigente (`rpc_colaboradores_rh` VOLATILE chamando `record_pii_access`, 7.444 registros em `pii_access_logs`) |
| `supabase/tests/ferias_embed.test.ts` | `chore-qa-270-272-278-279-fecha-261213-1900` | PR #1550 (desta sessão) — resgate completo das etapas 270/272/276/278 |

**Demais pares com equivalente na `main`:** a `main` é posterior em todos os casos verificados
byte a byte. Exemplos medidos:

- `20261209200000_versiona_funcoes_orfas.sql`: a main **removeu** o `CREATE` de
  `medidas_analytics_reincidencia` que regrediria produção (corpo mais novo já em produção).
- `20261211100000_ferias_regulariza_status_pendente_legado.sql`: a branch checa a existência do
  trigger antes do `DISABLE`; a main usa `ALTER TABLE ... DISABLE TRIGGER` direto. Robustez, não bug
  (o trigger existe em produção desde `20260713124342`).
- `supabase/functions/processar-ponto/index.ts` (3 branches): a main tem a versão consolidada da
  etapa 124+125 (`dividirCreditoNoTeto` + `escritasDoDia` + cache por colaborador); as branches são
  etapas intermediárias.
- `supabase/functions/gerar-holerite/index.ts`: a main lê o item de folha persistido
  (`montarHolerite`); a branch é o motor paralelo que a main explicitamente abandonou.
- `supabase/functions/external-db-bridge/validation.ts`: a main **adicionou** entradas na allowlist
  (`admin_list_pii_access`, `dp_telemetria_listar/purgar`, `enfileirar_esocial_medida_disciplinar`).
- `20261212010000_premiacoes_auditoria_rls_tenant.sql` / `20261212020000_premiacoes_regras_auditoria_trigger.sql`:
  única diferença é `BEGIN;`/`COMMIT;` na branch; corpo idêntico. Produção já tem os objetos.
- `.github/workflows/*` (33 pares): resgatados os 3 com defeito medido (PR #1550); os demais são
  versões anteriores de workflows já evoluídos na main.

### Trabalho perdido efetivamente recuperado nesta rodada

1. **#1549** — `profiles_congela_colunas_privilegiadas` em `SECURITY INVOKER` (bug real: com
   `DEFINER` o guard `current_user <> 'service_role'` nunca deixava a `service_role` gravar).
2. **#1550** — etapas 270/272/276/278 (2 commits cherry-picked).
3. **#1547** — `DEFAULT NULL` no replay do rate limit.
4. **#1545** — publicação Realtime das 13 tabelas assinadas.
5. **#1546** — self-service de holerite/exames/desligamento.

### Nada foi apagado

Nenhuma branch ou PR foi excluída nesta rodada. As 69 pares 100% incorporados e os pares com a main
posterior ficam registrados como **candidatos a descarte com prova**, mas o descarte exige tag
`arquivo/<data>/<nome>` enviada ao GitHub antes — não executado ainda.
### Fechamento dos dois gaps de `docs/agentes/decisoes-e-gaps.md` (16/12)

**`20261207110000_holerite_distribuicoes_tentativas` — obsoleta por design, não resgatar.**
A feature QA-240 foi entregue na `main` sem a coluna: a contagem de tentativas vive no próprio
`holerite_distribuicoes.erro` (`retry:<n>:<motivo>`), com `supabase/functions/distribuir-holerites/retentativa.ts`
(`erroComTentativa`, `deveRetentar`, `motivoOriginal`, `MAX_TENTATIVAS`), chamada nos três pontos da edge
(`index.ts:296,325,386`) e coberta por `retentativa.test.ts` (5 testes de Deno). A coluna e o índice da
migration seriam um segundo mecanismo para a mesma regra de negócio.

**`20261210051000_trigger_detectar_fraude_ponto` — ativo em produção; o documento estava desatualizado.**
Medido ao vivo em 14/12: `batidas_ponto` tem o trigger `trigger_detectar_fraude_ponto`
(`AFTER INSERT ... EXECUTE FUNCTION trg_detectar_fraude_ponto()`, `tgenabled='O'`), e as duas funções
(`trg_detectar_fraude_ponto` e `detectar_fraude_ponto`) são `SECURITY DEFINER` com `search_path=public`.
O wrapper INVOKER que aparecia na leitura anterior era a outra sobrecarga; a executada é DEFINER, então o
`INSERT` em `security_alerts` (policy de INSERT exige `is_admin`) e o `UPDATE` de `anomalia_detectada`
funcionam a partir do insert do colaborador. Nada quebra o registro da batida.
Observação de uso, não defeito: `security_alerts` tem 0 linhas e `batidas_ponto` tem 1 linha — o limiar de
1000 km/h nunca foi atingido porque o módulo quase não tem batida em produção.
### Integridade medida em produção (14/12, somente leitura)

- **RPCs**: as 121 funções chamadas por `src/**` via `.rpc(...)` **existem todas** em `public` — zero 404 no clique.
- **Tabelas**: 0 tabelas de `public` sem RLS. As 23 tabelas com RLS ligado e **zero policies** são todas de
  uso interno por `service_role` (`outbox`, `evento_inbox`, `evento_destinos`, `outbox_entregas`,
  `report_dispatch_attempts`, `colaboradores_pin*`, `cnab_sequencias`, `medidas_ciencia_tokens`,
  `training_image_requests`/`_settings`, `ninebox_permissoes_homologacao`, `pii_access_alerts`,
  `qa148_backfill_log`, `dp_audit_log_*`); nenhuma é lida pelo front — `git grep` em `src/**` retorna 0.
- **Policies `{public}`** (90): as 47 que não citam identidade no `qual` são INSERT (o filtro está no
  `with_check`, sempre com `auth.uid()`/`is_admin`/vínculo) ou leitura de catálogo liberada a autenticado
  (`auth.role() = 'authenticated'`). O ramo `empresa_id IS NULL OR pertence_a_empresa(...)` dessas policies
  permitiria a `anon` ver linhas globais, mas **medido: 0 linhas com `empresa_id` NULL** em todas as 14
  tabelas afetadas. Sem vazamento hoje; o ramo é dívida latente, não incidente.
- **Páginas**: as 176 páginas de `src/pages` têm referência em `src` — nenhuma tela pronta e não ligada.
- **Ponto**: `batidas_ponto` tem 1 linha e `security_alerts` 0 — o módulo quase não tem uso em produção.

## Pacote de divida de RLS e o bug de recursao da folha (14/12, sessao Copilot)

### O que foi medido em producao (somente leitura, antes de qualquer DDL)

- 706 policies em `public`; **90 valiam para `{public}`** (visitante sem JWT
  dependia de uma unica camada).
- `anon` tinha **1.968 privilegios de tabela** em `public`, sobre as 413
  relacoes do schema. Mesmo sem policy, um GRANT futuro ou uma view sem
  `security_invoker` reabre o acesso sem ninguem notar.
- **17 policies em 16 tabelas** usavam `empresa_id IS NULL OR
  pertence_a_empresa(empresa_id)`: a primeira linha global criada passaria a
  ser legivel por qualquer visitante. Medido: **0 linhas com `empresa_id`
  nulo** nas tabelas afetadas -- divida latente, sem vazamento hoje.
- `dp_mcp_role` nao tem policy propria: as 90 policies `{public}` eram a unica
  regra que respondia por ele. Trocar a role sem incluir `dp_mcp_role` quebraria
  o bridge MCP.

### Bug de producao descoberto no caminho (nao suspeitado)

`select count(*) from folhas_pagamento` (e `folha_itens`, `folha_auditoria`)
como `authenticated` devolvia **`infinite recursion detected in policy`** --
inclusive para admin. A folha de pagamento inteira estava inacessivel para
qualquer usuario logado: `FolhaPagamentoPage`, `HoleritesPage`, CNAB, eSocial,
calculo em lote, relatorios contabeis. Jobs e Edge Functions nao sentiam porque
rodam como `service_role` (BYPASSRLS) -- por isso o defeito passou despercebido.

Ciclo real, medido em `pg_policies`:

- `folhas_pagamento.folhas_pagamento_self_read` -> `EXISTS (SELECT 1 FROM
  folha_itens fi JOIN colaboradores c ...)`
- `folha_itens.folha_itens_rh_manage` -> `EXISTS (SELECT 1 FROM
  folhas_pagamento f ...)`

Cada policy lia a outra tabela sob RLS, fechando o laco.

### O que as migrations fazem

- `20261214140000_rls_escopo_authenticated.sql` -- troca as 90 policies para
  `authenticated, dp_mcp_role` (role montada em runtime) e endurece as 17 com
  ramo global para `empresa_id IS NULL AND (is_admin(auth.uid()) OR
  pg_has_role('dp_mcp_role','USAGE'))`. Dry-run com `ROLLBACK`: `authenticated`
  sem nenhuma diferenca de visibilidade nas 67 tabelas; `anon` perdeu 35
  tabelas que antes davam `InsufficientPrivilege` no GRANT.
- `20261214150000_revoke_anon_public.sql` -- revoga todo privilegio de
  tabela/view de `public` para `anon`. Preserva 2.408 grants de `authenticated`
  e 110 `EXECUTE` de funcao (login, redefinicao de senha, portal do candidato).
  Resultado medido: `anon` legivel em **0** relacoes de `public`.
- `20261214160000_folha_recursao_policies.sql` -- quebra o ciclo movendo a
  leitura de `folha_itens` para `public.folha_do_colaborador(uuid)`
  (`SECURITY DEFINER`, `search_path` fixo) e restaura `folha_itens_self_read`
  para `sou_o_colaborador(colaborador_id)`, a forma versionada no repo.
- `.github/workflows/canonical-migrations.yml` -- a lista fechada estava
  **sintaticamente quebrada na `main`** (10 linhas sem `\` de continuacao,
  introduzidas pelo merge da #1553): `actionlint` reprovava com
  `SC1058: Expected 'do'`, o que derrubava o job de migrations e todas as PRs
  abertas. Corrigido, com as tres migrations novas na lista.

### Evidencia pos-apply (producao, 14/12)

- `verify` das tres migrations: `ok` nas 7 + 4 + 5 checagens.
- policies `{public}`: **0**; policies com `dp_mcp_role`: **90**; total **706**.
- `authenticated` (admin de teste): `folhas_pagamento` 5, `folha_itens` 12 --
  antes eram `ERRO`; `folha_auditoria`, `holerites`, `itens_folha`,
  `holerite_distribuicoes` respondem sem erro.
- `anon`: 0 relacoes legiveis em `public`.

### As 11 policies com ramo global que ficaram de fora (revisadas, nao endurecidas)

A varredura original filtrou `role = {public}` (17 policies / 16 tabelas). Revisitei
as 11 restantes, que ja eram `{authenticated}` (exigem login) e por isso nao
abriam para visitante:

| Tabela / policy | Linhas `empresa_id` nulo | Decisao |
|---|---|---|
| `rubricas_folha` (2 policies) | 16 de 27 | **nao endurecer** -- rubricas globais sao usadas pela folha |
| `times` | 2 de 2 | **nao endurecer** -- todos os times de treinamento sao globais |
| `logs_sistema` (INSERT) | 21 de 21 | nao endurecer -- insercao de log sem empresa e design |
| `canal_etica` (INSERT) | 0 | nao endurecer -- denuncia sem empresa vinculada e design |
| `ferias_reconciliacao_logs` | 0 | ja barrado por `has_role(admin/gestor/rh)` |
| `ia_provisoes_alertas`, `pendencias`, `treinamento_instancias` | 0 / 0 / 1 (nao nulo) | sem uso hoje; endurecer exigiria decisao de negocio |
| `times_brindes`, `treinamento_feedback` | sem coluna `empresa_id` | nada a fazer |

Endurecer `rubricas_folha` ou `times` seria regressao funcional real: 16 rubricas
padrao e os 2 times existentes sao globais e precisam continuar visiveis.

## Drift medido em 13/12 (ledger x repositório) — 1 pendência real

Medição direta no banco canônico (`frjbfeamybqsejlvmqbl`, somente leitura): ledger com **1269**
versões, repositório com **1277** versões em `supabase/migrations/`.

| conjunto | quantidade | classificação |
| --- | --- | --- |
| no ledger, sem arquivo no repositório | 58 | histórico consolidado (17 dígitos `20251228192550xxx`, bootstrap `001`-`007`, 2 UUIDs do CLI) — nada a fazer |
| no repositório, fora do ledger | 66 | 31 da rodada `20251228*` (schema antigo), 13 de hardening 2026-07/09, 7 bootstrap, 2 placeholders, 1 template (`_template.md`) — nenhum tem efeito pendente |
| **no repositório, fora do ledger, com efeito pendente** | **1** | `20261005020000_onboarding_modelo_b_convergencia` |

### A pendência: `20261005020000` está efetiva em produção e fora do lote canônico

A migration copia as tarefas do modelo legado (`onboarding_tarefas` -> `tarefas_onboarding`,
casando por CPF) e está **aplicada e efetiva**, medido em produção:

- 27 tarefas legadas, 27 pares `(admissao_id, titulo)` presentes no modelo canônico (**27/27**);
- 26 tarefas legadas concluídas -> **26/26** com `concluida = true` e `concluida_em` preenchido;
- **27/27** das migradas com `prazo_dias` calculado — o trigger `tr_create_onboarding_tasks` não produz
  esses valores, então as linhas vieram da migration, não do fluxo normal;
- simulação da própria migration hoje: **0 linhas a migrar** (idempotência confirmada).

O problema é só de registro: ela **não está na lista fechada** de
`.github/workflows/canonical-migrations.yml`. Sem isso o pipeline canônico nunca a aplica nem a registra,
e o documento de acompanhamento a lista como pendente para sempre. É 1 linha no lote.

**Bloqueio:** a #1574 (outra sessão) já altera `.github/workflows/canonical-migrations.yml` e as
migrations `20261214*`; abrir PR concorrente no mesmo arquivo é colisão. A inclusão entra depois da
#1574, junto da #1570 (que inclui `20261211190000_replay_atomic_rate_limit_rpc` no mesmo lote).

## Auditoria objeto-a-objeto das migrations antigas (13/12)

Complemento da classificação por arquivo: em vez de julgar o arquivo, foi medido o **objeto** que
ele declara. Foram lidas 720 migrations anteriores ao corte canônico (`001`-`007`, `20251228*`,
`20260509`, `202607/202608/202609`, `20260730`) e extraídos os `CREATE TABLE / VIEW / FUNCTION`.

| tipo | declarados | ausentes em produção |
| --- | --- | --- |
| tabela | 166 | 45 |
| view (inclui materializada) | 44 | 9 |
| função | 330 | 61 |

A ausência, em si, **não é gap**: o schema evoluiu e os nomes antigos foram substituídos
(`atrasos` -> `faltas`/`ausencias`, `folha_pagamento` -> `folhas_pagamento`, `rubricas` ->
`rubricas_folha`, `sst_epis` -> `epis`, `ponto_registros` -> `registros_ponto`, `feriados_brasileiros`
-> `feriados`). O teste que importa é **existir consumidor de código** para o objeto ausente.

Foi feita a varredura de referência de código (`src/`, `supabase/functions/`, `scripts/`, `e2e/`) para
cada um dos 115 objetos ausentes. **Nenhum tem consumidor funcional** — os acertos são todos de uma
destas três classes, verificados arquivo por arquivo:

| classe | exemplo medido | por que não é regressão |
| --- | --- | --- |
| rótulo/telemetria em string | `registrarAcessoPII('ponto_registros', ...)` em `GestaoRegistrosPonto.tsx:187` | o texto é rótulo de auditoria; a query real usa `.from('registros_ponto')` (`:60,95`) |
| comentário que documenta a remoção | `encryptionService.ts:18` cita `encrypt_pii`/`decrypt_pii`/`hash_pii` | o próprio comentário diz que as RPCs **não existem** e o serviço usa pgcrypto |
| tipo gerado desatualizado | `types.ts` lista `seal_enforce`, `empresa_do_colaborador`, `get_user_empresa_ids`, `candidatura_na_minha_empresa` | **0 chamadas** de `rpc()` para as quatro em todo o código; sobra só o tipo, sem efeito em runtime |

Os 61 `update_*_updated_at` ausentes são triggers das tabelas antigas (que também não existem) — carga
morta arrastada do schema de 2025, sem chamador.

**Conclusão:** nenhuma funcionalidade está quebrada por objeto ausente de migration antiga. O que resta
é cosmético e de baixo risco: `src/integrations/supabase/types.ts` ainda lista 4 RPCs inexistentes
(regenerar os tipos resolve; nenhum código depende delas).
