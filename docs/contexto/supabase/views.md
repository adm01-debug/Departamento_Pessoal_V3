# Views


## auditoria_ci.cron_job_run_details (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | cron.job_run_details |
| populada | n/a |
| comentário |  |


```sql
SELECT jobid,
    runid,
    status,
    start_time,
    end_time,
    username,
    database
   FROM cron.job_run_details d;
```

## auditoria_ci.cron_jobs (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | cron.job |
| populada | n/a |
| comentário |  |


```sql
SELECT jobid,
    jobname,
    schedule,
    active,
    username,
    ( SELECT COALESCE(jsonb_agg(DISTINCT m.m[1] ORDER BY (m.m[1])), '[]'::jsonb) AS "coalesce"
           FROM regexp_matches(j.command, '((?:public|net|cron)\.[a-z_0-9]+)\s*\('::text, 'g'::text) m(m)) AS funcoes
   FROM cron.job j;
```

## public.ausencias_da_equipe (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false, security_barrier=true |
| depende de | public.afastamentos, public.colaboradores_publicos, public.ferias |
| populada | n/a |
| comentário | Ausencias por pessoa: so nome e datas. RH ve a empresa; gestor, quem responde a ele; os demais, a si mesmos. Nao acrescentar tipo, motivo, situacao nem valor: diria quem esta afastado por saude. |


```sql
SELECT p.id AS colaborador_id,
    p.empresa_id,
    p.nome_completo,
    a.data_inicio,
    a.data_fim
   FROM ( SELECT f.colaborador_id,
            f.data_inicio,
            f.data_fim
           FROM ferias f
          WHERE NOT COALESCE(f.cancelado, false) AND (f.status::text = ANY (ARRAY['aprovada'::character varying, 'agendada'::character varying, 'em_gozo'::character varying, 'concluida'::character varying]::text[]))
        UNION
         SELECT s.colaborador_id,
            s.data_inicio,
            COALESCE(s.data_fim_real, s.data_fim_prevista) AS "coalesce"
           FROM afastamentos s
          WHERE s.status = ANY (ARRAY['ativo'::status_afastamento, 'prorrogado'::status_afastamento, 'encerrado'::status_afastamento])) a
     JOIN colaboradores_publicos p ON p.id = a.colaborador_id
  WHERE auth.uid() IS NULL AND (CURRENT_USER = ANY (ARRAY['postgres'::name, 'service_role'::name, 'supabase_admin'::name])) OR pode_gerir_rh(p.empresa_id) OR sou_o_colaborador(p.id) OR sou_gestor_direto(p.id);
```

## public.cargos_publicos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false, security_barrier=true |
| depende de | public.cargos |
| populada | n/a |
| comentário | Cargos da empresa sem o salario de referencia, para quem nao e do RH. |


```sql
SELECT id,
    empresa_id,
    nome,
    departamento_id,
    cbo,
    nivel_hierarquico,
    ativo
   FROM cargos g
  WHERE (CURRENT_USER = ANY (ARRAY['postgres'::name, 'service_role'::name, 'supabase_admin'::name])) OR CURRENT_USER = 'authenticated'::name AND pertence_a_empresa(empresa_id);
```

## public.colaboradores_publicos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false, security_barrier=true |
| depende de | public.colaboradores |
| populada | n/a |
| comentário | Diretorio de trabalho: id, nome, cargo, setor, situacao, foto e matricula. RH ve a empresa; gestor, quem responde a ele; os demais, a si mesmos. Para quem nao e do RH, ferias e afastado aparecem como ausente. Nao acrescentar dado pessoal. |


```sql
SELECT id,
    empresa_id,
    nome_completo,
    cargo,
    departamento,
        CASE
            WHEN (status::text = ANY (ARRAY['ferias'::text, 'afastado'::text])) AND CURRENT_USER = 'authenticated'::name AND user_id IS DISTINCT FROM auth.uid() AND NOT COALESCE(pode_gerir_rh(empresa_id), false) THEN 'ausente'::text::status_colaborador
            ELSE status
        END AS status,
    foto_url,
    matricula
   FROM colaboradores c
  WHERE (CURRENT_USER = ANY (ARRAY['postgres'::name, 'service_role'::name, 'supabase_admin'::name])) OR CURRENT_USER = 'authenticated'::name AND (user_id = auth.uid() OR pode_gerir_rh(empresa_id) OR sou_gestor_direto(id));
```

## public.contas_bancarias_decrypted (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contas_bancarias |
| populada | n/a |
| comentário | Leitura descriptografada de contas bancárias, restrita às empresas do usuário (ou admin). |


```sql
SELECT id,
    colaborador_id,
    empresa_id,
    banco_nome,
    banco_codigo,
    decrypt_dados_bancarios_tenant(agencia_encrypted, empresa_id) AS agencia,
    decrypt_dados_bancarios_tenant(conta_encrypted, empresa_id) AS conta,
    decrypt_dados_bancarios_tenant(digito_encrypted, empresa_id) AS digito,
    tipo_conta,
    decrypt_dados_bancarios_tenant(pix_chave_encrypted, empresa_id) AS pix_chave,
    pix_tipo,
    modalidade,
    principal,
    ativo,
    created_at,
    updated_at
   FROM contas_bancarias
  WHERE pode_gerir_rh(empresa_id) OR is_admin(auth.uid());
```

## public.dp_audit_log_colaborador (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.dp_audit_log |
| populada | n/a |
| comentário | SEGURANCA: esta view usa SECURITY INVOKER (padrao) — o RLS da tabela base eh respeitado. O WHERE actor_user_id = auth.uid() e o filtro de RLS garantem dupla protecao. |


```sql
SELECT id,
    event,
    event_type,
    actor_user_id,
        CASE
            WHEN ip_address IS NULL THEN NULL::inet
            ELSE (((((split_part(ip_address::text, '.'::text, 1) || '.'::text) || split_part(ip_address::text, '.'::text, 2)) || '.'::text) || split_part(ip_address::text, '.'::text, 3)) || '.X'::text)::inet
        END AS ip_address_masked,
    payload,
    created_at
   FROM dp_audit_log
  WHERE actor_user_id = auth.uid();
```

## public.dp_audit_log_rh (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.dp_audit_log |
| populada | n/a |
| comentário | View para RH/Auditoria: todos os eventos, IP /16 mascarado. Requer papel rh\|auditoria\|admin ativo em dp_user_roles (dp_has_role), nao claim de JWT. LGPD: acesso fundamentado em interesse legitimo e obrigacao legal. |


```sql
SELECT id,
    event,
    event_type,
    actor_user_id,
    actor_role,
        CASE
            WHEN ip_address IS NULL THEN NULL::text
            ELSE ((split_part(ip_address::text, '.'::text, 1) || '.'::text) || split_part(ip_address::text, '.'::text, 2)) || '.X.X'::text
        END AS ip_address_masked,
    request_id,
    payload,
    created_at
   FROM dp_audit_log
  WHERE dp_has_role('rh'::dp_user_role) OR dp_has_role('auditoria'::dp_user_role) OR dp_has_role('admin'::dp_user_role);
```

## public.dp_data_catalog_public (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.dp_data_catalog |
| populada | n/a |
| comentário | Inventario PII para DPO e auditoria. Requer papel rh\|auditoria\|admin\|dpo ativo em dp_user_roles (dp_has_role), nao claim de JWT. Base: LGPD Art. 37 - obrigacao de manter registros de atividades de tratamento. |


```sql
SELECT table_name,
    column_name,
    sensitivity::text AS sensitivity,
    lgpd_category,
    legal_basis,
    retention_days,
    encrypted,
    masking_rule
   FROM dp_data_catalog
  WHERE dp_has_role('rh'::dp_user_role) OR dp_has_role('auditoria'::dp_user_role) OR dp_has_role('admin'::dp_user_role) OR dp_has_role('dpo'::dp_user_role);
```

## public.dp_mcp_config_safe (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_barrier=true |
| depende de | public.dp_mcp_config |
| populada | n/a |
| comentário | Configuracao do gateway MCP para o painel do front. Valor ANULADO nas chaves sensiveis (dp_mcp_config_chave_sensivel); dessas sobram chave, definido/nao definido, tamanho em caracteres e data. Requer papel admin\|rh\|auditoria vigente em dp_user_roles (dp_has_role), nao claim de JWT. Ver 20261210003000. |


```sql
SELECT config_key,
    description,
    updated_at,
    dp_mcp_config_chave_sensivel(config_key) AS sensivel,
    config_val IS NOT NULL AND btrim(config_val) <> ''::text AS valor_definido,
    length(config_val) AS tamanho_valor,
        CASE
            WHEN dp_mcp_config_chave_sensivel(config_key) THEN NULL::text
            ELSE config_val
        END AS config_val
   FROM dp_mcp_config c
  WHERE dp_has_role('admin'::dp_user_role) OR dp_has_role('rh'::dp_user_role) OR dp_has_role('auditoria'::dp_user_role);
```

## public.dp_security_advisors (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | pg_catalog.pg_tables |
| populada | n/a |
| comentário | Vista de advisors para CI: lista problemas de seguranca detectaveis automaticamente. No CI: SELECT COUNT(*) FROM dp_security_advisors WHERE severity='HIGH'; deve ser 0. |


```sql
SELECT category,
    object_name,
    severity,
    fix_sql
   FROM ( SELECT 'RLS_DISABLED'::text AS category,
            pg_tables.tablename AS object_name,
            'HIGH'::text AS severity,
            ('ALTER TABLE public.'::text || pg_tables.tablename::text) || ' ENABLE ROW LEVEL SECURITY'::text AS fix_sql
           FROM pg_tables
          WHERE pg_tables.schemaname = 'public'::name AND pg_tables.tablename ~~ 'dp_%'::text AND pg_tables.tablename !~~ 'dp_audit_log_20%'::text AND NOT (pg_tables.tablename IN ( SELECT pg_class.relname
                   FROM pg_class
                  WHERE pg_class.relrowsecurity = true))
        UNION ALL
         SELECT 'FUNCTION_NO_COMMENT'::text AS category,
            p.proname AS object_name,
            'LOW'::text AS severity,
            ('COMMENT ON FUNCTION public.'::text || p.proname::text) || ' IS ''...'';'::text AS fix_sql
           FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'::name AND p.proname ~~ 'dp_%'::text AND NOT (EXISTS ( SELECT 1
                   FROM pg_description d
                  WHERE d.objoid = p.oid AND d.description IS NOT NULL))) painel
  WHERE CURRENT_USER <> 'authenticated'::name OR is_admin(auth.uid());
```

## public.dp_slow_queries (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | extensions.pg_stat_statements |
| populada | n/a |
| comentário | Queries com media > 100ms. Usar para tuning de performance. Requer: pg_stat_statements instalado (ja esta). |


```sql
SELECT query_snippet,
    calls,
    avg_ms,
    total_ms,
    stddev_ms,
    rows,
    cache_hit_pct
   FROM ( SELECT "left"(pg_stat_statements.query, 200) AS query_snippet,
            pg_stat_statements.calls,
            round(pg_stat_statements.mean_exec_time::numeric, 2) AS avg_ms,
            round(pg_stat_statements.total_exec_time::numeric, 2) AS total_ms,
            round(pg_stat_statements.stddev_exec_time::numeric, 2) AS stddev_ms,
            pg_stat_statements.rows,
            round(100.0 * pg_stat_statements.shared_blks_hit::numeric / NULLIF(pg_stat_statements.shared_blks_hit + pg_stat_statements.shared_blks_read, 0)::numeric, 2) AS cache_hit_pct
           FROM extensions.pg_stat_statements
          WHERE pg_stat_statements.mean_exec_time > 100::double precision AND pg_stat_statements.query !~~ '%pg_stat_statements%'::text
          ORDER BY pg_stat_statements.mean_exec_time DESC) painel
  WHERE CURRENT_USER <> 'authenticated'::name OR is_admin(auth.uid());
```

## public.evento_fila_motivos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.evento_inbox_erros, public.evento_publicacao_falha, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT 'sem_destino'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(f.criado_em) AS mais_antiga
   FROM evento_publicacao_falha f
  WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL
  GROUP BY 'sem_destino'::text
UNION ALL
 SELECT 'entrega_morta'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'morto'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'entrega_com_erro'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'erro'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'inbox_com_erro'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(x.primeiro_em) AS mais_antiga
   FROM evento_inbox_erros x
  WHERE x.resolvido_em IS NULL;
```

## public.evento_fila_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.evento_destinos, public.evento_publicacao_falha, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
    count(*) FILTER (WHERE e.status = 'pendente'::text) AS pendentes,
    count(*) FILTER (WHERE (e.status = ANY (ARRAY['erro'::text, 'enviando'::text])) AND e.ultimo_erro IS NOT NULL) AS com_erro,
    count(*) FILTER (WHERE e.status = 'morto'::text) AS mortos,
    ( SELECT count(*) AS count
           FROM evento_publicacao_falha f
          WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL) AS sem_destino,
    COALESCE(round(EXTRACT(epoch FROM now() - min(o.ocorrido_em) FILTER (WHERE e.status = ANY (ARRAY['pendente'::text, 'erro'::text, 'enviando'::text]))) / 60.0, 2), 0::numeric) AS idade_minutos
   FROM evento_destinos d
     LEFT JOIN outbox_entregas e ON e.destino = d.nome
     LEFT JOIN outbox o ON o.evento_id = e.evento_id
  GROUP BY d.nome, d.ativo;
```

## public.evento_rota_entrada (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.evento_inbox |
| populada | n/a |
| comentário |  |


```sql
SELECT origem,
    max(recebido_em) AS ultimo_teste_recebido_em,
    count(*) AS testes_recebidos
   FROM evento_inbox i
  WHERE tipo = 'kit.rota.teste'::text
  GROUP BY origem;
```

## public.evento_rota_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.evento_destinos, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
        CASE
            WHEN NOT d.ativo THEN 'desligado'::text
            WHEN t.status IS NULL THEN 'sem_teste'::text
            WHEN t.status = 'entregue'::text THEN 'ok'::text
            WHEN (t.status = ANY (ARRAY['pendente'::text, 'enviando'::text])) AND t.ultimo_erro IS NULL THEN 'aguardando'::text
            ELSE 'falhando'::text
        END AS situacao,
    t.pedido_em AS ultimo_teste_em,
    t.status AS ultimo_teste_status,
    t.entregue_em AS ultimo_teste_entregue_em,
    t.ultimo_erro AS ultimo_teste_erro,
    r.ultima_entrega_real_em
   FROM evento_destinos d
     LEFT JOIN LATERAL ( SELECT o.ocorrido_em AS pedido_em,
            e.status,
            e.entregue_em,
            e.ultimo_erro
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND o.tipo = 'kit.rota.teste'::text
          ORDER BY o.ocorrido_em DESC
         LIMIT 1) t ON true
     LEFT JOIN LATERAL ( SELECT max(e.entregue_em) AS ultima_entrega_real_em
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND e.status = 'entregue'::text AND o.tipo <> 'kit.rota.teste'::text) r ON true;
```

## public.excecoes_ponto (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.batidas_ponto, public.colaboradores_publicos |
| populada | n/a |
| comentário |  |


```sql
SELECT b.colaborador_id,
    c.nome_completo AS colaborador_nome,
    b.data,
    count(*) AS total_batidas,
        CASE
            WHEN (count(*) % 2::bigint) <> 0 THEN 'Batida Ímpar (Possível esquecimento)'::text
            WHEN count(*) < 4 AND count(*) > 0 THEN 'Batidas Insuficientes'::text
            ELSE 'Ok'::text
        END AS status_alerta
   FROM batidas_ponto b
     JOIN colaboradores_publicos c ON b.colaborador_id = c.id
  WHERE b.desconsiderada_em IS NULL
  GROUP BY b.colaborador_id, c.nome_completo, b.data
 HAVING (count(*) % 2::bigint) <> 0 OR count(*) < 4;
```

## public.mv_afastamento_summary (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções | fillfactor=80 |
| depende de | public.afastamentos |
| populada | sim |
| comentário |  |


```sql
SELECT empresa_id,
    date_trunc('month'::text, data_inicio::timestamp with time zone)::date AS mes,
    tipo AS tipo_afastamento,
    count(*) AS total_afastamentos,
    sum(dias_total) FILTER (WHERE dias_total IS NOT NULL) AS dias_totais,
    avg(dias_total) FILTER (WHERE dias_total IS NOT NULL) AS media_dias,
    count(*) FILTER (WHERE status = 'ativo'::status_afastamento) AS em_andamento,
    count(*) FILTER (WHERE status = 'encerrado'::status_afastamento) AS encerrados
   FROM afastamentos a
  WHERE data_inicio >= (now() - '3 years'::interval)
  GROUP BY empresa_id, (date_trunc('month'::text, data_inicio::timestamp with time zone)::date), tipo;
```

## public.mv_ferias_balance (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções | fillfactor=80 |
| depende de | public.colaboradores, public.ferias |
| populada | sim |
| comentário |  |


```sql
SELECT empresa_id,
    departamento,
    id AS colaborador_id,
    nome_completo AS colaborador_nome,
    data_admissao,
    GREATEST(0::numeric, EXTRACT(year FROM age(now(), data_admissao::timestamp with time zone)) * 30::numeric - COALESCE(( SELECT sum(f.dias_gozo) AS sum
           FROM ferias f
          WHERE f.colaborador_id = c.id AND (f.status::text = ANY (ARRAY['aprovada'::character varying::text, 'agendada'::character varying::text, 'programada'::character varying::text, 'em_gozo'::character varying::text, 'concluida'::character varying::text]))), 0::bigint)::numeric) AS saldo_dias,
    EXTRACT(year FROM age(now(), data_admissao::timestamp with time zone)) AS anos_trabalhados,
    ( SELECT count(*) AS count
           FROM ferias f
          WHERE f.colaborador_id = c.id AND f.status::text = 'concluida'::text AND f.data_fim >= (now() - '1 year'::interval)) AS gozos_12m
   FROM colaboradores c
  WHERE status = ANY (ARRAY['ativo'::status_colaborador, 'ferias'::status_colaborador]);
```

## public.mv_fgts_passivo (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.colaboradores |
| populada | sim |
| comentário |  |


```sql
SELECT id AS colaborador_id,
    empresa_id,
    nome_completo AS colaborador_nome,
    salario_base,
    round(salario_base * 0.08, 2) AS fgts_mensal,
    round(salario_base * 0.08 / 12::numeric, 2) AS provisao_mensal_fgts,
    round(salario_base * 3.2, 2) AS provisao_multa_estimada,
    round(salario_base * 0.31 / 12::numeric, 2) AS provisao_inss_patronal_mensal,
    data_admissao,
    data_desligamento,
    data_desligamento IS NOT NULL AS is_desligado,
    now() AS computed_at
   FROM colaboradores c
  WHERE status = ANY (ARRAY['ativo'::status_colaborador, 'ferias'::status_colaborador, 'desligado'::status_colaborador]);
```

## public.mv_folha_summary (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções | fillfactor=80 |
| depende de | public.folhas_pagamento |
| populada | sim |
| comentário |  |


```sql
SELECT empresa_id,
    to_date(competencia || '-01'::text, 'YYYY-MM-DD'::text) AS competencia_month,
    sum(total_colaboradores) AS headcount_folha,
    sum(total_proventos) AS total_bruto,
    sum(total_descontos) AS total_descontos,
    sum(total_liquido) AS total_liquido,
    sum(total_fgts) AS total_fgts,
    sum(total_inss_patronal) AS total_inss,
    sum(total_proventos) / NULLIF(sum(total_colaboradores), 0)::numeric AS salario_medio,
    min(total_proventos / NULLIF(total_colaboradores, 0)::numeric) AS piso_salarial,
    max(total_proventos / NULLIF(total_colaboradores, 0)::numeric) AS teto_salarial,
    sum(total_proventos) / NULLIF(sum(total_colaboradores), 0)::numeric AS custo_medio
   FROM folhas_pagamento f
  WHERE to_date(competencia || '-01'::text, 'YYYY-MM-DD'::text) >= (now() - '3 years'::interval)
  GROUP BY empresa_id, (to_date(competencia || '-01'::text, 'YYYY-MM-DD'::text));
```

## public.mv_headcount_daily (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções | fillfactor=80 |
| depende de | public.colaboradores |
| populada | sim |
| comentário |  |


```sql
SELECT empresa_id,
    date_trunc('day'::text, created_at)::date AS snapshot_date,
    status,
    departamento,
    count(*) AS headcount,
    count(*) FILTER (WHERE status = 'ativo'::status_colaborador) AS ativos,
    count(*) FILTER (WHERE status = 'desligado'::status_colaborador) AS desligados,
    count(*) FILTER (WHERE status = 'ferias'::status_colaborador) AS em_ferias,
    count(*) FILTER (WHERE status = 'afastado'::status_colaborador) AS afastados
   FROM colaboradores
  WHERE created_at >= (now() - '3 years'::interval)
  GROUP BY empresa_id, (date_trunc('day'::text, created_at)::date), status, departamento;
```

## public.mv_passivo_trabalhista (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.mv_fgts_passivo, public.mv_provisao_13, public.mv_saldo_ferias |
| populada | sim |
| comentário | Passivo trabalhista por colaborador. Uma linha por colaborador: mv_saldo_ferias e agregada por colaborador antes do join (SUM do saldo dos periodos, MAX da provisao mensal), senao o FGTS/13o/INSS entram uma vez por periodo aquisitivo. |


```sql
SELECT fgts.empresa_id,
    fgts.colaborador_id,
    fgts.colaborador_nome,
    COALESCE(sf.valor_provisao_ferias, 0::numeric) AS provisao_ferias,
    COALESCE(sf.provisao_mensal_ferias, 0::numeric) AS provisao_mensal_ferias,
    COALESCE(t13.valor_acumulado_13, 0::numeric) AS provisao_13,
    COALESCE(t13.provisao_mensal_13, 0::numeric) AS provisao_mensal_13,
    COALESCE(fgts.provisao_mensal_fgts, 0::numeric) AS provisao_mensal_fgts,
        CASE
            WHEN fgts.is_desligado THEN COALESCE(fgts.provisao_multa_estimada, 0::numeric)
            ELSE 0::numeric
        END AS provisao_multa_fgts,
    COALESCE(fgts.provisao_inss_patronal_mensal, 0::numeric) AS provisao_inss_patronal,
    (COALESCE(sf.valor_provisao_ferias, 0::numeric) + COALESCE(t13.valor_acumulado_13, 0::numeric) + COALESCE(fgts.provisao_mensal_fgts, 0::numeric) +
        CASE
            WHEN fgts.is_desligado THEN COALESCE(fgts.provisao_multa_estimada, 0::numeric)
            ELSE 0::numeric
        END + COALESCE(fgts.provisao_inss_patronal_mensal, 0::numeric))::numeric(15,2) AS total_passivo,
    (COALESCE(sf.provisao_mensal_ferias, 0::numeric) + COALESCE(t13.provisao_mensal_13, 0::numeric) + COALESCE(fgts.provisao_mensal_fgts, 0::numeric) + COALESCE(fgts.provisao_inss_patronal_mensal, 0::numeric))::numeric(15,2) AS total_provisao_mensal,
    fgts.data_admissao,
    fgts.salario_base,
    fgts.data_desligamento,
    fgts.is_desligado,
    fgts.computed_at,
    now() AS updated_at
   FROM mv_fgts_passivo fgts
     LEFT JOIN ( SELECT s.colaborador_id,
            sum(s.valor_provisao_ferias) AS valor_provisao_ferias,
            max(s.provisao_mensal_ferias) AS provisao_mensal_ferias
           FROM mv_saldo_ferias s
          GROUP BY s.colaborador_id) sf ON sf.colaborador_id = fgts.colaborador_id
     LEFT JOIN mv_provisao_13 t13 ON t13.colaborador_id = fgts.colaborador_id;
```

## public.mv_provisao_13 (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.colaboradores |
| populada | sim |
| comentário |  |


```sql
SELECT id AS colaborador_id,
    empresa_id,
    nome_completo AS colaborador_nome,
    salario_base,
    round(salario_base / 12::numeric, 2) AS provisao_mensal_13,
    GREATEST(0::numeric, EXTRACT(month FROM CURRENT_DATE) - 1::numeric) AS meses_devidos,
    round(salario_base / 12::numeric * GREATEST(0::numeric, EXTRACT(month FROM CURRENT_DATE) - 1::numeric), 2) AS valor_acumulado_13,
        CASE
            WHEN EXTRACT(month FROM CURRENT_DATE) = 12::numeric THEN salario_base
            ELSE 0::numeric
        END AS valor_dezembro,
        CASE
            WHEN EXTRACT(year FROM data_admissao) = EXTRACT(year FROM CURRENT_DATE) THEN round(salario_base / 12::numeric * GREATEST(0::numeric, EXTRACT(month FROM age(CURRENT_DATE::timestamp with time zone, data_admissao::timestamp with time zone))), 2)
            ELSE 0::numeric
        END AS fracao_primeiro_ano,
    data_admissao,
    now() AS computed_at
   FROM colaboradores c
  WHERE status = ANY (ARRAY['ativo'::status_colaborador, 'ferias'::status_colaborador]);
```

## public.mv_saldo_ferias (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.colaboradores, public.ferias |
| populada | sim |
| comentário |  |


```sql
SELECT f.id AS ferias_id,
    f.colaborador_id,
    c.empresa_id,
    c.nome_completo AS colaborador_nome,
    c.data_admissao,
    f.periodo_aquisitivo_inicio,
    f.periodo_aquisitivo_fim,
    f.dias_gozo AS dias_totais,
    GREATEST(0, 30 - COALESCE(f.dias_gozo, 0)) AS dias_saldo,
    round(c.salario_base / 12::numeric * (1::numeric + 1.0 / 3.0), 2) AS provisao_mensal_ferias,
    round(GREATEST(0, 30 - COALESCE(f.dias_gozo, 0))::numeric * (c.salario_base / 30::numeric) + GREATEST(0, 30 - COALESCE(f.dias_gozo, 0))::numeric * (c.salario_base / 30::numeric) / 3::numeric, 2) AS valor_provisao_ferias,
    f.status AS status_periodo,
    f.dias_abono,
    c.salario_base,
    now() AS computed_at
   FROM ferias f
     JOIN colaboradores c ON c.id = f.colaborador_id
  WHERE (c.status = ANY (ARRAY['ativo'::status_colaborador, 'ferias'::status_colaborador])) AND (f.status::text <> ALL (ARRAY['cancelado'::character varying, 'excluido'::character varying]::text[]));
```

## public.mv_telemetry_dashboard (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.query_telemetry |
| populada | sim |
| comentário |  |


```sql
SELECT empresa_id,
    date_trunc('hour'::text, created_at) AS hour,
    table_name,
    operation,
    severity,
    count(*) AS query_count,
    avg(duration_ms) AS avg_ms,
    min(duration_ms) AS min_ms,
    max(duration_ms) AS max_ms,
    percentile_cont(0.50::double precision) WITHIN GROUP (ORDER BY (duration_ms::double precision)) AS p50_ms,
    percentile_cont(0.75::double precision) WITHIN GROUP (ORDER BY (duration_ms::double precision)) AS p75_ms,
    percentile_cont(0.90::double precision) WITHIN GROUP (ORDER BY (duration_ms::double precision)) AS p90_ms,
    percentile_cont(0.95::double precision) WITHIN GROUP (ORDER BY (duration_ms::double precision)) AS p95_ms,
    percentile_cont(0.99::double precision) WITHIN GROUP (ORDER BY (duration_ms::double precision)) AS p99_ms,
    count(*) FILTER (WHERE severity = ANY (ARRAY['error'::text, 'fatal'::text])) AS error_count
   FROM query_telemetry
  WHERE empresa_id IS NOT NULL AND created_at >= (now() - '90 days'::interval)
  GROUP BY empresa_id, (date_trunc('hour'::text, created_at)), table_name, operation, severity;
```

## public.mv_turnover_rate (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções | fillfactor=80 |
| depende de | public.colaboradores |
| populada | sim |
| comentário |  |


```sql
WITH meses AS (
         SELECT generate_series(date_trunc('month'::text, now() - '3 years'::interval)::date::timestamp with time zone, date_trunc('month'::text, now())::date::timestamp with time zone, '1 mon'::interval)::date AS mes
        ), mensal AS (
         SELECT e.empresa_id,
            m_1.mes,
            ( SELECT count(*) AS count
                   FROM colaboradores c
                  WHERE c.empresa_id = e.empresa_id AND date_trunc('month'::text, c.data_admissao::timestamp with time zone)::date = m_1.mes) AS admissoes,
            ( SELECT count(*) AS count
                   FROM colaboradores c
                  WHERE c.empresa_id = e.empresa_id AND c.data_desligamento IS NOT NULL AND date_trunc('month'::text, c.data_desligamento::timestamp with time zone)::date = m_1.mes) AS desligamentos
           FROM ( SELECT DISTINCT colaboradores.empresa_id
                   FROM colaboradores) e
             CROSS JOIN meses m_1
        )
 SELECT empresa_id,
    mes,
    admissoes,
    desligamentos,
    admissoes + desligamentos AS total_movimentacao,
    ( SELECT count(*) AS count
           FROM colaboradores c
          WHERE c.empresa_id = m.empresa_id AND c.data_admissao < m.mes AND (c.data_desligamento IS NULL OR c.data_desligamento >= m.mes)) AS headcount_inicio,
    ( SELECT count(*) AS count
           FROM colaboradores c
          WHERE c.empresa_id = m.empresa_id AND c.data_admissao <= (m.mes + '1 mon'::interval - '1 day'::interval) AND (c.data_desligamento IS NULL OR c.data_desligamento >= (m.mes + '1 mon'::interval - '1 day'::interval))) AS headcount_fim,
    round((admissoes + desligamentos)::numeric / NULLIF(((( SELECT count(*) AS count
           FROM colaboradores c
          WHERE c.empresa_id = m.empresa_id AND c.data_admissao < m.mes AND (c.data_desligamento IS NULL OR c.data_desligamento >= m.mes))) + (( SELECT count(*) AS count
           FROM colaboradores c
          WHERE c.empresa_id = m.empresa_id AND c.data_admissao <= (m.mes + '1 mon'::interval - '1 day'::interval) AND (c.data_desligamento IS NULL OR c.data_desligamento >= (m.mes + '1 mon'::interval - '1 day'::interval)))))::numeric / 2::numeric, 0::numeric) * 100::numeric, 2) AS turnover_rate_pct
   FROM mensal m;
```

## public.pontos_abertos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores_publicos, public.registros_ponto |
| populada | n/a |
| comentário |  |


```sql
SELECT rp.id,
    rp.colaborador_id,
    c.nome_completo,
    rp.data,
    rp.entrada_1,
    rp.saida_1,
    rp.entrada_2,
    rp.saida_2,
    rp.empresa_id
   FROM registros_ponto rp
     JOIN colaboradores_publicos c ON c.id = rp.colaborador_id
  WHERE rp.saida_1 IS NULL AND rp.data <= CURRENT_DATE
  ORDER BY rp.data DESC;
```

## public.v_alertas_timeout (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.metricas_processamento |
| populada | n/a |
| comentário |  |


```sql
SELECT funcao_nome,
    count(*) AS ocorrencias,
    avg(tempo_execucao_ms) AS media_ms,
    max("timestamp") AS ultima_ocorrencia
   FROM metricas_processamento
  WHERE tempo_execucao_ms > 55000 OR status = 'timeout'::text
  GROUP BY funcao_nome;
```

## public.v_audit_events_unified (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.audit_log, public.audit_logs, public.auditoria, public.auditoria_logs, public.ferias_audit_log, public.folha_auditoria, public.ponto_auditoria, public.premiacoes_auditoria |
| populada | n/a |
| comentário |  |


```sql
SELECT 'audit_log'::text AS source_table,
    audit_log.tabela AS entidade,
    audit_log.registro_id::text AS entidade_id,
    audit_log.acao,
    audit_log.user_id,
    audit_log.dados_anteriores,
    audit_log.dados_novos,
    audit_log.created_at
   FROM audit_log
UNION ALL
 SELECT 'audit_logs'::text AS source_table,
    audit_logs.entity AS entidade,
    audit_logs.entity_id AS entidade_id,
    audit_logs.action AS acao,
    audit_logs.user_id,
    audit_logs.old_values AS dados_anteriores,
    audit_logs.new_values AS dados_novos,
    audit_logs.created_at
   FROM audit_logs
UNION ALL
 SELECT 'auditoria'::text AS source_table,
    auditoria.entidade,
    auditoria.entidade_id,
    auditoria.acao,
    auditoria.usuario_id AS user_id,
    auditoria.dados_anteriores,
    auditoria.dados_novos,
    auditoria.created_at
   FROM auditoria
UNION ALL
 SELECT 'auditoria_logs'::text AS source_table,
    auditoria_logs.entidade::text AS entidade,
    auditoria_logs.entidade_id::text AS entidade_id,
    auditoria_logs.acao::text AS acao,
    auditoria_logs.user_id,
    auditoria_logs.dados_anteriores,
    auditoria_logs.dados_novos,
    auditoria_logs.created_at
   FROM auditoria_logs
UNION ALL
 SELECT 'ferias_audit_log'::text AS source_table,
    ferias_audit_log.entidade_tipo AS entidade,
    ferias_audit_log.entidade_id::text AS entidade_id,
    ferias_audit_log.acao,
    ferias_audit_log.usuario_id AS user_id,
    ferias_audit_log.dados_anteriores,
    ferias_audit_log.dados_novos,
    ferias_audit_log.created_at
   FROM ferias_audit_log
UNION ALL
 SELECT 'premiacoes_auditoria'::text AS source_table,
    premiacoes_auditoria.entidade_tipo AS entidade,
    premiacoes_auditoria.entidade_id::text AS entidade_id,
    premiacoes_auditoria.acao,
    premiacoes_auditoria.usuario_id AS user_id,
    premiacoes_auditoria.dados_anteriores,
    premiacoes_auditoria.dados_novos,
    premiacoes_auditoria.created_at
   FROM premiacoes_auditoria
UNION ALL
 SELECT 'ponto_auditoria'::text AS source_table,
    ponto_auditoria.tabela_nome AS entidade,
    ponto_auditoria.registro_id::text AS entidade_id,
    ponto_auditoria.acao,
    ponto_auditoria.usuario_id AS user_id,
    ponto_auditoria.dados_anteriores,
    ponto_auditoria.dados_novos,
    ponto_auditoria.created_at
   FROM ponto_auditoria
UNION ALL
 SELECT 'folha_auditoria'::text AS source_table,
    'folha_pagamento'::text AS entidade,
    folha_auditoria.folha_id::text AS entidade_id,
    folha_auditoria.tipo_evento AS acao,
    folha_auditoria.criado_por AS user_id,
    NULL::jsonb AS dados_anteriores,
    folha_auditoria.detalhes AS dados_novos,
    folha_auditoria.created_at
   FROM folha_auditoria;
```

## public.v_audit_legacy (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.audit_log_unified |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    source_table,
    source_id,
    empresa_id,
    user_id,
    action,
    entity,
    entity_id,
    payload,
    ip_address,
    user_agent,
    occurred_at,
    ingested_at
   FROM audit_log_unified;
```

## public.v_audit_summary_7d (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.audit_log |
| populada | n/a |
| comentário |  |


```sql
SELECT acao,
    tabela,
    count(*) AS total_events,
    count(DISTINCT user_id) AS unique_users
   FROM audit_log
  WHERE created_at > (now() - '7 days'::interval)
  GROUP BY acao, tabela
  ORDER BY (count(*)) DESC;
```

## public.v_audit_trail (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | auth.users, public.audit_log, public.profiles |
| populada | n/a |
| comentário |  |


```sql
SELECT a.id,
    a.created_at,
    a.tabela,
    a.registro_id,
    a.acao,
    a.user_id,
    u.email AS user_email,
    p.nome AS user_nome,
    a.dados_anteriores ->> 'status'::text AS status_anterior,
    a.dados_novos ->> 'status'::text AS status_novo,
    NULLIF(a.dados_novos ->> 'empresa_id'::text, ''::text)::uuid AS empresa_id,
    a.dados_anteriores,
    a.dados_novos
   FROM audit_log a
     LEFT JOIN auth.users u ON u.id = a.user_id
     LEFT JOIN profiles p ON p.user_id = a.user_id;
```

## public.v_colaboradores_pii_projetada (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true, security_barrier=true |
| depende de | public.colaboradores |
| populada | n/a |
| comentário | QA-052: colaboradores com CPF/PIS/salario projetados por papel. RH ou o proprio colaborador veem completo; os demais veem cpf_last4, ultimos 4 do PIS e salario NULL. As colunas projetadas sao cpf_proj, pis_proj e salario_proj; todas as demais mantem nome e tipo. |


```sql
SELECT agencia,
    aposentado,
    bairro,
    banco_codigo,
    banco_nome,
    bitrix_id,
    bitrix_sync_status,
    bitrix_ultima_sync,
    cargo,
    cargo_confianca,
    cargo_id,
    categoria_trabalhador,
    categoria_trabalhador_id,
    cbo,
    celular,
    centro_custo,
    centro_custo_id,
    cep,
    certificado_reservista,
    cidade,
    cipa,
    cnh_categoria,
    cnh_data_emissao,
    cnh_numero,
    cnh_validade,
    codigo_firebird,
    complemento,
    conjuge_cpf,
    conjuge_data_nascimento,
    conjuge_nome,
    conjuge_telefone,
    conselho_profissional,
    conta,
        CASE
            WHEN auth.uid() IS NULL THEN cpf
            WHEN pode_gerir_rh(empresa_id) THEN cpf
            WHEN user_id = auth.uid() THEN cpf
            ELSE COALESCE('***.***.**-'::text || cpf_last4, '***.***.**-****'::text)
        END AS cpf_proj,
    cpf_hash,
    cpf_last4,
    created_at,
    created_by,
    ctps_data_emissao,
    ctps_numero,
    ctps_serie,
    ctps_uf,
    cursos_certificacoes,
    data_admissao,
    data_chegada_pais,
    data_desligamento,
    data_exame_admissional,
    data_nascimento,
    data_saida_pais,
    data_senioridade,
    departamento,
    email,
    email_corporativo,
    email_pessoal,
    empresa_id,
    escolaridade,
    estado_civil,
    etnia,
    expatriado,
    experiencia_fim_1,
    experiencia_fim_2,
    experiencia_tipo,
    face_id,
    facebook,
    formacao,
    foto_referencia_url,
    foto_url,
    genero_documento_id,
    gestor_ferias_id,
    horario_entrada,
    horario_saida,
    id,
    identidade_genero,
    identificador_tipo,
    identificador_validade,
    inscricao_orgao_classe,
    instagram,
    intervalo_minutos,
    jornada_horas_mensais,
    jornada_semanal,
    linkedin,
    local_trabalho,
    local_trabalho_id,
    logradouro,
    matricula,
    moeda,
    moeda_base,
    nacionalidade,
    nacionalidade_id,
    naturalidade_cidade,
    naturalidade_uf,
    nome_completo,
    nome_mae,
    nome_nascimento,
    nome_pai,
    nome_social,
    numero,
    observacoes,
    pais_nascimento,
    pais_origem,
    pais_residencia_fiscal,
        CASE
            WHEN auth.uid() IS NULL THEN pis_pasep
            WHEN pode_gerir_rh(empresa_id) THEN pis_pasep
            WHEN user_id = auth.uid() THEN pis_pasep
            ELSE COALESCE('******'::text || "right"(regexp_replace(pis_pasep, '\D'::text, ''::text, 'g'::text), 4), '***********'::text)
        END AS pis_proj,
    pix_chave,
    pix_tipo,
    primeiro_emprego,
    pronomes,
    regime_fiscal_especial,
    reservista,
    reservista_ra,
    reservista_serie,
    rg,
    rg_data_emissao,
    rg_data_validade,
    rg_orgao_emissor,
    rg_uf,
        CASE
            WHEN auth.uid() IS NULL THEN salario_base
            WHEN pode_gerir_rh(empresa_id) THEN salario_base
            WHEN user_id = auth.uid() THEN salario_base
            ELSE NULL::numeric
        END AS salario_proj,
    seguro_desemprego,
    sexo,
    status,
    supervisor_id,
    telefone,
    telefone_residencial,
    tiktok,
    time_id,
    timeman_ultima_sync,
    timeman_ultimo_status,
    tipo_admissao,
    tipo_conta,
    tipo_contrato,
    tipo_estabilidade,
    tipo_pagamento,
    tipo_pagamento_id,
    tipo_salario,
    tipo_salario_descricao,
    tipo_salario_id,
    tipo_sanguineo,
    titulo_eleitor,
    titulo_eleitor_uf,
    titulo_secao,
    titulo_zona,
    uf,
    unidade,
    uniforme_calca,
    uniforme_calcado,
    uniforme_camiseta,
    updated_at,
    user_id,
    version,
    whatsapp
   FROM colaboradores_visiveis() c(id, created_at, updated_at, created_by, nome_completo, nome_social, cpf, rg, rg_orgao_emissor, rg_uf, rg_data_emissao, data_nascimento, sexo, estado_civil, nacionalidade, naturalidade_cidade, naturalidade_uf, nome_mae, nome_pai, pis_pasep, ctps_numero, ctps_serie, ctps_uf, ctps_data_emissao, titulo_eleitor, titulo_zona, titulo_secao, certificado_reservista, cnh_numero, cnh_categoria, cnh_validade, email, telefone, celular, cep, logradouro, numero, complemento, bairro, cidade, uf, banco_codigo, banco_nome, agencia, conta, tipo_conta, pix_tipo, pix_chave, matricula, data_admissao, data_desligamento, tipo_contrato, cargo, departamento, centro_custo, local_trabalho, cbo, salario_base, tipo_salario, jornada_semanal, horario_entrada, horario_saida, intervalo_minutos, escolaridade, formacao, cursos_certificacoes, status, observacoes, foto_url, empresa_id, bitrix_id, bitrix_sync_status, bitrix_ultima_sync, supervisor_id, time_id, etnia, identidade_genero, tipo_admissao, tipo_estabilidade, primeiro_emprego, cargo_confianca, aposentado, cipa, email_corporativo, inscricao_orgao_classe, conselho_profissional, seguro_desemprego, data_exame_admissional, tipo_pagamento, categoria_trabalhador, nacionalidade_id, centro_custo_id, tipo_pagamento_id, tipo_salario_id, categoria_trabalhador_id, genero_documento_id, pronomes, pais_nascimento, data_senioridade, gestor_ferias_id, local_trabalho_id, nome_nascimento, rg_data_validade, identificador_tipo, identificador_validade, tipo_sanguineo, email_pessoal, telefone_residencial, whatsapp, instagram, facebook, linkedin, tiktok, conjuge_nome, conjuge_cpf, conjuge_data_nascimento, conjuge_telefone, uniforme_camiseta, uniforme_calca, uniforme_calcado, tipo_salario_descricao, jornada_horas_mensais, experiencia_tipo, experiencia_fim_1, experiencia_fim_2, cnh_data_emissao, titulo_eleitor_uf, reservista, reservista_ra, reservista_serie, codigo_firebird, unidade, timeman_ultimo_status, timeman_ultima_sync, expatriado, moeda_base, pais_origem, moeda, pais_residencia_fiscal, data_chegada_pais, data_saida_pais, regime_fiscal_especial, version, foto_referencia_url, face_id, cpf_hash, cpf_last4, cargo_id, user_id, metadata, insalubridade_grau, periculosidade, cadastro_incompleto, jornada_id);
```

## public.v_contrato_token_timeline (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contrato_token_eventos, public.profiles |
| populada | n/a |
| comentário |  |


```sql
SELECT e.id,
    e.empresa_id,
    e.contrato_id,
    e.token_id,
    e.evento,
    e.detalhes,
    e.ator_id,
    p.nome AS ator_nome,
    e.ip,
    e.user_agent,
    e.created_at
   FROM contrato_token_eventos e
     LEFT JOIN profiles p ON p.user_id = e.ator_id;
```

## public.v_contratos_assinatura_kpi (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contrato_assinatura_tokens |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    count(*) AS tokens_gerados,
    count(*) FILTER (WHERE usado_em IS NOT NULL) AS tokens_assinados,
    count(*) FILTER (WHERE usado_em IS NULL AND revogado_em IS NULL AND expira_em > now()) AS tokens_pendentes,
    count(*) FILTER (WHERE usado_em IS NULL AND (revogado_em IS NOT NULL OR expira_em <= now())) AS tokens_expirados,
    round(100.0 * count(*) FILTER (WHERE usado_em IS NOT NULL)::numeric / NULLIF(count(*), 0)::numeric, 2) AS taxa_conversao_pct,
    avg(EXTRACT(epoch FROM usado_em - created_at) / 3600.0) FILTER (WHERE usado_em IS NOT NULL) AS tempo_medio_assinatura_h
   FROM contrato_assinatura_tokens t
  GROUP BY empresa_id;
```

## public.v_contratos_tokens_pendentes (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.contrato_assinatura_tokens, public.contrato_templates, public.contratos_gerados |
| populada | n/a |
| comentário |  |


```sql
SELECT t.id,
    t.empresa_id,
    t.contrato_id,
    t.email_destinatario,
    t.expira_em,
    t.created_at,
    t.reminders_enviados,
    t.ultimo_reminder_at,
    EXTRACT(day FROM now() - t.created_at)::integer AS dias_desde_geracao,
    EXTRACT(day FROM t.expira_em - now())::integer AS dias_para_expirar,
    c.status AS contrato_status,
    c.data_inicio,
    c.data_fim,
    c.colaborador_id,
    col.nome_completo AS colaborador_nome,
    tpl.tipo_contrato
   FROM contrato_assinatura_tokens t
     JOIN contratos_gerados c ON c.id = t.contrato_id
     LEFT JOIN colaboradores col ON col.id = c.colaborador_id
     LEFT JOIN contrato_templates tpl ON tpl.id = c.template_id
  WHERE t.usado_em IS NULL AND t.revogado_em IS NULL AND t.expira_em > now();
```

## public.v_contratos_vencendo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.contrato_templates, public.contratos_gerados |
| populada | n/a |
| comentário |  |


```sql
SELECT cg.id,
    cg.empresa_id,
    cg.admissao_id,
    cg.colaborador_id,
    cg.data_inicio,
    cg.data_fim,
    cg.status,
    cg.prorrogado,
    ct.tipo_contrato,
    ct.nome AS template_nome,
    cg.data_fim - CURRENT_DATE AS dias_para_vencer,
        CASE
            WHEN cg.data_fim < CURRENT_DATE THEN 'vencido'::text
            WHEN (cg.data_fim - CURRENT_DATE) <= 3 THEN 'critico'::text
            WHEN (cg.data_fim - CURRENT_DATE) <= 7 THEN 'atencao'::text
            ELSE 'ok'::text
        END AS severidade
   FROM contratos_gerados cg
     JOIN contrato_templates ct ON ct.id = cg.template_id
  WHERE cg.data_fim IS NOT NULL AND (cg.status = ANY (ARRAY['gerado'::text, 'enviado'::text, 'assinado'::text])) AND (ct.tipo_contrato = ANY (ARRAY['clt_experiencia'::text, 'clt_determinado'::text, 'estagio'::text, 'temporario'::text]));
```

## public.v_dashboard_refresh_status (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | pg_catalog.pg_stat_user_tables |
| populada | n/a |
| comentário |  |


```sql
SELECT c.relname::text COLLATE "default" AS view_name,
    c.relname AS table_name,
    s.n_live_tup AS row_count,
    s.last_vacuum,
    s.last_autovacuum,
    s.last_analyze,
    s.last_autoanalyze,
    GREATEST(COALESCE(s.last_autovacuum, s.last_vacuum), COALESCE(s.last_autoanalyze, s.last_analyze)) AS last_refresh_hint
   FROM pg_class c
     LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
  WHERE c.relnamespace = 'public'::regnamespace::oid AND c.relkind = 'm'::"char" AND (c.relname = ANY (ARRAY['mv_headcount_daily'::name, 'mv_folha_summary'::name, 'mv_turnover_rate'::name, 'mv_ferias_balance'::name, 'mv_afastamento_summary'::name]));
```

## public.v_ferias_adiant13_elegibilidade (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.ferias |
| populada | n/a |
| comentário |  |


```sql
SELECT id AS ferias_id,
    empresa_id,
    colaborador_id,
    data_inicio,
    EXTRACT(year FROM data_inicio)::integer AS ano_exercicio,
    adiantamento_13o AS ja_solicitado,
    CURRENT_DATE <= make_date(EXTRACT(year FROM data_inicio)::integer, 1, 31) AS dentro_do_prazo,
    NOT (EXISTS ( SELECT 1
           FROM ferias f2
          WHERE f2.colaborador_id = f.colaborador_id AND f2.adiantamento_13o = true AND f2.adiantamento_13_ano_exercicio = EXTRACT(year FROM f.data_inicio)::integer AND f2.id <> f.id)) AS sem_duplicidade
   FROM ferias f;
```

## public.v_ferias_alerta_pagamento_d2 (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.ferias |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    empresa_id,
    colaborador_id,
    data_inicio,
    data_pagamento,
    pagamento_confirmado_em,
    status,
    data_inicio - CURRENT_DATE AS dias_ate_inicio,
        CASE
            WHEN pagamento_confirmado_em IS NOT NULL THEN 'ok'::text
            WHEN data_inicio < CURRENT_DATE THEN 'violacao_grave'::text
            WHEN CURRENT_DATE >= deadline_legal_pagamento_ferias(data_inicio) THEN 'critico'::text
            WHEN (data_inicio - CURRENT_DATE) <= 5 THEN 'atencao'::text
            ELSE 'ok'::text
        END AS severidade
   FROM ferias f
  WHERE (status::text = ANY (ARRAY['aprovada'::character varying::text, 'programada'::character varying::text, 'em_gozo'::character varying::text])) AND cancelado IS NOT TRUE;
```

## public.v_ferias_alertas_criticos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.ferias, public.periodos_aquisitivos |
| populada | n/a |
| comentário |  |


```sql
SELECT pa.id AS periodo_aquisitivo_id,
    pa.colaborador_id,
    c.empresa_id,
    c.nome_completo AS colaborador,
    pa.data_inicio AS aquisitivo_inicio,
    pa.data_fim AS aquisitivo_fim,
    pa.data_limite_concessao,
    pa.dias_direito,
    pa.em_dobra,
    pa.perdeu_direito,
    pa.data_limite_concessao - CURRENT_DATE AS dias_para_limite,
        CASE
            WHEN pa.em_dobra THEN 'DOBRA_VENCIDA'::text
            WHEN (pa.data_limite_concessao - CURRENT_DATE) <= 30 THEN 'DOBRA_IMINENTE_30'::text
            WHEN (pa.data_limite_concessao - CURRENT_DATE) <= 60 THEN 'DOBRA_IMINENTE_60'::text
            ELSE 'OK'::text
        END AS severidade
   FROM periodos_aquisitivos pa
     JOIN colaboradores c ON c.id = pa.colaborador_id
  WHERE COALESCE(pa.perdeu_direito, false) = false AND COALESCE(pa.dias_direito, 0) > 0 AND (pa.data_limite_concessao - CURRENT_DATE) <= 60
UNION ALL
 SELECT NULL::uuid AS periodo_aquisitivo_id,
    f.colaborador_id,
    f.empresa_id,
    c.nome_completo AS colaborador,
    NULL::date AS aquisitivo_inicio,
    NULL::date AS aquisitivo_fim,
    NULL::date AS data_limite_concessao,
    f.dias_gozo AS dias_direito,
    false AS em_dobra,
    false AS perdeu_direito,
    f.data_inicio - f.data_pagamento AS dias_para_limite,
    'PAGAMENTO_ATRASADO_ART_145'::text AS severidade
   FROM ferias f
     JOIN colaboradores c ON c.id = f.colaborador_id
  WHERE f.data_pagamento IS NOT NULL AND f.data_inicio IS NOT NULL AND (f.data_inicio - f.data_pagamento) < 2 AND COALESCE(f.cancelado, false) = false AND (f.status::text = ANY (ARRAY['aprovada'::character varying::text, 'concluida'::character varying::text, 'em_gozo'::character varying::text]));
```

## public.v_ferias_folha_reconciliacao (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.eventos_variaveis, public.ferias |
| populada | n/a |
| comentário |  |


```sql
SELECT f.id AS ferias_id,
    f.empresa_id,
    f.colaborador_id,
    c.nome_completo AS colaborador_nome,
    f.data_inicio,
    f.data_fim,
    f.status,
    f.enviado_contabilidade,
    date_trunc('month'::text, f.data_inicio::timestamp with time zone)::date AS competencia,
    (COALESCE(f.valor_ferias, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_terco, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_abono, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_terco_abono, 0::numeric) > 0::numeric)::integer + (COALESCE(f.descontos_inss, 0::numeric) > 0::numeric)::integer + (COALESCE(f.descontos_irrf, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_adiantamento_13, 0::numeric) > 0::numeric)::integer AS rubricas_esperadas,
    COALESCE(ev.total, 0) AS rubricas_geradas,
        CASE
            WHEN COALESCE(f.enviado_contabilidade, false) = false THEN 'pendente_envio'::text
            WHEN ((COALESCE(f.valor_ferias, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_terco, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_abono, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_terco_abono, 0::numeric) > 0::numeric)::integer + (COALESCE(f.descontos_inss, 0::numeric) > 0::numeric)::integer + (COALESCE(f.descontos_irrf, 0::numeric) > 0::numeric)::integer + (COALESCE(f.valor_adiantamento_13, 0::numeric) > 0::numeric)::integer) = COALESCE(ev.total, 0) THEN 'ok'::text
            ELSE 'divergente'::text
        END AS situacao
   FROM ferias f
     JOIN colaboradores c ON c.id = f.colaborador_id
     LEFT JOIN LATERAL ( SELECT count(*)::integer AS total
           FROM eventos_variaveis ev_1
          WHERE ev_1.origem_ferias_id = f.id) ev ON true
  WHERE f.status::text = 'aprovada'::text AND COALESCE(f.cancelado, false) = false;
```

## public.v_idempotency_metrics (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.idempotency_keys |
| populada | n/a |
| comentário |  |


```sql
SELECT endpoint,
    count(*) FILTER (WHERE created_at > (now() - '24:00:00'::interval)) AS total_24h,
    count(*) FILTER (WHERE created_at > (now() - '7 days'::interval)) AS total_7d,
    count(*) FILTER (WHERE status = 'completed'::text AND created_at > (now() - '24:00:00'::interval)) AS completed_24h,
    count(*) FILTER (WHERE status = 'pending'::text AND created_at > (now() - '24:00:00'::interval)) AS pending_24h,
    count(*) FILTER (WHERE status = 'failed'::text AND created_at > (now() - '24:00:00'::interval)) AS failed_24h,
    count(*) FILTER (WHERE response_status = 409 AND created_at > (now() - '24:00:00'::interval)) AS conflict_24h,
    round(100.0 * count(*) FILTER (WHERE status = 'failed'::text AND created_at > (now() - '24:00:00'::interval))::numeric / NULLIF(count(*) FILTER (WHERE created_at > (now() - '24:00:00'::interval)), 0)::numeric, 2) AS failure_rate_pct_24h,
    max(created_at) AS last_seen_at
   FROM idempotency_keys
  GROUP BY endpoint;
```

## public.v_login_anomalies (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.v_login_anomalies_email, public.v_login_anomalies_ip |
| populada | n/a |
| comentário | P3-057: Anomalias de login (brute force) combinadas IP+email. Threshold: >=3 falhas/min. Atualizada a cada query. |


```sql
SELECT 'ip'::text AS anomaly_type,
    v_login_anomalies_ip.ip_address AS identifier,
    v_login_anomalies_ip.failed_attempts,
    v_login_anomalies_ip.successful_attempts,
    v_login_anomalies_ip.failure_rate_pct,
    v_login_anomalies_ip.first_attempt,
    v_login_anomalies_ip.last_attempt,
    NULLIF(v_login_anomalies_ip.failures_per_minute_proj, 'NaN'::numeric) AS failures_per_minute,
    v_login_anomalies_ip.last_failure_reason,
    NULL::text AS last_ip,
    NULL::text AS ip_type
   FROM v_login_anomalies_ip
UNION ALL
 SELECT 'email'::text AS anomaly_type,
    v_login_anomalies_email.email AS identifier,
    v_login_anomalies_email.failed_attempts,
    v_login_anomalies_email.successful_attempts,
    v_login_anomalies_email.failure_rate_pct,
    v_login_anomalies_email.first_attempt,
    v_login_anomalies_email.last_attempt,
    NULLIF(v_login_anomalies_email.failures_per_minute_proj, 'NaN'::numeric) AS failures_per_minute,
    v_login_anomalies_email.last_failure_reason,
    v_login_anomalies_email.last_ip,
    NULL::text AS ip_type
   FROM v_login_anomalies_email
  ORDER BY 3 DESC, 7 DESC;
```

## public.v_login_anomalies_email (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.login_attempts |
| populada | n/a |
| comentário | P3-057: Anomalias por email — >3 falhas em 1h projetado >=3/min. |


```sql
SELECT email,
    count(*) AS total_attempts,
    count(*) FILTER (WHERE success = false) AS failed_attempts,
    count(*) FILTER (WHERE success = true) AS successful_attempts,
    round(count(*) FILTER (WHERE success = false)::numeric / NULLIF(count(*), 0)::numeric * 100::numeric, 2) AS failure_rate_pct,
    min(created_at) AS first_attempt,
    max(created_at) AS last_attempt,
    count(*) FILTER (WHERE success = false)::numeric / NULLIF(GREATEST(EXTRACT(epoch FROM max(created_at) - min(created_at)) / 60::numeric, 1::numeric), 0::numeric) AS failures_per_minute_proj,
    ( SELECT la2.ip_address
           FROM login_attempts la2
          WHERE la2.email = la1.email
          ORDER BY la2.created_at DESC
         LIMIT 1) AS last_ip,
    ( SELECT la2.failure_reason
           FROM login_attempts la2
          WHERE la2.email = la1.email
          ORDER BY la2.created_at DESC
         LIMIT 1) AS last_failure_reason
   FROM login_attempts la1
  WHERE created_at >= (now() - '01:00:00'::interval)
  GROUP BY email
 HAVING count(*) FILTER (WHERE success = false) >= 3 AND (count(*) FILTER (WHERE success = false)::double precision / NULLIF(GREATEST(EXTRACT(epoch FROM max(created_at) - min(created_at)) / 60::numeric, 1::numeric), 0::numeric)::double precision) >= 3::double precision
  ORDER BY (count(*) FILTER (WHERE success = false)) DESC;
```

## public.v_login_anomalies_ip (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.login_attempts |
| populada | n/a |
| comentário | P3-057: Anomalias por IP — >5 falhas em 1h projetado >=5/min. |


```sql
SELECT ip_address,
    count(*) AS total_attempts,
    count(*) FILTER (WHERE success = false) AS failed_attempts,
    count(*) FILTER (WHERE success = true) AS successful_attempts,
    round(count(*) FILTER (WHERE success = false)::numeric / NULLIF(count(*), 0)::numeric * 100::numeric, 2) AS failure_rate_pct,
    min(created_at) AS first_attempt,
    max(created_at) AS last_attempt,
    max(created_at) - min(created_at) AS window_duration,
        CASE
            WHEN (max(created_at) - min(created_at)) < '00:01:00'::interval THEN count(*) FILTER (WHERE success = false)::numeric / NULLIF(EXTRACT(epoch FROM max(created_at) - min(created_at)), 0::numeric) / 60::numeric
            ELSE count(*) FILTER (WHERE success = false)::numeric / NULLIF(EXTRACT(epoch FROM max(created_at) - min(created_at)) / 60::numeric, 0::numeric)
        END AS failures_per_minute_proj,
    ( SELECT la2.failure_reason
           FROM login_attempts la2
          WHERE la2.ip_address = la1.ip_address
          ORDER BY la2.created_at DESC
         LIMIT 1) AS last_failure_reason,
        CASE
            WHEN ip_address ~ '^10\.'::text OR ip_address ~ '^172\.(1[6-9]|2[0-9]|3[0-1])\.'::text OR ip_address ~ '^192\.168\.'::text THEN 'internal'::text
            WHEN ip_address = '127.0.0.1'::text OR ip_address = '::1'::text THEN 'localhost'::text
            ELSE 'external'::text
        END AS ip_type
   FROM login_attempts la1
  WHERE created_at >= (now() - '01:00:00'::interval)
  GROUP BY ip_address
 HAVING count(*) FILTER (WHERE success = false) >= 5 AND (count(*) FILTER (WHERE success = false)::double precision / NULLIF(GREATEST(EXTRACT(epoch FROM max(created_at) - min(created_at)) / 60::numeric, 1::numeric), 0::numeric)::double precision) >= 5::double precision
  ORDER BY (count(*) FILTER (WHERE success = false)) DESC, (max(created_at)) DESC;
```

## public.v_passivo_summary (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | public.mv_passivo_trabalhista |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    count(*) AS total_colaboradores,
    sum(total_passivo)::numeric(15,2) AS total_passivo_empresa,
    sum(provisao_ferias)::numeric(15,2) AS total_ferias,
    sum(provisao_13)::numeric(15,2) AS total_13,
    sum(provisao_mensal_fgts)::numeric(15,2) AS total_fgts_mensal,
    sum(provisao_multa_fgts)::numeric(15,2) AS total_multa_fgts,
    sum(provisao_inss_patronal)::numeric(15,2) AS total_inss_patronal,
    sum(total_provisao_mensal)::numeric(15,2) AS total_provisao_mensal,
    avg(total_passivo / NULLIF(salario_base, 0::numeric))::numeric(5,2) AS meses_salarios_passivo,
    max(updated_at) AS ultimo_calculo,
    count(
        CASE
            WHEN is_desligado THEN 1
            ELSE NULL::integer
        END) AS desligados_com_passivo
   FROM mv_passivo_trabalhista
  GROUP BY empresa_id;
```

## public.v_pii_access_suspeitos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.pii_access_logs |
| populada | n/a |
| comentário |  |


```sql
SELECT user_id,
    empresa_id,
    tabela,
    acao,
    date_trunc('hour'::text, created_at) AS janela,
    sum(registro_count) AS total_registros,
    count(*) AS total_eventos,
    max(created_at) AS ultimo_evento
   FROM pii_access_logs
  WHERE created_at > (now() - '24:00:00'::interval)
  GROUP BY user_id, empresa_id, tabela, acao, (date_trunc('hour'::text, created_at))
 HAVING sum(registro_count) > 200 OR (acao = ANY (ARRAY['export'::text, 'download'::text])) AND sum(registro_count) > 50;
```

## public.v_security_brute_force_targets (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.login_attempts |
| populada | n/a |
| comentário |  |


```sql
SELECT email,
    count(*) AS failure_count,
    max(created_at) AS last_attempt
   FROM login_attempts
  WHERE success = false AND created_at > (now() - '24:00:00'::interval)
  GROUP BY email
 HAVING count(*) >= 3
  ORDER BY (count(*)) DESC
 LIMIT 20;
```

## public.v_security_dashboard (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.audit_log, public.login_attempts, public.rate_limit_logs |
| populada | n/a |
| comentário | Admin-facing security metrics: failed logins, rate limits, active sessions, deletions. |


```sql
SELECT 'login_failures_24h'::text AS metric,
    count(*)::text AS value
   FROM login_attempts
  WHERE login_attempts.success = false AND login_attempts.created_at > (now() - '24:00:00'::interval)
UNION ALL
 SELECT 'rate_limit_hits_24h'::text AS metric,
    count(*)::text AS value
   FROM rate_limit_logs
  WHERE rate_limit_logs.created_at > (now() - '24:00:00'::interval)
UNION ALL
 SELECT 'active_sessions'::text AS metric,
    count(DISTINCT audit_log.user_id)::text AS value
   FROM audit_log
  WHERE (audit_log.acao = ANY (ARRAY['INSERT'::text, 'UPDATE'::text])) AND audit_log.created_at > (now() - '01:00:00'::interval)
UNION ALL
 SELECT 'data_deletions_7d'::text AS metric,
    count(*)::text AS value
   FROM audit_log
  WHERE audit_log.acao = 'DELETE'::text AND audit_log.created_at > (now() - '7 days'::interval);
```

## public.v_slow_queries_top50 (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | extensions.pg_stat_statements |
| populada | n/a |
| comentário |  |


```sql
SELECT query_sample,
    calls,
    mean_ms,
    max_ms,
    total_ms,
    stddev_ms,
    rows,
    cache_hit_pct
   FROM ( SELECT "substring"(pss.query, 1, 500) AS query_sample,
            pss.calls,
            round(pss.mean_exec_time::numeric, 2) AS mean_ms,
            round(pss.max_exec_time::numeric, 2) AS max_ms,
            round(pss.total_exec_time::numeric, 2) AS total_ms,
            round(pss.stddev_exec_time::numeric, 2) AS stddev_ms,
            pss.rows,
            round(pss.shared_blks_hit::numeric / NULLIF(pss.shared_blks_hit + pss.shared_blks_read, 0)::numeric * 100::numeric, 2) AS cache_hit_pct
           FROM extensions.pg_stat_statements pss
          WHERE pss.query !~~* '%pg_stat_statements%'::text AND pss.query !~~* '%pg_catalog%'::text
          ORDER BY pss.total_exec_time DESC
         LIMIT 50) painel
  WHERE CURRENT_USER <> 'authenticated'::name OR is_admin(auth.uid());
```

## public.v_system_health (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | pg_catalog.pg_tables, public.audit_log_unified, public.security_alerts |
| populada | n/a |
| comentário |  |


```sql
SELECT ( SELECT count(*) AS count
           FROM pg_tables t
          WHERE t.schemaname = 'public'::name AND (EXISTS ( SELECT 1
                   FROM pg_class c
                     JOIN pg_namespace n ON n.oid = c.relnamespace
                  WHERE n.nspname = 'public'::name AND c.relname = t.tablename AND c.relrowsecurity))) AS tables_with_rls,
    ( SELECT count(*) AS count
           FROM pg_tables
          WHERE pg_tables.schemaname = 'public'::name) AS tables_total,
    ( SELECT count(*) AS count
           FROM audit_log_unified) AS audit_events_total,
    ( SELECT max(audit_log_unified.occurred_at) AS max
           FROM audit_log_unified) AS audit_last_event_at,
    ( SELECT count(*) AS count
           FROM security_alerts
          WHERE security_alerts.resolved_at IS NULL) AS security_alerts_open,
    ( SELECT count(*) AS count
           FROM ( SELECT c.conrelid,
                    c.conkey::integer[] AS keys
                   FROM pg_constraint c
                  WHERE c.contype = 'f'::"char" AND c.connamespace = 'public'::regnamespace::oid
                EXCEPT
                 SELECT c.conrelid,
                    c.conkey::integer[] AS conkey
                   FROM pg_constraint c
                     JOIN pg_index i ON i.indrelid = c.conrelid AND c.conkey::integer[] <@ i.indkey::integer[]
                  WHERE c.contype = 'f'::"char" AND c.connamespace = 'public'::regnamespace::oid) missing) AS fks_without_index,
    now() AS snapshot_at
  WHERE has_role(auth.uid(), 'admin'::app_role);
```

## public.v_telemetry_last_hour (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.query_telemetry |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    table_name,
    operation,
    severity,
    count(*) AS query_count,
    avg(duration_ms)::integer AS avg_ms,
    max(duration_ms) AS max_ms,
    count(*) FILTER (WHERE severity = ANY (ARRAY['error'::text, 'fatal'::text])) AS error_count
   FROM query_telemetry
  WHERE empresa_id IS NOT NULL AND created_at >= (now() - '01:00:00'::interval)
  GROUP BY empresa_id, table_name, operation, severity;
```

## public.v_telemetry_slow_queries (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.query_telemetry |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    empresa_id,
    created_at,
    user_id,
    table_name,
    operation,
    duration_ms,
    severity
   FROM query_telemetry
  WHERE empresa_id IS NOT NULL AND created_at >= (now() - '01:00:00'::interval) AND duration_ms > 5000
  ORDER BY created_at DESC;
```

## public.vw_alertas_compensacao (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.banco_horas, public.colaboradores_publicos, public.config_afastamentos |
| populada | n/a |
| comentário |  |


```sql
SELECT bh.colaborador_id,
    c.nome_completo,
    bh.empresa_id,
    sum(
        CASE
            WHEN bh.tipo::text = 'credito'::text THEN split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0)
            ELSE - (split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0))
        END) AS saldo_minutos,
        CASE
            WHEN sum(
            CASE
                WHEN bh.tipo::text = 'credito'::text THEN split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0)
                ELSE - (split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0))
            END) < '-480'::integer THEN 'critico'::text
            WHEN sum(
            CASE
                WHEN bh.tipo::text = 'credito'::text THEN split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0)
                ELSE - (split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0))
            END) < '-240'::integer THEN 'alerta'::text
            ELSE 'normal'::text
        END AS nivel_alerta
   FROM banco_horas bh
     JOIN colaboradores_publicos c ON c.id = bh.colaborador_id
  GROUP BY bh.colaborador_id, c.nome_completo, bh.empresa_id
 HAVING sum(
        CASE
            WHEN bh.tipo::text = 'credito'::text THEN split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0)
            ELSE - (split_part(bh.horas::text, ':'::text, 1)::integer * 60 + COALESCE(split_part(bh.horas::text, ':'::text, 2)::integer, 0))
        END) < 0;
```

## public.vw_alertas_rh (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.notificacoes |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    user_id,
    tipo,
    titulo,
    mensagem,
    entidade_tipo,
    entidade_id,
    lida,
    data_referencia,
    created_at,
    empresa_id
   FROM notificacoes
  WHERE lida = false;
```

## public.vw_banco_horas_saldo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.banco_horas, public.colaboradores_publicos |
| populada | n/a |
| comentário |  |


```sql
SELECT bh.colaborador_id,
    c.nome_completo,
    c.empresa_id,
    sum(
        CASE
            WHEN bh.tipo::text = 'credito'::text THEN 1
            ELSE '-1'::integer
        END::numeric * EXTRACT(epoch FROM bh.horas) / 3600::numeric) AS saldo_horas,
    max(bh.data) AS ultima_movimentacao
   FROM banco_horas bh
     JOIN colaboradores_publicos c ON c.id = bh.colaborador_id
  GROUP BY bh.colaborador_id, c.nome_completo, c.empresa_id;
```

## public.vw_batidas_dia (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.batidas_ponto, public.colaboradores_publicos |
| populada | n/a |
| comentário |  |


```sql
SELECT bp.id,
    bp.colaborador_id,
    bp.data,
    bp.hora,
    bp.ordem,
    bp.tipo,
    bp.origem,
    bp.ajustado,
    bp.latitude,
    bp.longitude,
    bp.dentro_raio,
    bp.empresa_id,
    c.nome_completo,
    c.foto_url,
    c.departamento
   FROM batidas_ponto bp
     JOIN colaboradores_publicos c ON c.id = bp.colaborador_id
  WHERE bp.desconsiderada_em IS NULL;
```

## public.vw_batidas_resumo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.batidas_ponto, public.colaboradores_publicos |
| populada | n/a |
| comentário |  |


```sql
SELECT bp.colaborador_id,
    c.nome_completo,
    bp.data,
    bp.empresa_id,
    jsonb_agg(jsonb_build_object('ordem', bp.ordem, 'hora', bp.hora::text, 'tipo', bp.tipo) ORDER BY bp.hora, bp.ordem) AS batidas,
    count(*) AS total_batidas,
    min(
        CASE
            WHEN bp.tipo = 'entrada'::text THEN bp.hora
            ELSE NULL::time without time zone
        END)::text AS primeira_entrada,
    max(
        CASE
            WHEN bp.tipo = 'saida'::text THEN bp.hora
            ELSE NULL::time without time zone
        END)::text AS ultima_saida
   FROM batidas_ponto bp
     JOIN colaboradores_publicos c ON c.id = bp.colaborador_id
  WHERE bp.desconsiderada_em IS NULL
  GROUP BY bp.colaborador_id, c.nome_completo, bp.data, bp.empresa_id;
```

## public.vw_cadastro_incompleto (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    nome_completo,
    empresa_id,
    status,
    array_remove(ARRAY[
        CASE
            WHEN cpf IS NULL OR cpf = ''::text THEN 'CPF'::text
            ELSE NULL::text
        END,
        CASE
            WHEN rg IS NULL OR rg = ''::text THEN 'RG'::text
            ELSE NULL::text
        END,
        CASE
            WHEN email IS NULL OR email = ''::text THEN 'Email'::text
            ELSE NULL::text
        END,
        CASE
            WHEN celular IS NULL OR celular = ''::text THEN 'Celular'::text
            ELSE NULL::text
        END,
        CASE
            WHEN cep IS NULL OR cep = ''::text THEN 'CEP'::text
            ELSE NULL::text
        END,
        CASE
            WHEN pis_pasep IS NULL OR pis_pasep = ''::text THEN 'PIS'::text
            ELSE NULL::text
        END,
        CASE
            WHEN data_nascimento IS NULL THEN 'Data Nascimento'::text
            ELSE NULL::text
        END], NULL::text) AS campos_faltantes,
    array_length(array_remove(ARRAY[
        CASE
            WHEN cpf IS NULL OR cpf = ''::text THEN 'CPF'::text
            ELSE NULL::text
        END,
        CASE
            WHEN rg IS NULL OR rg = ''::text THEN 'RG'::text
            ELSE NULL::text
        END,
        CASE
            WHEN email IS NULL OR email = ''::text THEN 'Email'::text
            ELSE NULL::text
        END,
        CASE
            WHEN celular IS NULL OR celular = ''::text THEN 'Celular'::text
            ELSE NULL::text
        END,
        CASE
            WHEN cep IS NULL OR cep = ''::text THEN 'CEP'::text
            ELSE NULL::text
        END,
        CASE
            WHEN pis_pasep IS NULL OR pis_pasep = ''::text THEN 'PIS'::text
            ELSE NULL::text
        END,
        CASE
            WHEN data_nascimento IS NULL THEN 'Data Nascimento'::text
            ELSE NULL::text
        END], NULL::text), 1) AS total_faltantes
   FROM colaboradores c
  WHERE status = 'ativo'::status_colaborador AND (cpf IS NULL OR cpf = ''::text OR rg IS NULL OR rg = ''::text OR email IS NULL OR email = ''::text OR pis_pasep IS NULL OR pis_pasep = ''::text)
  ORDER BY (array_length(array_remove(ARRAY[
        CASE
            WHEN cpf IS NULL OR cpf = ''::text THEN 'CPF'::text
            ELSE NULL::text
        END,
        CASE
            WHEN rg IS NULL OR rg = ''::text THEN 'RG'::text
            ELSE NULL::text
        END,
        CASE
            WHEN email IS NULL OR email = ''::text THEN 'Email'::text
            ELSE NULL::text
        END,
        CASE
            WHEN celular IS NULL OR celular = ''::text THEN 'Celular'::text
            ELSE NULL::text
        END,
        CASE
            WHEN cep IS NULL OR cep = ''::text THEN 'CEP'::text
            ELSE NULL::text
        END,
        CASE
            WHEN pis_pasep IS NULL OR pis_pasep = ''::text THEN 'PIS'::text
            ELSE NULL::text
        END,
        CASE
            WHEN data_nascimento IS NULL THEN 'Data Nascimento'::text
            ELSE NULL::text
        END], NULL::text), 1)) DESC NULLS LAST;
```

## public.vw_colaboradores_completo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.empresas |
| populada | n/a |
| comentário | Leitura entre sistemas: situacao de acesso (ativo ou desligado, com a data). Nao acrescentar ferias, afastamento nem motivo. So a conta de servico le; as telas usam colaboradores_publicos. |


```sql
SELECT c.id,
    c.nome_completo,
    c.cpf,
    c.email_corporativo,
    c.data_admissao,
        CASE
            WHEN c.status::text = 'desligado'::text THEN c.status
            ELSE 'ativo'::status_colaborador
        END AS status,
    e.nome_fantasia AS empresa_nome,
    c.departamento AS departamento_nome,
    c.cargo AS cargo_nome,
    c.empresa_id,
        CASE
            WHEN c.status::text = 'desligado'::text THEN c.data_desligamento
            ELSE NULL::date
        END AS data_desligamento
   FROM colaboradores c
     LEFT JOIN empresas e ON e.id = c.empresa_id
  WHERE c.status::text = ANY (ARRAY['ativo'::text, 'ferias'::text, 'afastado'::text, 'desligado'::text]);
```

## public.vw_colaboradores_situacao_cadastro (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.cargos, public.colaboradores, public.colaboradores_conferencia, public.departamentos, public.feriados |
| populada | n/a |
| comentário | O que falta em cada cadastro: para ativar (obrigatorios) e para completar. Vale a RLS de colaboradores. |


```sql
SELECT id AS colaborador_id,
    empresa_id,
    nome_completo,
    status,
    cadastro_incompleto,
    array_remove(ARRAY[
        CASE
            WHEN cpf IS NULL THEN 'cpf'::text
            ELSE NULL::text
        END,
        CASE
            WHEN nome_mae IS NULL THEN 'nome_mae'::text
            ELSE NULL::text
        END,
        CASE
            WHEN data_admissao IS NULL THEN 'data_admissao'::text
            ELSE NULL::text
        END,
        CASE
            WHEN tipo_contrato IS NULL THEN 'tipo_contrato'::text
            ELSE NULL::text
        END,
        CASE
            WHEN NOT salario_base > 0::numeric AND (COALESCE(tipo_contrato::text, ''::text) <> ALL (ARRAY['pj'::text, 'representante'::text])) THEN 'salario_base'::text
            ELSE NULL::text
        END], NULL::text) AS falta_para_ativar,
    array_remove(ARRAY[
        CASE
            WHEN cargo = 'A definir'::text OR cargo_id IS NULL THEN 'cargo'::text
            ELSE NULL::text
        END,
        CASE
            WHEN departamento = 'A definir'::text THEN 'departamento'::text
            ELSE NULL::text
        END,
        CASE
            WHEN unidade IS NULL THEN 'unidade'::text
            ELSE NULL::text
        END,
        CASE
            WHEN jornada_id IS NULL AND (horario_entrada IS NULL OR horario_saida IS NULL) AND (COALESCE(tipo_contrato::text, ''::text) <> ALL (ARRAY['pj'::text, 'representante'::text])) AND NOT (EXISTS ( SELECT 1
               FROM departamentos d
              WHERE d.empresa_id = c.empresa_id AND lower(btrim(d.nome)) = lower(btrim(c.departamento)) AND d.ativo IS NOT FALSE AND num_nulls(d.expediente_dias, d.expediente_entrada, d.expediente_saida, d.expediente_intervalo_minutos) = 0)) THEN 'jornada_id'::text
            ELSE NULL::text
        END,
        CASE
            WHEN pis_pasep IS NULL AND (COALESCE(tipo_contrato::text, ''::text) <> ALL (ARRAY['pj'::text, 'representante'::text])) THEN 'pis_pasep'::text
            ELSE NULL::text
        END,
        CASE
            WHEN data_nascimento IS NULL THEN 'data_nascimento'::text
            ELSE NULL::text
        END,
        CASE
            WHEN status = 'desligado'::status_colaborador AND data_desligamento IS NULL THEN 'data_desligamento'::text
            ELSE NULL::text
        END,
        CASE
            WHEN (COALESCE(tipo_contrato::text, ''::text) <> ALL (ARRAY['pj'::text, 'representante'::text])) AND NOT (EXISTS ( SELECT 1
               FROM local_do_colaborador(c.id) l(uf, cidade)
                 JOIN feriados f ON f.tipo::text = 'municipal'::text AND (f.empresa_id = c.empresa_id OR f.empresa_id IS NULL)
              WHERE l.cidade IS NOT NULL AND feriado_vale_em(f.uf::text, f.cidade::text, l.uf, l.cidade))) THEN 'cidade_do_departamento'::text
            ELSE NULL::text
        END,
        CASE
            WHEN empregador_id IS NULL AND (COALESCE(tipo_contrato::text, ''::text) <> ALL (ARRAY['pj'::text, 'representante'::text])) THEN 'empregador_id'::text
            ELSE NULL::text
        END,
        CASE
            WHEN usa_sistema IS NULL THEN 'usa_sistema'::text
            ELSE NULL::text
        END,
        CASE
            WHEN usa_sistema AND colaborador_email_corporativo(c.*) IS NULL THEN 'email_corporativo'::text
            ELSE NULL::text
        END,
        CASE
            WHEN usa_sistema AND (EXISTS ( SELECT 1
               FROM colaboradores o
              WHERE o.id <> c.id AND o.status <> 'desligado'::status_colaborador AND colaborador_email_corporativo(o.*) = colaborador_email_corporativo(c.*))) THEN 'email_corporativo_repetido'::text
            ELSE NULL::text
        END,
        CASE
            WHEN tipo_contrato IS NOT NULL AND (( SELECT k.tipo_contrato_padrao
               FROM cargos k
              WHERE k.id = c.cargo_id)) <> tipo_contrato THEN 'tipo_contrato_do_cargo'::text
            ELSE NULL::text
        END], NULL::text) AS falta_completar,
    ( SELECT count(*) AS count
           FROM colaboradores_conferencia f
          WHERE f.colaborador_id = c.id AND f.situacao = 'pendente'::text) AS conferencias_pendentes
   FROM colaboradores c
  WHERE NOT COALESCE(metadata, '{}'::jsonb) ? 'arquivado'::text;
```

## public.vw_dashboard_time (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores_publicos |
| populada | n/a |
| comentário |  |


```sql
SELECT empresa_id,
    count(*) AS total_colaboradores,
    count(*) FILTER (WHERE status::text = 'ativo'::text) AS ativos,
        CASE
            WHEN count(*) FILTER (WHERE status::text = 'ausente'::text) = 0 THEN count(*) FILTER (WHERE status::text = 'afastado'::text)
            ELSE NULL::bigint
        END AS afastados,
    count(*) FILTER (WHERE status::text = ANY (ARRAY['ferias'::text, 'afastado'::text, 'ausente'::text])) AS ausentes
   FROM colaboradores_publicos
  GROUP BY empresa_id;
```

## public.vw_espelho_ponto_mensal (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.batidas_ponto, public.colaboradores_publicos |
| populada | n/a |
| comentário |  |


```sql
SELECT bp.colaborador_id,
    bp.data,
    min(bp.hora) FILTER (WHERE bp.tipo = 'entrada'::text) AS entrada_1,
    max(bp.hora) FILTER (WHERE bp.tipo = 'saida'::text) AS saida_1,
    count(bp.id) AS total_batidas,
    c.empresa_id
   FROM batidas_ponto bp
     JOIN colaboradores_publicos c ON bp.colaborador_id = c.id
  WHERE bp.desconsiderada_em IS NULL
  GROUP BY bp.colaborador_id, bp.data, c.empresa_id;
```

## public.vw_faltas_mensal (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.faltas |
| populada | n/a |
| comentário |  |


```sql
SELECT to_char(data::timestamp with time zone, 'YYYY-MM'::text) AS mes,
    empresa_id,
    tipo,
    count(*) AS total,
    sum(dias_total) AS dias_total,
    count(*) FILTER (WHERE justificada = true) AS justificadas,
    count(*) FILTER (WHERE justificada = false OR justificada IS NULL) AS injustificadas
   FROM faltas f
  GROUP BY (to_char(data::timestamp with time zone, 'YYYY-MM'::text)), empresa_id, tipo;
```

## public.vw_feedbacks_360_versao (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.feedbacks_360 |
| populada | n/a |
| comentário |  |


```sql
SELECT id AS feedback_id,
    empresa_id,
    ciclo_id,
    avaliado_id,
    avaliador_id,
    tipo,
    status,
    potencial,
    updated_at,
    versao_avaliacao_feedback(id) AS versao_avaliacao
   FROM feedbacks_360 f;
```

## public.vw_ferias_resumo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.configuracoes, public.ferias |
| populada | n/a |
| comentário |  |


```sql
SELECT f.id,
    f.colaborador_id,
    f.data_inicio,
    f.data_fim,
    f.status,
    f.dias_gozo,
    f.dias_abono,
    f.empresa_id,
    c.nome_completo,
    c.departamento,
    c.cargo,
    c.data_admissao
   FROM ferias f
     JOIN colaboradores c ON c.id = f.colaborador_id;
```

## public.vw_folha_compliance (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.audit_log |
| populada | n/a |
| comentário | Tenant-scoped payroll compliance trail. Legacy CLOSE/REOPEN rows are normalized to PAYROLL_CLOSE/PAYROLL_REOPEN; security_invoker preserves audit_log RLS. |


```sql
SELECT id AS audit_id,
    created_at AS event_at,
        CASE acao
            WHEN 'CLOSE'::text THEN 'PAYROLL_CLOSE'::text
            WHEN 'REOPEN'::text THEN 'PAYROLL_REOPEN'::text
            ELSE acao
        END AS acao,
    registro_id AS folha_id,
    COALESCE(empresa_id,
        CASE
            WHEN COALESCE(dados_novos ->> 'empresaId'::text, dados_novos ->> 'empresa_id'::text, ''::text) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text THEN COALESCE(dados_novos ->> 'empresaId'::text, dados_novos ->> 'empresa_id'::text)::uuid
            ELSE NULL::uuid
        END) AS empresa_id,
    COALESCE(dados_novos ->> 'competencia'::text, (dados_novos -> 'integritySnapshot'::text) ->> 'competencia'::text) AS competencia,
    NULLIF(dados_novos ->> 'version_nova'::text, ''::text)::integer AS version_nova,
    NULLIF(dados_novos ->> 'version_anterior'::text, ''::text)::integer AS version_anterior,
    COALESCE(dados_novos ->> 'audit_hash'::text, dados_novos ->> 'integrity_hash'::text) AS integrity_hash,
    NULLIF(dados_novos ->> 'total_proventos'::text, ''::text)::numeric AS total_proventos,
    NULLIF(dados_novos ->> 'total_descontos'::text, ''::text)::numeric AS total_descontos,
    NULLIF(dados_novos ->> 'total_liquido'::text, ''::text)::numeric AS total_liquido,
    NULLIF(dados_novos ->> 'total_fgts'::text, ''::text)::numeric AS total_fgts,
    NULLIF(dados_novos ->> 'holerites_count'::text, ''::text)::integer AS holerites_count,
    NULLIF(dados_novos ->> 'itens_count'::text, ''::text)::integer AS itens_count,
    dados_novos ->> 'motivo'::text AS motivo,
    (dados_novos ->> 'override_esocial'::text)::boolean AS override_esocial,
    user_id,
    user_email,
    ip_address,
    dados_novos
   FROM audit_log a
  WHERE tabela = 'folhas_pagamento'::text AND (acao = ANY (ARRAY['PAYROLL_CALC'::text, 'PAYROLL_CLOSE'::text, 'PAYROLL_REOPEN'::text, 'CLOSE'::text, 'REOPEN'::text]));
```

## public.vw_folha_ponto_mensal (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores_publicos, public.registros_ponto |
| populada | n/a |
| comentário |  |


```sql
SELECT rp.colaborador_id,
    c.nome_completo,
    c.empresa_id,
    c.departamento,
    to_char(rp.data::timestamp with time zone, 'YYYY-MM'::text) AS mes_referencia,
    count(*) AS dias_trabalhados,
    count(*) FILTER (WHERE rp.entrada_1 IS NOT NULL AND rp.saida_1 IS NOT NULL) AS dias_completos
   FROM registros_ponto rp
     JOIN colaboradores_publicos c ON c.id = rp.colaborador_id
  GROUP BY rp.colaborador_id, c.nome_completo, c.empresa_id, c.departamento, (to_char(rp.data::timestamp with time zone, 'YYYY-MM'::text));
```

## public.vw_kpi_absenteismo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.configuracoes_alertas, public.faltas |
| populada | n/a |
| comentário |  |


```sql
SELECT to_char(data::timestamp with time zone, 'YYYY-MM'::text) AS mes,
    count(*) AS total_faltas,
    sum(dias_total) AS dias_faltados,
    empresa_id
   FROM faltas f
  WHERE data >= (CURRENT_DATE - '1 year'::interval)
  GROUP BY (to_char(data::timestamp with time zone, 'YYYY-MM'::text)), empresa_id
  ORDER BY (to_char(data::timestamp with time zone, 'YYYY-MM'::text));
```

## public.vw_kpi_beneficios_custo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.beneficios |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo,
    empresa_id,
    count(*) AS total_beneficios,
    sum(COALESCE(valor, 0::numeric)) AS valor_total,
    sum(COALESCE(valor_empresa, 0::numeric)) AS custo_empresa,
    sum(COALESCE(valor_colaborador, 0::numeric)) AS custo_colaborador,
    count(DISTINCT colaborador_id) AS colaboradores_vinculados
   FROM beneficios b
  WHERE ativo = true
  GROUP BY tipo, empresa_id;
```

## public.vw_kpi_ponto_resumo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores_publicos, public.configuracoes_alertas, public.registros_ponto |
| populada | n/a |
| comentário |  |


```sql
SELECT rp.colaborador_id,
    c.nome_completo,
    c.empresa_id,
    to_char(rp.data::timestamp with time zone, 'YYYY-MM'::text) AS mes,
    count(*) AS dias_registrados,
    count(*) FILTER (WHERE rp.entrada_1 IS NOT NULL) AS dias_com_entrada,
    count(*) FILTER (WHERE rp.saida_1 IS NOT NULL) AS dias_com_saida
   FROM registros_ponto rp
     JOIN colaboradores_publicos c ON c.id = rp.colaborador_id
  GROUP BY rp.colaborador_id, c.nome_completo, c.empresa_id, (to_char(rp.data::timestamp with time zone, 'YYYY-MM'::text));
```

## public.vw_kpi_turnover (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.desligamentos |
| populada | n/a |
| comentário |  |


```sql
SELECT to_char(data_desligamento::timestamp with time zone, 'YYYY-MM'::text) AS mes,
    count(*) AS desligamentos_mes,
    ( SELECT count(*) AS count
           FROM colaboradores
          WHERE colaboradores.status = 'ativo'::status_colaborador) AS ativos_atual,
    round(count(*)::numeric / NULLIF(( SELECT count(*) AS count
           FROM colaboradores
          WHERE colaboradores.status = 'ativo'::status_colaborador), 0)::numeric * 100::numeric, 2) AS taxa_turnover
   FROM desligamentos d
  WHERE data_desligamento IS NOT NULL AND data_desligamento >= (CURRENT_DATE - '1 year'::interval)
  GROUP BY (to_char(data_desligamento::timestamp with time zone, 'YYYY-MM'::text))
  ORDER BY (to_char(data_desligamento::timestamp with time zone, 'YYYY-MM'::text));
```

## public.vw_matriz_nine_box (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.feedbacks_360 |
| populada | n/a |
| comentário |  |


```sql
SELECT f.avaliado_id,
    c.nome_completo,
    f.empresa_id,
    avg(f.performance)::numeric(3,2) AS media_performance,
    avg(f.potencial)::numeric(3,2) AS media_potencial,
    count(f.id) AS total_avaliacoes
   FROM feedbacks_360 f
     JOIN colaboradores c ON f.avaliado_id = c.id
  WHERE f.status = 'concluido'::text
  GROUP BY f.avaliado_id, c.nome_completo, f.empresa_id;
```

## public.vw_metricas_fila (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.configuracoes_esocial, public.fila_processamento |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo_tarefa,
    count(*) FILTER (WHERE status = 'completed'::text) AS sucessos,
    count(*) FILTER (WHERE status = 'failed'::text) AS falhas,
    avg(EXTRACT(epoch FROM updated_at - created_at)) AS tempo_medio_segundos
   FROM fila_processamento
  GROUP BY tipo_tarefa;
```

## public.vw_passivo_trabalhista_consolidado (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores, public.periodos_aquisitivos |
| populada | n/a |
| comentário |  |


```sql
SELECT c.id AS colaborador_id,
    c.nome_completo,
    c.salario_base,
    c.data_admissao,
    pa.data_inicio AS periodo_aquisitivo_inicio,
    pa.data_fim AS periodo_aquisitivo_fim,
    LEAST(30::numeric, floor(EXTRACT(day FROM now() - pa.data_inicio::timestamp with time zone) / 30::numeric) * 2.5) AS dias_direito,
    c.salario_base / 30::numeric * LEAST(30::numeric, floor(EXTRACT(day FROM now() - pa.data_inicio::timestamp with time zone) / 30::numeric) * 2.5) * 1.33 AS valor_ferias_projetado,
        CASE
            WHEN (pa.data_fim + '9 mons'::interval) < now() THEN 'critico'::text
            WHEN (pa.data_fim + '6 mons'::interval) < now() THEN 'alerta'::text
            ELSE 'normal'::text
        END AS status_risco_ferias
   FROM colaboradores c
     JOIN periodos_aquisitivos pa ON c.id = pa.colaborador_id
  WHERE c.status = 'ativo'::status_colaborador AND pa.status::text = 'aberto'::text;
```

## public.vw_saldo_compensacao_mensal (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.colaboradores_publicos, public.registros_ponto |
| populada | n/a |
| comentário |  |


```sql
SELECT rp.colaborador_id,
    c.nome_completo,
    rp.empresa_id,
    to_char(rp.data::timestamp with time zone, 'YYYY-MM'::text) AS competencia,
    count(*) AS dias_trabalhados,
    sum(EXTRACT(epoch FROM COALESCE(rp.horas_extras, '00:00:00'::interval))::integer / 60) AS minutos_extras,
    sum(EXTRACT(epoch FROM COALESCE(rp.horas_falta, '00:00:00'::interval))::integer / 60) AS minutos_falta,
    sum(COALESCE(rp.atraso_minutos, 0)) AS total_atrasos_minutos
   FROM registros_ponto rp
     JOIN colaboradores_publicos c ON c.id = rp.colaborador_id
  WHERE rp.horas_trabalhadas IS NOT NULL
  GROUP BY rp.colaborador_id, c.nome_completo, rp.empresa_id, (to_char(rp.data::timestamp with time zone, 'YYYY-MM'::text));
```
