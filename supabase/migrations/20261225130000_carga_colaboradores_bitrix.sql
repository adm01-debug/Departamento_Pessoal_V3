-- Cadastro real a partir do Bitrix24 (carga unica; a sincronizacao continua desligada, RB-206).
-- O Bitrix nao tem CPF, nome da mae nem salario e quase nunca a admissao: o registro entra como
-- "cadastro incompleto" (status pendente, fora da folha) ate o RH completar.

ALTER TABLE public.colaboradores
  ADD COLUMN IF NOT EXISTS cadastro_incompleto boolean NOT NULL DEFAULT false,
  ALTER COLUMN cpf DROP NOT NULL,
  ALTER COLUMN nome_mae DROP NOT NULL,
  ALTER COLUMN data_admissao DROP NOT NULL;

ALTER TABLE public.colaboradores
  DROP CONSTRAINT IF EXISTS colaboradores_obrigatorios_quando_completo,
  ADD CONSTRAINT colaboradores_obrigatorios_quando_completo CHECK (
    cadastro_incompleto OR (cpf IS NOT NULL AND nome_mae IS NOT NULL AND data_admissao IS NOT NULL)
  ),
  DROP CONSTRAINT IF EXISTS colaboradores_incompleto_nunca_ativo,
  ADD CONSTRAINT colaboradores_incompleto_nunca_ativo CHECK (
    NOT cadastro_incompleto OR status::text IN ('pendente', 'desligado')
  );

-- Quem vem da carga fica "pendente" ate o RH completar, mas ja trabalha: o recorte publico
-- (evento e colaboradores-api) sai com ativo=true, senao os consumidores o cadastram inativo e
-- nenhum evento posterior corrige. Unica mudanca em relacao a 20261207130100.
CREATE OR REPLACE FUNCTION public.colaborador_contrato(c public.colaboradores)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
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
$$;

CREATE UNIQUE INDEX IF NOT EXISTS colaboradores_empresa_bitrix_key
  ON public.colaboradores (empresa_id, bitrix_id) WHERE bitrix_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fn_colaborador_conclui_cadastro()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.cadastro_incompleto AND NEW.cpf IS NOT NULL AND NEW.nome_mae IS NOT NULL
     AND NEW.data_admissao IS NOT NULL AND NEW.salario_base > 0 THEN
    NEW.cadastro_incompleto := false;
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_colaborador_conclui_cadastro ON public.colaboradores;
CREATE TRIGGER trg_colaborador_conclui_cadastro
  BEFORE UPDATE ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaborador_conclui_cadastro();

-- p_linhas: [{bitrix_id, nome, ativo, email, celular, telefone, cargo, departamento,
--             data_admissao, data_nascimento}]
-- p_arquivar: ids dos registros de exemplo; ficam desligados e marcados, nada e apagado.
-- Idempotente pela chave (empresa, bitrix_id): repetir so preenche o que esta vazio e desliga
-- quem ficou inativo; nunca reativa nem sobrescreve o que o RH preencheu.
CREATE OR REPLACE FUNCTION public.fn_importar_colaboradores_bitrix(
  p_empresa uuid, p_linhas jsonb, p_arquivar uuid[] DEFAULT '{}'
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  r record;
  v_email text;
  v_id uuid;
  v_novos int := 0;
  v_atualizados int := 0;
  v_ignorados int := 0;
  v_arquivados int := 0;
BEGIN
  UPDATE public.colaboradores
     SET status = 'desligado',
         metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('arquivado', 'registro de exemplo')
   WHERE id = ANY (p_arquivar) AND bitrix_id IS NULL AND NOT COALESCE(metadata, '{}'::jsonb) ? 'arquivado';
  GET DIAGNOSTICS v_arquivados = ROW_COUNT;

  FOR r IN
    SELECT * FROM jsonb_to_recordset(p_linhas) AS x(
      bitrix_id text, nome text, ativo boolean, email text, celular text, telefone text,
      cargo text, departamento text, data_admissao date, data_nascimento date)
  LOOP
    IF NULLIF(btrim(r.bitrix_id), '') IS NULL OR r.ativo IS NULL OR length(btrim(COALESCE(r.nome, ''))) < 3 THEN
      v_ignorados := v_ignorados + 1;
      CONTINUE;
    END IF;

    SELECT id INTO v_id FROM public.colaboradores WHERE empresa_id = p_empresa AND bitrix_id = r.bitrix_id;

    -- E-mail e unico por empresa; repetido (conta de setor) entra sem e-mail.
    v_email := NULLIF(lower(btrim(r.email)), '');
    IF v_email IS NOT NULL AND (
         v_email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
         OR EXISTS (SELECT 1 FROM public.colaboradores c
                     WHERE c.empresa_id = p_empresa AND lower(c.email) = v_email AND c.id IS DISTINCT FROM v_id)) THEN
      v_email := NULL;
    END IF;

    IF v_id IS NULL THEN
      INSERT INTO public.colaboradores (
        empresa_id, bitrix_id, nome_completo, email, celular, telefone, cargo, departamento,
        salario_base, data_admissao, data_nascimento, status, cadastro_incompleto)
      VALUES (
        p_empresa, r.bitrix_id, btrim(r.nome), v_email, NULLIF(btrim(r.celular), ''), NULLIF(btrim(r.telefone), ''),
        COALESCE(NULLIF(btrim(r.cargo), ''), 'A definir'), COALESCE(NULLIF(btrim(r.departamento), ''), 'A definir'),
        0, r.data_admissao, r.data_nascimento,
        CASE WHEN r.ativo THEN 'pendente'::public.status_colaborador ELSE 'desligado'::public.status_colaborador END,
        true);
      v_novos := v_novos + 1;
    ELSE
      UPDATE public.colaboradores SET
        email = COALESCE(email, v_email),
        celular = COALESCE(celular, NULLIF(btrim(r.celular), '')),
        telefone = COALESCE(telefone, NULLIF(btrim(r.telefone), '')),
        data_admissao = COALESCE(data_admissao, r.data_admissao),
        data_nascimento = COALESCE(data_nascimento, r.data_nascimento),
        status = CASE WHEN r.ativo THEN status ELSE 'desligado'::public.status_colaborador END
      WHERE id = v_id;
      v_atualizados := v_atualizados + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('novos', v_novos, 'atualizados', v_atualizados,
                            'ignorados', v_ignorados, 'arquivados', v_arquivados);
END
$$;

REVOKE ALL ON FUNCTION public.fn_importar_colaboradores_bitrix(uuid, jsonb, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_importar_colaboradores_bitrix(uuid, jsonb, uuid[]) TO service_role;
