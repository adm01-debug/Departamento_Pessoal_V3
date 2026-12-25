CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('t.uid', true), '')::uuid $$;
CREATE TYPE public.status_colaborador AS ENUM ('ativo','ferias','afastado','desligado','pendente');
CREATE TABLE public.colaboradores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id uuid NOT NULL, user_id uuid, bitrix_id varchar,
  nome_completo text NOT NULL, cpf text NOT NULL, nome_mae text NOT NULL, data_admissao date NOT NULL,
  data_nascimento date, email text, celular text, telefone text, cargo text NOT NULL, departamento text NOT NULL,
  salario_base numeric NOT NULL, status public.status_colaborador DEFAULT 'ativo', metadata jsonb);
CREATE TABLE public.folhas_pagamento (id uuid PRIMARY KEY, empresa_id uuid);
CREATE TABLE public.itens_folha (folha_id uuid, colaborador_id uuid);
CREATE TABLE public.holerite_distribuicoes (folha_id uuid, colaborador_id uuid);
CREATE TABLE public.historico_calculos_folha (folha_id uuid, empresa_id uuid);
CREATE TABLE public.provisoes_mensais (empresa_id uuid, colaborador_id uuid);
CREATE TABLE public.registros_ponto (empresa_id uuid, colaborador_id uuid);
CREATE TABLE public.batidas_ponto (empresa_id uuid, colaborador_id uuid);
CREATE TABLE public.ajustes_ponto (colaborador_id uuid);
CREATE TABLE public.banco_horas (empresa_id uuid, colaborador_id uuid);
-- Papel simulado por variavel: rh | gestor | comum
CREATE FUNCTION public.is_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION public.pode_gerir_rh(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('t.papel', true) = 'rh' $$;
CREATE FUNCTION public.pode_gerir_pessoas(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('t.papel', true) IN ('rh','gestor') $$;
CREATE FUNCTION public.sou_o_colaborador(c uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT c = auth.uid() $$;
CREATE FUNCTION public.folha_do_colaborador(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
-- Cenario anterior: qualquer membro da empresa le e grava tudo.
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
