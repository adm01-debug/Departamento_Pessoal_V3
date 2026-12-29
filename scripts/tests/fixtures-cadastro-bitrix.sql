CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('t.uid', true), '')::uuid $$;
CREATE TYPE public.status_colaborador AS ENUM ('ativo','ferias','afastado','desligado','pendente');
CREATE TABLE public.colaboradores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id uuid NOT NULL, user_id uuid, bitrix_id varchar,
  nome_completo text NOT NULL, cpf text NOT NULL, nome_mae text NOT NULL, data_admissao date NOT NULL,
  data_nascimento date, email text, celular text, telefone text, cargo text NOT NULL, departamento text NOT NULL,
  salario_base numeric NOT NULL, status public.status_colaborador DEFAULT 'ativo', metadata jsonb,
  matricula text, nome_social text, email_corporativo text, tipo_contrato text, data_desligamento date,
  cargo_id uuid, cbo text, supervisor_id uuid);
CREATE TABLE public.cargos (id uuid PRIMARY KEY, empresa_id uuid, nome text, cbo text, nivel_hierarquico text,
  ativo boolean, created_at timestamptz DEFAULT now());
CREATE TABLE public.departamentos (id uuid PRIMARY KEY, empresa_id uuid, nome text, responsavel_id uuid,
  ativo boolean, created_at timestamptz DEFAULT now());
CREATE TABLE public.folhas_pagamento (id uuid PRIMARY KEY, empresa_id uuid);
CREATE TABLE public.itens_folha (folha_id uuid, colaborador_id uuid);
CREATE TABLE public.holerite_distribuicoes (folha_id uuid, colaborador_id uuid);
CREATE TABLE public.historico_calculos_folha (folha_id uuid, empresa_id uuid);
CREATE TABLE public.provisoes_mensais (empresa_id uuid, colaborador_id uuid);
CREATE TABLE public.registros_ponto (empresa_id uuid, colaborador_id uuid);
CREATE TABLE public.batidas_ponto (empresa_id uuid, colaborador_id uuid);
CREATE TABLE public.ajustes_ponto (colaborador_id uuid);
CREATE TABLE public.banco_horas (empresa_id uuid, colaborador_id uuid);
-- Recorte como esta em producao (20261207130100), com o mesmo ACL.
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
    'ativo',             c.status::text IN ('ativo', 'ferias', 'afastado'),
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
REVOKE ALL ON FUNCTION public.colaborador_contrato(public.colaboradores) FROM PUBLIC, anon, authenticated;
-- Papel simulado por variavel: rh | gestor | comum
CREATE FUNCTION public.is_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION public.pode_gerir_rh(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('t.papel', true) = 'rh' $$;
CREATE FUNCTION public.pode_gerir_pessoas(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('t.papel', true) IN ('rh','gestor') $$;
CREATE FUNCTION public.sou_o_colaborador(c uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT c = auth.uid() $$;
CREATE FUNCTION public.folha_do_colaborador(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['folhas_pagamento','itens_folha','holerite_distribuicoes','historico_calculos_folha',
    'provisoes_mensais','registros_ponto','batidas_ponto','ajustes_ponto','banco_horas'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY membro ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
  END LOOP;
END $$;
GRANT USAGE ON SCHEMA public, auth TO authenticated;
GRANT SELECT ON public.colaboradores TO authenticated;
INSERT INTO public.folhas_pagamento VALUES ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1');
INSERT INTO public.itens_folha VALUES ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000c1');
INSERT INTO public.registros_ponto VALUES ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1');
INSERT INTO public.banco_horas VALUES ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1');
INSERT INTO public.colaboradores (id, empresa_id, nome_completo, cpf, nome_mae, data_admissao, email, cargo, departamento, salario_base)
VALUES ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000e1', 'Exemplo Ficticio', '00000000000',
        'Mae Ficticia', '2020-01-01', 'exemplo@teste.invalid', 'x', 'x', 1);
