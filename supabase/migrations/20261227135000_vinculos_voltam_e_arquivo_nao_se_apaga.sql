-- Completa a 20261227130000 (aplicar as duas juntas):
--   1. o arquivo de vinculos nao se altera nem se apaga, nem pela chave de servico;
--   2. reativar a empresa devolve os vinculos que o encerramento arquivou;
--   3. responsavel, gestor e departamento pai sao sempre da mesma empresa do departamento.
-- Nenhuma linha e apagada. Pode rodar mais de uma vez.

-- 1. ARQUIVO -------------------------------------------------------------------
ALTER TABLE public.user_empresas_arquivo
  ADD COLUMN IF NOT EXISTS devolvido_em timestamptz,
  ADD COLUMN IF NOT EXISTS devolvido_por uuid;
REVOKE ALL ON TABLE public.user_empresas_arquivo FROM service_role;
GRANT SELECT, INSERT ON TABLE public.user_empresas_arquivo TO service_role;

CREATE OR REPLACE FUNCTION public.fn_user_empresas_arquivo_protege()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  -- So a marca de devolucao pode ser preenchida, uma vez.
  IF TG_OP <> 'UPDATE'
     OR OLD.devolvido_em IS NOT NULL OR NEW.devolvido_em IS NULL
     OR to_jsonb(NEW) - '{devolvido_em,devolvido_por}'::text[]
        IS DISTINCT FROM to_jsonb(OLD) - '{devolvido_em,devolvido_por}'::text[] THEN
    RAISE EXCEPTION 'o arquivo de vinculos nao se altera nem se apaga' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_user_empresas_arquivo_protege() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilhos criados nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_user_empresas_arquivo_protege ON public.user_empresas_arquivo;
CREATE TRIGGER trg_user_empresas_arquivo_protege
  BEFORE UPDATE OR DELETE ON public.user_empresas_arquivo
  FOR EACH ROW EXECUTE FUNCTION public.fn_user_empresas_arquivo_protege();
-- audit-migration-style: allow-silent-drop recriado logo abaixo nesta migration
DROP TRIGGER IF EXISTS trg_user_empresas_arquivo_protege_truncate ON public.user_empresas_arquivo;
CREATE TRIGGER trg_user_empresas_arquivo_protege_truncate
  BEFORE TRUNCATE ON public.user_empresas_arquivo
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_user_empresas_arquivo_protege();

-- 2. REATIVAR ------------------------------------------------------------------
-- Devolve os vinculos de um encerramento. Fica no arquivo, sem voltar: conta que nao existe mais ou
-- esta bloqueada, e quem hoje esta desligado desta empresa (o acesso dele nao volta pela empresa).
CREATE OR REPLACE FUNCTION public.fn_devolver_vinculos_empresa(p_empresa_id uuid, p_arquivado_em timestamptz)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_devolvidos integer;
BEGIN
  -- Volta com o mesmo id e a mesma data. A empresa so volta a ser a principal de quem ficou sem
  -- nenhuma: cada pessoa tem no maximo uma.
  WITH pendentes AS (
    SELECT a.* FROM public.user_empresas_arquivo a
      JOIN auth.users u ON u.id = a.user_id
     WHERE a.empresa_id = p_empresa_id AND a.arquivado_em = p_arquivado_em AND a.devolvido_em IS NULL
       AND (u.banned_until IS NULL OR u.banned_until <= now())
       AND NOT EXISTS (SELECT 1 FROM public.colaboradores c
                        WHERE c.user_id = a.user_id AND c.empresa_id = a.empresa_id AND c.status = 'desligado')
  ), voltaram AS (
    INSERT INTO public.user_empresas (id, user_id, empresa_id, is_default, created_at)
    SELECT p.vinculo_id, p.user_id, p.empresa_id,
           coalesce(p.is_default, false) AND NOT EXISTS (
             SELECT 1 FROM public.user_empresas e WHERE e.user_id = p.user_id AND e.is_default),
           p.vinculo_criado_em
      FROM pendentes p
    ON CONFLICT DO NOTHING
    RETURNING id
  )
  UPDATE public.user_empresas_arquivo a
     SET devolvido_em = now(), devolvido_por = auth.uid()
    FROM voltaram v
   WHERE a.vinculo_id = v.id AND a.empresa_id = p_empresa_id AND a.arquivado_em = p_arquivado_em;
  GET DIAGNOSTICS v_devolvidos = ROW_COUNT;
  RETURN v_devolvidos;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_devolver_vinculos_empresa(uuid, timestamptz) FROM PUBLIC, anon, authenticated, service_role;

-- Vale para qualquer caminho: a aba antiga do site muda a tabela direto.
CREATE OR REPLACE FUNCTION public.fn_empresa_reativada_devolve_vinculos()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM public.fn_devolver_vinculos_empresa(NEW.id, OLD.encerrada_em);
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_empresa_reativada_devolve_vinculos() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_empresa_reativada_devolve_vinculos ON public.empresas;
CREATE TRIGGER trg_empresa_reativada_devolve_vinculos
  AFTER UPDATE ON public.empresas
  FOR EACH ROW WHEN (OLD.encerrada_em IS NOT NULL AND NEW.encerrada_em IS NULL)
  EXECUTE FUNCTION public.fn_empresa_reativada_devolve_vinculos();

-- Todo vinculo criado, por qualquer caminho, da baixa no que estava pendente para a mesma pessoa e
-- empresa: acesso refeito a mao e depois retirado de proposito nao volta num segundo Reativar.
CREATE OR REPLACE FUNCTION public.fn_vinculo_criado_baixa_arquivo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  UPDATE public.user_empresas_arquivo
     SET devolvido_em = now(), devolvido_por = auth.uid()
   WHERE user_id = NEW.user_id AND empresa_id = NEW.empresa_id AND devolvido_em IS NULL;
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_vinculo_criado_baixa_arquivo() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_vinculo_criado_baixa_arquivo ON public.user_empresas;
CREATE TRIGGER trg_vinculo_criado_baixa_arquivo
  AFTER INSERT ON public.user_empresas
  FOR EACH ROW EXECUTE FUNCTION public.fn_vinculo_criado_baixa_arquivo();

-- Com a empresa ja ativa, devolve o que ficou pendente do ultimo encerramento (quem foi readmitido ou
-- desbloqueado depois).
CREATE OR REPLACE FUNCTION public.qa154_reativar_empresa(p_empresa_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_encerrada timestamptz;
  v_arquivado timestamptz;
  v_antes integer;
  v_pendentes integer;
BEGIN
  IF NOT coalesce(public.is_admin(v_uid), false) THEN
    RAISE EXCEPTION 'QA-154: apenas administradores podem reativar empresas' USING ERRCODE = '42501';
  END IF;

  SELECT encerrada_em INTO v_encerrada FROM public.empresas WHERE id = p_empresa_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QA-154: empresa % nao encontrada', p_empresa_id USING ERRCODE = 'P0002';
  END IF;

  v_arquivado := coalesce(v_encerrada,
    (SELECT max(a.arquivado_em) FROM public.user_empresas_arquivo a WHERE a.empresa_id = p_empresa_id));
  SELECT count(*) INTO v_antes FROM public.user_empresas_arquivo a
   WHERE a.empresa_id = p_empresa_id AND a.arquivado_em = v_arquivado AND a.devolvido_em IS NULL;

  IF v_encerrada IS NOT NULL THEN
    -- o gatilho acima devolve os vinculos
    UPDATE public.empresas
       SET ativa = true, encerrada_em = NULL, encerrada_motivo = NULL, encerrada_por = NULL, updated_at = now()
     WHERE id = p_empresa_id;
  ELSIF v_antes = 0 THEN
    RAISE EXCEPTION 'QA-154: empresa % nao esta encerrada', p_empresa_id USING ERRCODE = 'P0001';
  ELSE
    PERFORM public.fn_devolver_vinculos_empresa(p_empresa_id, v_arquivado);
  END IF;

  SELECT count(*) INTO v_pendentes FROM public.user_empresas_arquivo a
   WHERE a.empresa_id = p_empresa_id AND a.arquivado_em = v_arquivado AND a.devolvido_em IS NULL;

  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, empresa_id, dados_novos)
  VALUES ('empresas', p_empresa_id, 'STATUS_CHANGE', v_uid, p_empresa_id, jsonb_build_object(
    'evento', 'EMPRESA_REATIVADA', 'encerrada_em', v_arquivado,
    'vinculos_devolvidos', v_antes - v_pendentes, 'vinculos_no_arquivo', v_pendentes));

  RETURN jsonb_build_object('ok', true, 'vinculos_devolvidos', v_antes - v_pendentes, 'vinculos_no_arquivo', v_pendentes);
END
$fn$;
REVOKE ALL ON FUNCTION public.qa154_reativar_empresa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qa154_reativar_empresa(uuid) TO authenticated;
COMMENT ON FUNCTION public.qa154_reativar_empresa(uuid) IS
  'Desfaz o encerramento da empresa e devolve os vinculos de acesso que ele arquivou. So administrador.';

-- 3. DEPARTAMENTO DA MESMA EMPRESA ---------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_departamento_mesma_empresa()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM unnest(ARRAY[NEW.responsavel_id, NEW.gestor_id]) AS x(id)
              WHERE x.id IS NOT NULL AND NOT EXISTS (
                SELECT 1 FROM public.colaboradores c WHERE c.id = x.id AND c.empresa_id = NEW.empresa_id)) THEN
    RAISE EXCEPTION 'responsavel ou gestor nao e desta empresa' USING ERRCODE = '23514';
  END IF;
  IF NEW.departamento_pai_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.departamentos d WHERE d.id = NEW.departamento_pai_id AND d.empresa_id = NEW.empresa_id) THEN
    RAISE EXCEPTION 'departamento pai nao e desta empresa' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_departamento_mesma_empresa() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_departamento_mesma_empresa ON public.departamentos;
CREATE TRIGGER trg_departamento_mesma_empresa
  BEFORE INSERT OR UPDATE OF responsavel_id, gestor_id, departamento_pai_id, empresa_id ON public.departamentos
  FOR EACH ROW EXECUTE FUNCTION public.fn_departamento_mesma_empresa();
