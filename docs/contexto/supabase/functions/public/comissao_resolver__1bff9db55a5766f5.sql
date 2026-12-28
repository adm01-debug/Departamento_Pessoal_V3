CREATE OR REPLACE FUNCTION public.comissao_resolver(_empresa_id uuid, _colaborador_id uuid, _data date)
 RETURNS TABLE(percentual numeric, origem text, regra_id uuid, vigencia_inicio date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  WITH colab AS (
    -- Cargo na data: a ultima linha registrada entre as que ja tinham comecado; antes da primeira, a mais
    -- antiga; sem nenhuma, o do cadastro.
    SELECT c.id,
           CASE WHEN h.id IS NULL THEN c.cargo_id ELSE h.cargo_id END AS cargo_id,
           CASE WHEN h.id IS NULL THEN c.cargo ELSE h.cargo END AS cargo
      FROM public.colaboradores c
      LEFT JOIN LATERAL (
        SELECT x.id, x.cargo_id, x.cargo
          FROM public.colaborador_cargos_historico x
         WHERE x.colaborador_id = c.id AND x.empresa_id = _empresa_id
         ORDER BY (x.desde <= _data) DESC,
                  CASE WHEN x.desde <= _data THEN x.registrado_em END DESC,
                  x.desde, x.registrado_em DESC
         LIMIT 1
      ) h ON true
     WHERE c.id = _colaborador_id AND c.empresa_id = _empresa_id
  ), vigentes AS (
    SELECT r.* FROM public.comissao_regras r
     WHERE r.empresa_id = _empresa_id AND r.arquivado_em IS NULL
       AND r.vigencia_inicio <= _data AND (r.vigencia_fim IS NULL OR r.vigencia_fim >= _data)
  ), candidatas AS (
    SELECT 1 AS ordem, v.percentual, 'pessoa'::text AS origem, v.id, v.vigencia_inicio
      FROM vigentes v JOIN colab ON v.colaborador_id = colab.id
    UNION ALL
    -- Cargo: pelo vinculo; sem vinculo, pelo nome do cargo.
    SELECT 2, v.percentual, 'cargo', v.id, v.vigencia_inicio
      FROM colab
      JOIN public.cargos k ON k.empresa_id = _empresa_id
       AND (k.id = colab.cargo_id
            OR (colab.cargo_id IS NULL AND lower(btrim(k.nome)) = lower(btrim(colab.cargo))))
      JOIN vigentes v ON v.cargo_id = k.id
    UNION ALL
    -- Padrao na data: historico; antes da primeira alteracao, o valor anterior dela.
    SELECT 3,
           COALESCE(
             (SELECT h.percentual_novo FROM public.comissao_percentual_historico h
               WHERE h.empresa_id = _empresa_id AND h.papel = 'padrao'
                 AND (h.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date <= _data
               ORDER BY h.alterado_em DESC LIMIT 1),
             (SELECT COALESCE(h.percentual_anterior, 4) FROM public.comissao_percentual_historico h
               WHERE h.empresa_id = _empresa_id AND h.papel = 'padrao'
               ORDER BY h.alterado_em LIMIT 1),
             (SELECT nullif(p.valor, '')::numeric FROM public.parametros_sistema p
               WHERE p.empresa_id = _empresa_id AND p.nome = 'comissao.percentual_padrao'),
             4),
           CASE WHEN EXISTS (SELECT 1 FROM public.parametros_sistema p
                              WHERE p.empresa_id = _empresa_id AND p.nome = 'comissao.percentual_padrao')
                THEN 'padrao_empresa' ELSE 'padrao_sistema' END,
           NULL::uuid, NULL::date
      FROM colab
  )
  SELECT c.percentual, c.origem, c.id, c.vigencia_inicio
    FROM candidatas c
   ORDER BY c.ordem, c.vigencia_inicio DESC
   LIMIT 1;
$function$
