-- Desfazer de 20261229180000_leitor_de_servico_ve_o_superior.sql
--
-- A migration so ACRESCENTA `supervisor_id` em public.colaboradores_publicos e regrava o GRANT.
--
-- ATENCAO: na estrutura real 11 views leem colaboradores_publicos (excecoes_ponto, pontos_abertos,
-- vw_batidas_dia, vw_batidas_resumo, vw_espelho_ponto_mensal, vw_folha_ponto_mensal, vw_kpi_ponto_resumo,
-- vw_saldo_compensacao_mensal, vw_alertas_compensacao, vw_banco_horas_saldo, vw_dashboard_time).
-- Por isso o desfazer NAO pode dar DROP VIEW: sem CASCADE falha, e com CASCADE levaria as 11 views junto,
-- apagando o ponto inteiro. Aqui as colunas sao tiradas uma a uma:
--   1. a view continua existindo; as 11 dependentes ficam intactas;
--   2. o DROP COLUMN na view (Postgres 15+) funciona porque o leitor que resta nao usa a coluna;
--   3. na 2a vez nao ha o que tirar e o script apenas confirma, sem falhar.

BEGIN;

\set ON_ERROR_STOP on

DO $volta$
DECLARE
  v_esperadas text[] := ARRAY['id','empresa_id','nome_completo','cargo','departamento','status','foto_url','matricula'];
  v_atuais text[];
BEGIN
  IF to_regclass('public.colaboradores_publicos') IS NULL THEN
    RAISE EXCEPTION 'colaboradores_publicos nao existe: confira antes de desfazer';
  END IF;

  SELECT array_agg(a.attname ORDER BY a.attnum) INTO v_atuais
    FROM pg_attribute a
   WHERE a.attrelid = 'public.colaboradores_publicos'::regclass
     AND a.attnum > 0 AND NOT a.attisdropped;

  IF v_atuais = v_esperadas THEN
    RAISE NOTICE 'colaboradores_publicos ja esta na lista anterior; nada a desfazer';
  ELSE
    -- Colunas que a migration acrescentou (e so elas) saem, uma por uma.
    IF 'supervisor_id' = ANY (v_atuais) THEN
      ALTER VIEW public.colaboradores_publicos DROP COLUMN supervisor_id;
    END IF;
    IF 'matricula' = ANY (v_atuais) AND NOT ('matricula' = ANY (v_esperadas)) THEN
      ALTER VIEW public.colaboradores_publicos DROP COLUMN matricula;
    END IF;

    SELECT array_agg(a.attname ORDER BY a.attnum) INTO v_atuais
      FROM pg_attribute a
     WHERE a.attrelid = 'public.colaboradores_publicos'::regclass
       AND a.attnum > 0 AND NOT a.attisdropped;

    IF v_atuais IS DISTINCT FROM v_esperadas THEN
      RAISE EXCEPTION 'desfazer parou: a lista ficou % e o esperado era %', v_atuais, v_esperadas;
    END IF;
  END IF;

  -- As 11 dependentes precisam continuar de pe.
  IF (SELECT count(*) FROM pg_depend d
        JOIN pg_rewrite r ON r.oid = d.objid
        JOIN pg_class c ON c.oid = r.ev_class
       WHERE d.refobjid = 'public.colaboradores_publicos'::regclass
         AND c.oid <> 'public.colaboradores_publicos'::regclass) < 11 THEN
    RAISE EXCEPTION 'sumiram views que leem colaboradores_publicos: o desfazer nao pode tirar nenhuma';
  END IF;
END
$volta$;

COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao, foto e matricula. RH e gestor veem a empresa; os demais, a si mesmos. Nao acrescentar dado pessoal.';

REVOKE ALL ON public.colaboradores_publicos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.colaboradores_publicos TO authenticated, service_role;

COMMIT;
