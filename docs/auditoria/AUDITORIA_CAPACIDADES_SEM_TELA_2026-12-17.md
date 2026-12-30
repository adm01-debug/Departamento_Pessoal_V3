# Auditoria: capacidades do banco canônico sem tela — 2026-12-17

Varredura de **toda** função executável pela API (`anon`/`authenticated`) e de **toda** view com grant
para `authenticated` no canônico `frjbfeamybqsejlvmqbl`, cruzada com `src/`, `supabase/functions/` e
`e2e/`. Objetivo: achar capacidade de back-end sem tela e fechar cada lacuna, ou registrar por que ela
**não deve** virar tela.

Todas as medidas abaixo foram lidas ao vivo (read-only) em 2026-12-17. Números de linha são do commit
`98107fb` da `main`.

## Resumo

- **264** funções com `EXECUTE` para `anon`/`authenticated` (de 482 em `public`); **29** sem nenhuma
  citação no repositório.
- **58** views + **10** materializadas; **16** com grant para `authenticated` e sem chamador.
- **10 PRs** abertas nesta varredura (#1678, #1679, #1681, #1683, #1684, #1685, #1686, #1689, #1690, #1691
  — ver tabela).
- **2 bugs de produção** encontrados e corrigidos: `medida_verificar_ciencia_hash` falhava em 100% das
  chamadas e `verificar_divergencias_folha` lia uma coluna inexistente (por isso o gatilho do alerta de
  folha estava desligado).
- **5 capacidades deliberadamente sem tela**, cada uma com a medida que justifica a decisão.

## O que virou tela

| PR    | Capacidade                               | Evidência da lacuna                                                                                                          |
| ----- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| #1678 | `v_ferias_alertas_criticos`              | 12 colaboradores em `DOBRA_VENCIDA` (até **-855 dias**) + 1 `DOBRA_IMINENTE_30`, sem nenhuma tela                            |
| #1679 | `v_ferias_adiant13_elegibilidade`        | botão do adiantamento do 13º só checava 2 condições das 4 da RPC                                                             |
| #1681 | `medida_verificar_ciencia_hash`          | **42703** em toda chamada: a função lê `mct.hash_comprovante`, coluna que não existe (o hash é gravado em `assinatura_hash`) |
| #1683 | `sec_verify_seals_admin`                 | 10 linhas seladas em 14 tabelas probatórias, 0 divergências — invisível                                                      |
| #1684 | `get_audit_trail_by_user`                | "tudo o que esta conta fez" não tinha tela; a view une 2 tabelas de log (1.322 linhas = 625 fatos)                           |
| #1685 | `v_system_health`                        | 413/413 tabelas com RLS, 45.605 eventos, último em 2026-12-16 23:40 — nenhum painel                                          |
| #1686 | `run_rls_tests`                          | `EXECUTE` para **PUBLIC/anon** numa função que levanta **42883** em toda chamada                                             |
| #1689 | `verificar_divergencias_folha`           | gatilho `tgenabled = 'D'` e função lendo `NEW.colaborador_id` (**42703**): o alerta nunca funcionou                          |
| #1690 | `consumir_pendencias_medida_no_holerite` | desconto disciplinar enfileirado pelo banco e sem nenhum consumidor: nunca chegava ao holerite                               |

## O que NÃO virou tela, e por quê

### 1. `get_colaborador_banco_horas` — devolveria 0 para todo mundo

Soma `horas_extras - horas_falta` de `registros_ponto`. Medido:

```
select horas_extras::text, horas_falta::text, count(*) from registros_ponto group by 1,2;
 00:00:00 | 00:00:00 | 121        <- 121 de 121 linhas
```

Nenhum gatilho em `registros_ponto` calcula essas colunas (7 gatilhos: auditoria, hash, versão,
`updated_at`, bloqueio de aprovação, empresa) e nenhum código do repositório as escreve fora de teste.
O saldo real vive em `banco_horas` (25 movimentos, 12 pessoas, 1,5 h a 7 h) e `/banco-horas` já o
mostra certo. Dar tela à RPC publicaria **0 h** ao lado do número correto.

> **Lacuna de verdade:** o saldo diário de ponto não é calculado. Virar gatilho é regra de negócio +
> DDL em produção = decisão do dono.

### 2. `get_audit_trail_by_entity` — redundante e mais pobre

A aba Histórico do colaborador já lê a trilha do registro por `get_audit_trail`
(`src/hooks/useHistoricoColaborador.ts:226`), que devolve `user_email`, `user_nome` e
`campos_alterados` e não é restrita a admin. A `_by_entity` devolve 6 colunas e exige admin.

### 3. `vw_matriz_nine_box` — contradiz o motor aprovado

A view faz `avg(performance)` / `avg(potencial)` sobre **todos** os feedbacks concluídos. O front
consolida pelo motor `motorAvaliacao360.consolidar360`, que escolhe **um representante por categoria**
(gestor, pares, auto, subordinados), aplica elegibilidade e lê a versão do banco
(`vw_feedbacks_360_versao`). Dar tela à view mostraria um segundo nine box, diferente do aprovado.

### 4. `contas_bancarias_decrypted` / `decrypt_dados_bancarios_tenant` — dado bancário em claro

View de conta bancária descriptografada. Não tem tela **por segurança**, não por esquecimento.

### 5. Views sem conteúdo (6) e passa-direto (1)

`v_alertas_timeout`, `vw_metricas_fila`, `v_idempotency_metrics`, `dp_data_catalog_public`,
`dp_audit_log_rh`, `vw_passivo_trabalhista_consolidado`: **0 linhas**. `v_audit_legacy` é
`SELECT * FROM audit_log_unified` — passa-direto do que `get_audit_trail` já lê.
`vw_espelho_ponto_mensal` é `min(entrada)/max(saida)/count` por dia: agregado mais pobre do que as
telas de ponto já mostram.

## Classificação das 29 funções órfãs

| grupo                                        | qtd | exemplos                                                                                                                                                                                                                                       |
| -------------------------------------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Viraram tela / decisão nesta varredura       | 6   | ver tabelas acima                                                                                                                                                                                                                              |
| Funções de **gatilho** (`RETURNS trigger`)   | 7   | `agendar_limpeza_pos_desligamento`, `asos_validar_restricoes`, `calcular_provisao_mensal`, `calcular_total_provisao`, `registrar_auditoria_sst`, `gerar_relatorio_conformidade_ponto`, `verificar_divergencias_folha`                          |
| Usadas por outras funções, policies ou views | 8   | `get_user_empresas` (**22 funções + 225 policies**), `versao_avaliacao_feedback` (3+1), `gerar_rubricas_ferias` (2), `deadline_legal_pagamento_ferias` (1 view), `decrypt_dados_bancarios_tenant` (1 view)                                     |
| Duplicata legada de uma versão em uso        | 3   | `calcular_dias_ferias` (vs `calcular_dias_direito_ferias`), `contrato_verificar_autenticidade` (vs `_v2`, essa usada), `get_user_default_empresa` (o setter `set_own_default_empresa` é usado)                                                 |
| Equivalente já existe no front               | 3   | `get_my_permissions` (devolve o papel DUAS vezes: `ur.role::text` em `permissao` e em `papel`; `usePermissions` lê a tabela `permissions`), `get_user_tenants` (uuid cru; o seletor de empresa já lista com nome), `colaborador_id_do_usuario` |
| Lacuna latente, **sem dado em produção**     | 2   | ver abaixo                                                                                                                                                                                                                                     |

## Achados: o que foi fechado aqui e o que depende do dono

### A. Gatilho de divergência da folha está DESLIGADO

```
trigger_alerta_divergencia em folhas_pagamento -> tgenabled = 'D'
folhas_pagamento: 4 linhas, 0 com alerta_calculo
```

`verificar_divergencias_folha` carimbaria `alerta_calculo = {tipo: VARIACAO_SALARIAL_ALTA, ...}` quando
os proventos variam mais de 30% contra a média dos 3 meses fechados anteriores. Está desligado, e
nenhuma tela lê `alerta_calculo`.

**Fechado na PR #1689**, depois de medir a causa: a função lê `NEW.colaborador_id`, coluna que
`folhas_pagamento` não tem (**42703**). Como é gatilho `BEFORE` sem `EXCEPTION`, religar sem corrigir
derrubaria todo cálculo de folha — é por isso que está desligado. A PR corrige a função (comparação de
proventos **por colaborador**, filtro de empresa e tipo, base de 3 competências de fato, guarda de
divisão por zero, bloco `EXCEPTION`), religa o gatilho e exibe `alerta_calculo` em "Audit Smart
Validation". Fica aberta para o dono: carrega DDL em produção.

### B. Desconto de suspensão disciplinar nunca chega ao holerite

`consumir_pendencias_medida_no_holerite(p_holerite_id, p_colaborador_id, p_competencia)` transforma
pendências `lancamento_folha_pendente` em `lancamentos_folha` ("Desconto por Suspensão Disciplinar") e
marca como aplicado. **Ninguém a chama**: nem o front, nem edge function, nem outra função do banco,
nem gatilho. O elo anterior (`aplicar_medida_folha_ponto`, que CRIA a pendência) está integrado ponta a
ponta (`src/services/medidasDisciplinaresService.ts:244`).

**Fechado na PR #1690**: card em `/holerites` lista a fila da competência, cruza com o holerite da
folha **mensal** e chama a RPC; sem holerite calculado ou sem papel de RH mostra o motivo em vez de um
botão morto. Hoje sem efeito visível porque não há dados: `medidas_disciplinares_integracao` tem **0
linhas** e `holerites` tem **0 linhas** (contra 12 em `folha_itens`) — o gatilho-espelho
`trg_sync_holerite_folha_item` está ativo, mas os 12 itens são anteriores a ele. Falta um backfill
(`INSERT ... ON CONFLICT DO NOTHING`): DML em produção, decisão do dono.

### C-bis. `holerites` vazia: 12 itens de folha sem demonstrativo

```
folha_itens = 12  |  holerites = 0
trg_sync_holerite_folha_item -> tgenabled = 'O' (ativo)
```

Os 12 itens são da folha 2026-07 (`calculada`) e são **anteriores** ao gatilho-espelho de
`20261012120000`; o gatilho só dispara em INSERT/DELETE/UPDATE das colunas de valor, então nunca os
espelhou. Sem a linha em `holerites`, o Portal do Colaborador não mostra o demonstrativo e nada pode ser
preso ao holerite pela FK `lancamentos_folha.holerite_id`. **Fechado na PR #1691** (backfill com o mesmo
recorte e o mesmo mapeamento do gatilho, `ON CONFLICT DO NOTHING`), aberta para o dono: escrita em
produção.

### C. Pipeline do relógio REP nunca ingeriu nada

`ponto_rep_dias`: **0 linhas**. Por isso `reprocessar_ponto_relogio(_inicio, _fim, _empresa_id)` (que
zera `processado_em` para reprocessar) não ganhou botão: ele responderia "0 dias" sempre. A lacuna é a
ingestão (`ingest-ponto-rep`), não a tela.

### D. `types.ts` atrás do banco

Existem no banco e faltam em `src/integrations/supabase/types.ts`: `reprocessar_ponto_relogio`,
`folha_do_colaborador`, `get_my_permissions`, `get_user_tenants`. **Não regeramos** o arquivo: três PRs
abertas (#1648, #1661, #1662) já o alteram (regra 3 do Fluxo Git), e como nenhuma dessas quatro vai
ganhar chamador agora, acrescentar tipo sem uso seria código morto (regra da seção 3). Quando aquelas
PRs entrarem, vale um `npm run` de regeração numa branch própria.

## Segunda passagem: revalidação do método (17/12/2026)

A primeira passagem classificou `folha-metrics` errado. Isso obrigou a refazer a varredura com um teste
de uso que cobre **todas** as formas de um objeto ser usado no Postgres, não só `pg_proc.prosrc`:

| Fonte de uso verificada     | Como                                                            |
| --------------------------- | --------------------------------------------------------------- |
| gatilho                     | `pg_trigger.tgfoid`, ignorando `tgisinternal`                   |
| view / materialized view    | `pg_views.definition` / `pg_matviews.definition`                |
| política de RLS             | `pg_policies.qual` + `pg_policies.with_check`                   |
| job agendado                | `cron.job.command` (37 jobs)                                    |
| outra função                | `pg_proc.prosrc` de toda função de `public`                     |
| constraint, default, índice | `pg_get_constraintdef`, `pg_get_expr(adbin)`, `pg_get_indexdef` |
| código do repositório       | grep em `src/`, `supabase/functions/`, `e2e/`, `scripts/`       |

Duas lacunas do método original apareceram:

1. **Função usada só por view.** `deadline_legal_pagamento_ferias` (CLT Art. 145: pagamento até 2 dias
   úteis antes do início) é chamada por `v_ferias_alerta_pagamento_d2`, que alimenta
   `useAlertasPagamentoD2` → `FeriasAlertasPagamentoCard`. Tem tela. O mesmo vale para
   `decrypt_dados_bancarios_tenant` (view `contas_bancarias_decrypted`).
2. **Função usada só por cron.** `cleanup_security_logs()` é o corpo do job
   `cleanup-security-logs-daily`. Não é órfã.

### Resultado final da revalidação

Dos 187 nomes de função executáveis por `anon`/`authenticated`, 49 não aparecem no código do
repositório. Classificados pelo uso real no banco:

- **25** são rotinas de gatilho com gatilho ativo (hash de ponto, provisão, transições de status,
  `updated_at`, guardas de imutabilidade) — não são lacuna de tela;
- **9** são auxiliares chamadas por outras funções (`_is_admin_bypass` em 9 delas, `eh_dia_util_br`,
  `distancia_haversine`, ...);
- **2** são chamadas por view e **1** por cron (acima);
- **12** não têm nenhum uso no banco. Destas, **3 ganharam tela nesta varredura** (#1683, #1684, #1690),
  **5 têm decisão registrada neste laudo** (`get_audit_trail_by_entity`, `get_colaborador_banco_horas`,
  `get_my_permissions`, `get_user_tenants`, `reprocessar_ponto_relogio`) e **4 são objetos mortos sem
  capacidade de negócio por trás**:
  - `colaborador_id_do_usuario()` — auxiliar superada por `sou_o_colaborador`/`colaborador_id`;
  - `dp_soft_delete_trigger()` — rotina de gatilho com **zero** gatilhos ligados;
  - `dp_table_template()` — andaime de desenvolvimento;
  - `contrato_token_evento_registrar(...)` — registra evento de token de assinatura de contrato;
    `contrato_assinatura_tokens` e `contrato_token_eventos` têm **0 linhas**, ou seja, nenhum token foi
    emitido até hoje. Não é lacuna de tela: é fiação de auditoria servidor-a-servidor, a ser ligada
    quando o fluxo de assinatura por token entrar em uso.

Conclusão medida: **toda função executável pela API que representa capacidade de negócio tem tela ou tem
motivo registrado para não ter.** O que falta não é tela — é merge das PRs e `apply` das migrations.

## Edge functions sem chamador no repositório (7)

`calendario-api`, `colaboradores-api`, `disparo-webhooks`, `eventos-despachante`, `eventos-inbox`,
`ingest-ponto-rep`, `metrics`. Todas com `verify_jwt = false` no `config.toml` e citadas por migrations,
não pelo front: são endpoints de integração servidor-a-servidor (API externa, webhook, ingestão de
relógio, métricas). Não são lacuna de tela. (`disparo-webhooks` aparece em
`src/services/integracaoService.ts:76`, mas só num comentário.)

### Correção desta auditoria: `folha-metrics` TEM tela

A primeira passagem contou `folha-metrics` como órfã por não ter entrada no `config.toml`. Está errado:
ela é consumida por `MetricasFolhaDashboard`, renderizado em `src/pages/FolhaCompliancePage.tsx:158`, via
`supabase.functions.invoke` — que envia o JWT do usuário. Logo o `verify_jwt = true` que vale por padrão,
na ausência de entrada no `config.toml`, é o comportamento correto, e não há nada a mudar.

## Terceira passagem: a tela não bastava — o contrato da bridge (17/12/2026)

A CI reprovou **7 das 8 PRs de front-end** desta varredura no check obrigatório
`Config de segurança (E-077, estático)`, com a mesma mensagem:

```
BRIDGE_FRONTEND_CONTRACT_FAIL (1)
- Relação fora do TABLE_ALLOWLIST da bridge (403 TABLE_NOT_CATALOGED em runtime): ...
- RPC de produção fora da allowlist: ...
```

Causa: a `external-db-bridge` é **deny-by-default**. Toda view nova lida pelo front precisa entrar em
`TABLE_ALLOWLIST` (`tableCatalog.ts`) e toda RPC nova em `RPC_ALLOWLIST` (`validation.ts`) — mais
`PUBLIC_RPCS` (`access.ts`) quando a chamada acontece sem sessão. Sem a entrada, a tela monta, consulta e
recebe **403** em produção: é a diferença entre "componente renderizado" e "funcionalidade integrada ponta
a ponta".

| PR    | Entrada que faltava                      | Onde                          |
| ----- | ---------------------------------------- | ----------------------------- |
| #1678 | `v_ferias_alertas_criticos`              | `tableCatalog.ts`             |
| #1679 | `v_ferias_adiant13_elegibilidade`        | `tableCatalog.ts`             |
| #1681 | `medida_verificar_ciencia_hash`          | `validation.ts` + `access.ts` |
| #1683 | `sec_verify_seals_admin`                 | `validation.ts`               |
| #1684 | `get_audit_trail_by_user`                | `validation.ts`               |
| #1685 | `v_system_health`                        | `tableCatalog.ts`             |
| #1690 | `consumir_pendencias_medida_no_holerite` | `validation.ts`               |

Nenhuma entrada afrouxa controle. Medido no canônico em 17/12/2026: as três views têm
`security_invoker = true` e `SELECT` só para `authenticated` — o recorte por `empresa_id` continua vindo da
policy das tabelas de origem, aplicada a quem chama. As quatro RPCs são `SECURITY DEFINER` com autorização
no próprio corpo e `EXECUTE` só para `authenticated` (`medida_verificar_ciencia_hash` também para `anon`,
por ser a verificação pública por hash). A bridge executa sempre com o JWT do chamador, nunca com
`service_role`.

**Consequência de governança:** `/supabase/functions/external-db-bridge/` é caminho de code owner
(`.github/CODEOWNERS`) e o ruleset de `main` exige `require_code_owner_review: true`. Logo **as 7 PRs
passam a depender da revisão do dono**, não só da CI — toda tela que estreia uma view ou uma RPC
necessariamente toca esse caminho. Não há atalho, e não deveria haver.

**Lição para a próxima tela:** antes de abrir PR que lê view nova ou chama RPC nova, rodar
`node scripts/audit-bridge-frontend-contract.mjs`. Ele reprova localmente em segundos o que a CI reprova
em ~20 jobs.

## Quarta passagem: views e materialized views (17/12/2026)

Varredura das 68 views e materialized views de `public` contra `src/`, `supabase/functions/`, `e2e/` e
`scripts/` (ignorando `types.ts`, `tableColumns.ts` e `tableCatalog.ts`, que citam nome sem consumir):
**28 sem nenhum chamador no repositório**. A maioria é diagnóstico de infra (`v_slow_queries_top50`,
`v_telemetry_last_hour`, `dp_audit_log_rh`) ou está encadeada no banco. Duas exceções pesam, e as duas são
**defeito, não falta de tela**.

### A. O cron `refresh-dashboard-mvs-daily` atualiza duas matviews que não existem

`refresh_dashboard_mvs()` dá `REFRESH MATERIALIZED VIEW CONCURRENTLY` em `mv_status_change_daily` e
`mv_anomalies_hourly`. Medido: **nenhuma das duas existe em schema nenhum** do canônico
(`select count(*) from pg_class where relname in (...)` → 0 e 0). Cada `REFRESH` está dentro de um
`EXCEPTION WHEN OTHERS` que acumula o erro num `jsonb` devolvido pela função — e o job roda via
`SELECT public.refresh_dashboard_mvs()`, que descarta o retorno. Ou seja: todo dia às 05:00 o job termina
com `refreshed: 0` e dois erros, e **ninguém vê**. A view `v_dashboard_refresh_status`, que existe
exatamente para relatar isso, também não tem chamador.

### B. A cadeia do passivo trabalhista nunca pôde ser atualizada — e a consolidação conta duplicado

Medições no canônico:

| Fato                                     | Medido                                                                                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Matviews nunca populadas em `public`     | **4**: `mv_saldo_ferias`, `mv_provisao_13`, `mv_fgts_passivo`, `mv_passivo_trabalhista`                                                                            |
| Leitura de matview não populada          | `select count(*) from public.mv_fgts_passivo` → **`55000 ... has not been populated`** (erro, não "zero linhas")                                                   |
| Rotina oficial de refresh                | `refresh_passivo_trabalhista()` usa **só** `REFRESH ... CONCURRENTLY`, que o Postgres recusa em matview não populada → nunca conseguiu dar a primeira carga        |
| Job de cron que a chame                  | **0** (`select count(*) from cron.job where command like '%refresh_passivo_trabalhista%'`)                                                                         |
| Índice único em `mv_passivo_trabalhista` | **nenhum** (só `idx_mv_passivo_empresa` e `idx_mv_passivo_colab`, ambos não-únicos) → `CONCURRENTLY` nessa matview falha **mesmo depois** de populada              |
| Fan-out da consolidação                  | `mv_passivo_trabalhista` faz `LEFT JOIN mv_saldo_ferias ON (colaborador_id)`, e `mv_saldo_ferias` é única por **`ferias_id`** (um registro por período aquisitivo) |
| Impacto hoje                             | 13 colaboradores com férias, **1 com 3 períodos**, 15 linhas → esse colaborador entraria **3 vezes**, com FGTS, 13º e INSS patronal somados em cada linha          |

Ou seja, `total_passivo` por empresa sairia inflado assim que a cadeia fosse populada. **Por isso nada foi
aplicado nesta passagem:** uma migration que só populasse as quatro matviews trocaria "a tela erra com
55000" por "a tela mostra número contábil errado", que é pior.

O conserto certo é um só e envolve decisão do dono:

1. agregar `mv_saldo_ferias` por colaborador dentro da consolidação (hoje o join multiplica as linhas);
2. criar índice único em `mv_passivo_trabalhista` (requisito do `CONCURRENTLY`);
3. dar a primeira carga, não concorrente, nas quatro, na ordem de dependência;
4. agendar `refresh_passivo_trabalhista()` no `pg_cron`.

Dois bloqueios de governança, ambos do AGENTS.md:

- **Destrutivo (§5):** matview não aceita `CREATE OR REPLACE`. Trocar a definição de
  `mv_passivo_trabalhista` exige `DROP MATERIALIZED VIEW`, e ela tem dependente — a view
  `v_passivo_summary` cairia junto (`CASCADE`) e teria de ser recriada. Derrubar e recriar objeto contábil
  é decisão do dono.
- **Conflito com PR de outro agente (§7.8):** a PR aberta **#1648** dá `CREATE OR REPLACE` na mesma
  `refresh_passivo_trabalhista()` (`20261215160000_refresh_passivo_revoke_api.sql`) e **mantém** os quatro
  `CONCURRENTLY`, isto é, mantém o defeito. Duas PRs reescrevendo o mesmo objeto em ordem desconhecida é
  exatamente o que a regra manda levar ao dono.

Não é lacuna de tela: é cadeia de dados que não fecha. Uma tela de passivo trabalhista construída hoje
mostraria erro ou número errado — fazer a tela antes do conserto seria entregar fachada.
