-- Etapa 026 do QA (RLS-02 / FA-11): tres tabelas de SST cuja unica barreira no
-- servidor nao valia como controle.
--
-- Estado do catalogo vivo, conferido em 03/12/2026 pelo canonical-sql-diag.yml:
--   * sst_incidentes          -- `Gestores e RH gerenciam incidentes`
--                                FOR ALL TO public USING (auth.uid() IN (user_roles ...))
--                                sem WITH CHECK. Registro de acidente de trabalho
--                                criado/alterado/apagado por qualquer admin/rh/gestor
--                                de QUALQUER empresa; em policy FOR ALL sem WITH CHECK
--                                a propria expressao do USING valida a linha gravada.
--   * sst_extintores          -- `Users manage extintores from their empresa`
--   * sst_extintores_inspecoes-- `Users manage inspecoes from their empresa`
--                                FOR ALL TO authenticated por vinculo de empresa: o
--                                papel `admin` existia so na arvore de rotas do React
--                                (<AdminRoute>); no banco, qualquer funcionario logado
--                                criava, alterava e apagava o controle de extintores --
--                                registro usado como prova de conformidade.
--
-- Correcao: quatro policies por verbo, com o par do projeto -- leitura por vinculo
-- (get_user_empresas) e escrita por quem gere pessoas naquela empresa
-- (pode_gerir_pessoas = admin global, ou vinculo + papel `rh`/`gestor`). Aqui NAO se
-- usa pode_gerir_rh: as telas de extintores sao abertas a `gestor` e as de SST a
-- `gestor`/`rh`, e pode_gerir_rh nao aceita `gestor` -- trocar por ele tiraria o
-- acesso de quem usa a tela hoje sem fechar nada a mais.
--
-- INSERT com WITH CHECK explicito e o essencial: e o que impede gravar linha com o
-- empresa_id de outra empresa.
--
-- Idempotente: derruba as policies acima pelo nome e recria.

ALTER TABLE public.sst_incidentes ENABLE ROW LEVEL SECURITY;

-- Fail-closed (E50-12 / A-036): os nomes de policy sao lidos ao vivo em
-- pg_policies antes do DROP, e o estado final e conferido depois. Um DROP
-- silencioso que nao casa o nome deixaria a policy aberta viva ao lado das
-- novas -- foi assim que a policy `Gestores e RH veem guias FGTS` sobreviveu
-- em producao em lotes anteriores do projeto.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'Gestores e RH gerenciam incidentes',
    'sst_incidentes_select',
    'sst_incidentes_insert',
    'sst_incidentes_update',
    'sst_incidentes_delete'
  ];
  alvo text;
  existe boolean;
  restantes integer;
BEGIN
  FOREACH alvo IN ARRAY policies LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'sst_incidentes'
        AND policyname = alvo
    ) INTO existe;

    IF existe THEN
      EXECUTE format('DROP POLICY %I ON public.sst_incidentes', alvo);
    END IF;
  END LOOP;

  FOR alvo IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'sst_incidentes'
       AND permissive = 'PERMISSIVE'
       AND cmd IN ('SELECT', 'ALL')
       AND roles::text[] && ARRAY['public', 'anon']
  LOOP
    EXECUTE format('DROP POLICY %I ON public.sst_incidentes', alvo);
    RAISE NOTICE 'sst_incidentes: policy % derrubada por nao ter recorte de empresa', alvo;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'sst_incidentes'
    AND permissive = 'PERMISSIVE'
    AND cmd IN ('SELECT', 'ALL')
    AND roles::text[] && ARRAY['public', 'anon'];

  IF restantes > 0 THEN
    RAISE EXCEPTION
      '% policy(ies) sem recorte de empresa sobreviveram em public.sst_incidentes -- conferir pg_policies antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

CREATE POLICY sst_incidentes_select ON public.sst_incidentes
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));

CREATE POLICY sst_incidentes_insert ON public.sst_incidentes
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY sst_incidentes_update ON public.sst_incidentes
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id))
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY sst_incidentes_delete ON public.sst_incidentes
  FOR DELETE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id));

ALTER TABLE public.sst_extintores ENABLE ROW LEVEL SECURITY;

-- Fail-closed (E50-12 / A-036): os nomes de policy sao lidos ao vivo em
-- pg_policies antes do DROP, e o estado final e conferido depois. Um DROP
-- silencioso que nao casa o nome deixaria a policy aberta viva ao lado das
-- novas -- foi assim que a policy `Gestores e RH veem guias FGTS` sobreviveu
-- em producao em lotes anteriores do projeto.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'Users manage extintores from their empresa',
    'sst_extintores_select',
    'sst_extintores_insert',
    'sst_extintores_update',
    'sst_extintores_delete'
  ];
  alvo text;
  existe boolean;
  restantes integer;
BEGIN
  FOREACH alvo IN ARRAY policies LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'sst_extintores'
        AND policyname = alvo
    ) INTO existe;

    IF existe THEN
      EXECUTE format('DROP POLICY %I ON public.sst_extintores', alvo);
    END IF;
  END LOOP;

  FOR alvo IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'sst_extintores'
       AND permissive = 'PERMISSIVE'
       AND cmd IN ('SELECT', 'ALL')
       AND roles::text[] && ARRAY['public', 'anon']
  LOOP
    EXECUTE format('DROP POLICY %I ON public.sst_extintores', alvo);
    RAISE NOTICE 'sst_extintores: policy % derrubada por nao ter recorte de empresa', alvo;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'sst_extintores'
    AND permissive = 'PERMISSIVE'
    AND cmd IN ('SELECT', 'ALL')
    AND roles::text[] && ARRAY['public', 'anon'];

  IF restantes > 0 THEN
    RAISE EXCEPTION
      '% policy(ies) sem recorte de empresa sobreviveram em public.sst_extintores -- conferir pg_policies antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

CREATE POLICY sst_extintores_select ON public.sst_extintores
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));

CREATE POLICY sst_extintores_insert ON public.sst_extintores
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY sst_extintores_update ON public.sst_extintores
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id))
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY sst_extintores_delete ON public.sst_extintores
  FOR DELETE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id));

ALTER TABLE public.sst_extintores_inspecoes ENABLE ROW LEVEL SECURITY;

-- Fail-closed (E50-12 / A-036): os nomes de policy sao lidos ao vivo em
-- pg_policies antes do DROP, e o estado final e conferido depois. Um DROP
-- silencioso que nao casa o nome deixaria a policy aberta viva ao lado das
-- novas -- foi assim que a policy `Gestores e RH veem guias FGTS` sobreviveu
-- em producao em lotes anteriores do projeto.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'Users manage inspecoes from their empresa',
    'sst_extintores_inspecoes_select',
    'sst_extintores_inspecoes_insert',
    'sst_extintores_inspecoes_update',
    'sst_extintores_inspecoes_delete'
  ];
  alvo text;
  existe boolean;
  restantes integer;
BEGIN
  FOREACH alvo IN ARRAY policies LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'sst_extintores_inspecoes'
        AND policyname = alvo
    ) INTO existe;

    IF existe THEN
      EXECUTE format('DROP POLICY %I ON public.sst_extintores_inspecoes', alvo);
    END IF;
  END LOOP;

  FOR alvo IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'sst_extintores_inspecoes'
       AND permissive = 'PERMISSIVE'
       AND cmd IN ('SELECT', 'ALL')
       AND roles::text[] && ARRAY['public', 'anon']
  LOOP
    EXECUTE format('DROP POLICY %I ON public.sst_extintores_inspecoes', alvo);
    RAISE NOTICE 'sst_extintores_inspecoes: policy % derrubada por nao ter recorte de empresa', alvo;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'sst_extintores_inspecoes'
    AND permissive = 'PERMISSIVE'
    AND cmd IN ('SELECT', 'ALL')
    AND roles::text[] && ARRAY['public', 'anon'];

  IF restantes > 0 THEN
    RAISE EXCEPTION
      '% policy(ies) sem recorte de empresa sobreviveram em public.sst_extintores_inspecoes -- conferir pg_policies antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

CREATE POLICY sst_extintores_inspecoes_select ON public.sst_extintores_inspecoes
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));

CREATE POLICY sst_extintores_inspecoes_insert ON public.sst_extintores_inspecoes
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY sst_extintores_inspecoes_update ON public.sst_extintores_inspecoes
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id))
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY sst_extintores_inspecoes_delete ON public.sst_extintores_inspecoes
  FOR DELETE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id));
