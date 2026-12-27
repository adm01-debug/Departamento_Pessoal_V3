CREATE OR REPLACE FUNCTION public.colaborador_contrato(c colaboradores)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH cargo AS (
    SELECT g.id, g.nome, g.cbo, g.nivel_hierarquico
      FROM public.cargos g
     WHERE g.id = c.cargo_id
        OR (c.cargo_id IS NULL
            AND (g.empresa_id = c.empresa_id OR g.empresa_id IS NULL)
            AND lower(btrim(g.nome)) = lower(btrim(c.cargo)))
     ORDER BY (g.id = c.cargo_id) DESC, (g.empresa_id IS NOT NULL) DESC,
              g.ativo DESC NULLS LAST, g.created_at, g.id
     LIMIT 1
  ), depto AS (
    SELECT d.id, d.nome, d.responsavel_id
      FROM public.departamentos d
     WHERE d.empresa_id = c.empresa_id
       AND lower(btrim(d.nome)) = lower(btrim(c.departamento))
     ORDER BY d.ativo DESC NULLS LAST, d.created_at, d.id
     LIMIT 1
  )
  SELECT jsonb_build_object(
    'colaborador_id',    c.id,
    'empresa_id',        c.empresa_id,
    'matricula',         c.matricula,
    'nome',              c.nome_completo,
    'nome_social',       c.nome_social,
    'email_corporativo', coalesce(
                           nullif(lower(btrim(c.email_corporativo)), ''),
                           CASE WHEN lower(btrim(c.email)) LIKE '%@promobrindes.com.br'
                                THEN lower(btrim(c.email)) END),
    'status',            c.status::text,
    'ativo',             c.status::text IN ('ativo', 'ferias', 'afastado')
                         OR (c.cadastro_incompleto AND c.status::text = 'pendente'),
    'tipo_contrato',     c.tipo_contrato::text,
    'data_admissao',     c.data_admissao,
    'data_desligamento', c.data_desligamento,
    'cargo_id',          (SELECT id FROM cargo),
    'cargo',             coalesce((SELECT nome FROM cargo), c.cargo),
    'cargo_cbo',         coalesce((SELECT cbo FROM cargo), c.cbo),
    'cargo_nivel',       (SELECT nivel_hierarquico FROM cargo),
    'departamento_id',   (SELECT id FROM depto),
    'departamento',      coalesce((SELECT nome FROM depto), c.departamento),
    'chefe_id',          CASE
                           WHEN c.supervisor_id IS NOT NULL AND c.supervisor_id <> c.id THEN c.supervisor_id
                           WHEN (SELECT responsavel_id FROM depto) <> c.id THEN (SELECT responsavel_id FROM depto)
                         END
  );
$function$
