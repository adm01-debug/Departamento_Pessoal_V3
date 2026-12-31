-- Desfazer de 20261229180000_leitor_de_servico_ve_o_superior.sql
--
-- A migration so ACRESCENTA `supervisor_id` em public.colaboradores_publicos e regrava o GRANT.
--
-- POR QUE O DESFAZER E ASSIM (medido em ensaio sobre a estrutura real, 31/12/2026):
--   * na estrutura de producao 11 views leem colaboradores_publicos. `drop view` simples falha
--     ("cannot drop view colaboradores_publicos because other objects depend on it");
--   * `drop ... cascade` levaria as 11 -- e o ponto inteiro -- junto. Proibido;
--   * `alter view drop column` e `create or replace view` nao tiram coluna
--     ("This operation is not supported for views" / "cannot drop columns from view");
--   * sobra recriar a view e as dependentes na ordem. Tudo numa transacao: se uma falhar,
--     nada muda. As definicoes abaixo sao as da producao, copiadas de pg_get_viewdef.
--
-- Ao rodar de novo num banco ja revertido, o bloco final confirma e nao falha.

BEGIN;

\set ON_ERROR_STOP on

DO $guarda$
DECLARE
  v_esperadas text[] := ARRAY['id','empresa_id','nome_completo','cargo','departamento','status','foto_url','matricula'];
  v_atuais text[];
BEGIN
  IF to_regclass('public.colaboradores_publicos') IS NULL THEN
    RAISE EXCEPTION 'colaboradores_publicos nao existe: confira o estado real antes de desfazer';
  END IF;

  SELECT array_agg(a.attname ORDER BY a.attnum) INTO v_atuais
    FROM pg_attribute a
   WHERE a.attrelid = 'public.colaboradores_publicos'::regclass
     AND a.attnum > 0 AND NOT a.attisdropped;

  IF v_atuais = v_esperadas THEN
    RAISE NOTICE 'colaboradores_publicos ja esta na lista anterior; desfazer nao tem o que tirar';
  END IF;
END
$guarda$;

-- 1. Derruba as dependentes de dentro para fora (as que leem as outras primeiro).
DROP VIEW IF EXISTS public.pontos_abertos;
DROP VIEW IF EXISTS public.excecoes_ponto;
DROP VIEW IF EXISTS public.vw_saldo_compensacao_mensal;
DROP VIEW IF EXISTS public.vw_banco_horas_saldo;
DROP VIEW IF EXISTS public.vw_alertas_compensacao;
DROP VIEW IF EXISTS public.vw_kpi_ponto_resumo;
DROP VIEW IF EXISTS public.vw_dashboard_time;
DROP VIEW IF EXISTS public.vw_folha_ponto_mensal;
DROP VIEW IF EXISTS public.vw_espelho_ponto_mensal;
DROP VIEW IF EXISTS public.vw_batidas_resumo;
DROP VIEW IF EXISTS public.vw_batidas_dia;

-- 2. Devolve colaboradores_publicos a lista anterior (sem supervisor_id).
DROP VIEW IF EXISTS public.colaboradores_publicos;

CREATE VIEW public.colaboradores_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento, c.status, c.foto_url, c.matricula
  FROM public.colaboradores c
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated'
        AND (c.user_id = auth.uid() OR public.pode_gerir_pessoas(c.empresa_id)));

COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao, foto e matricula. RH e gestor veem a empresa; os demais, a si mesmos. Nao acrescentar dado pessoal.';

REVOKE ALL ON public.colaboradores_publicos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.colaboradores_publicos TO authenticated, service_role;

-- 3. Recria as 11 dependentes, na ordem, com as definicoes da producao.
CREATE OR REPLACE VIEW public.vw_batidas_dia AS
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

CREATE OR REPLACE VIEW public.vw_batidas_resumo AS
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

CREATE OR REPLACE VIEW public.vw_espelho_ponto_mensal AS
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

CREATE OR REPLACE VIEW public.vw_folha_ponto_mensal AS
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

CREATE OR REPLACE VIEW public.vw_dashboard_time AS
SELECT empresa_id,
    count(*) AS total_colaboradores,
    count(*) FILTER (WHERE status = 'ativo'::status_colaborador) AS ativos,
    count(*) FILTER (WHERE status = 'afastado'::status_colaborador) AS afastados
   FROM colaboradores_publicos
  GROUP BY empresa_id;

CREATE OR REPLACE VIEW public.vw_kpi_ponto_resumo AS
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

CREATE OR REPLACE VIEW public.vw_alertas_compensacao AS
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

CREATE OR REPLACE VIEW public.vw_banco_horas_saldo AS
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

CREATE OR REPLACE VIEW public.vw_saldo_compensacao_mensal AS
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

CREATE OR REPLACE VIEW public.excecoes_ponto AS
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

CREATE OR REPLACE VIEW public.pontos_abertos AS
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
DO $confere$
DECLARE
  v_esperadas text[] := ARRAY['id','empresa_id','nome_completo','cargo','departamento','status','foto_url','matricula'];
  v_atuais text[];
  v_dependentes integer;
BEGIN
  SELECT array_agg(a.attname ORDER BY a.attnum) INTO v_atuais
    FROM pg_attribute a
   WHERE a.attrelid = 'public.colaboradores_publicos'::regclass
     AND a.attnum > 0 AND NOT a.attisdropped;

  IF v_atuais IS DISTINCT FROM v_esperadas THEN
    RAISE EXCEPTION 'desfazer nao devolveu a lista anterior: ficou %', v_atuais;
  END IF;

  SELECT count(DISTINCT c.oid) INTO v_dependentes
    FROM pg_depend d
    JOIN pg_rewrite r ON r.oid = d.objid
    JOIN pg_class c ON c.oid = r.ev_class
   WHERE d.refobjid = 'public.colaboradores_publicos'::regclass
     AND c.relkind = 'v'
     AND c.oid <> 'public.colaboradores_publicos'::regclass;

  IF v_dependentes < 11 THEN
    RAISE EXCEPTION 'o desfazer derrubou views dependentes: sobraram %, o esperado era 11', v_dependentes;
  END IF;

  IF has_table_privilege('anon', 'public.colaboradores_publicos', 'SELECT') THEN
    RAISE EXCEPTION 'desfazer devolveu acesso de visitante a colaboradores_publicos';
  END IF;
END
$confere$;

COMMIT;
