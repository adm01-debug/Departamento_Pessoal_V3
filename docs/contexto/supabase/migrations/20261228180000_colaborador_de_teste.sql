-- Caminho para um colaborador de TESTE, usado nos testes entre sistemas. Esta migration nao cria ninguem.
-- A marca fica em metadata.teste. O banco garante o resto: nome com TESTE, vinculo de representante (a folha e as guias
-- so calculam empregado), sem documento, sem login, sem salario e sem codigo do Bitrix (a carga nao o encontra), e nunca apagado.
-- O e-mail traz "teste" antes do @ e nao ha outro contato: os avisos dele nunca apontam para uma pessoa de verdade.
SET lock_timeout = '10s';

CREATE OR REPLACE FUNCTION public.fn_colaborador_teste_protege()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_era boolean := TG_OP <> 'INSERT' AND COALESCE(OLD.metadata, '{}'::jsonb) ? 'teste';
  v_e boolean := TG_OP <> 'DELETE' AND COALESCE(NEW.metadata, '{}'::jsonb) ? 'teste';
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF v_era THEN
      RAISE EXCEPTION 'Colaborador de teste é desligado, nunca apagado.' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;
  IF NOT v_e AND NOT v_era THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND v_era <> v_e THEN
    RAISE EXCEPTION 'A marca de teste não entra nem sai de um cadastro que já existe.' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Colaborador de teste só nasce por colaborador_teste_criar.' USING ERRCODE = '42501';
  END IF;
  IF NOT COALESCE(NEW.nome_completo LIKE 'TESTE %' AND NEW.tipo_contrato::text = 'representante' AND NEW.salario_base = 0
         AND NEW.cadastro_incompleto AND NEW.status::text IN ('pendente', 'desligado') AND NEW.metadata ? 'arquivado'
         AND split_part(lower(NEW.email_corporativo), '@', 1) ~ '(^|[._+-])teste([._+-]|$)'
         AND num_nonnulls(NEW.email, NEW.email_pessoal, NEW.telefone, NEW.celular, NEW.whatsapp) = 0
         AND num_nonnulls(NEW.cpf, NEW.pis_pasep, NEW.rg, NEW.bitrix_id, NEW.user_id) = 0, false) THEN
    RAISE EXCEPTION 'Colaborador de teste fica com TESTE no nome, "teste" antes do @ do e-mail, como representante, sem outro contato, sem documento, sem login e sem salário.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_colaborador_teste_protege() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_colaborador_teste_protege ON public.colaboradores;
CREATE TRIGGER trg_colaborador_teste_protege BEFORE INSERT OR UPDATE OR DELETE ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaborador_teste_protege();

-- Cria (ou devolve, se ja existe com o mesmo e-mail) e publica colaborador.criado. So o servidor chama.
CREATE OR REPLACE FUNCTION public.colaborador_teste_criar(p_empresa uuid, p_email text, p_cargo text, p_departamento text)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_email text := lower(btrim(p_email));
  v_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = p_empresa) THEN
    RAISE EXCEPTION 'Empresa não encontrada.' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_email, '') = '' OR COALESCE(btrim(p_cargo), '') = '' OR COALESCE(btrim(p_departamento), '') = '' THEN
    RAISE EXCEPTION 'Informe e-mail, cargo e departamento.' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('colaborador_teste:' || v_email));
  SELECT c.id INTO v_id FROM public.colaboradores c WHERE c.empresa_id = p_empresa AND c.metadata ? 'teste' AND lower(c.email_corporativo) = v_email;
  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;
  IF EXISTS (SELECT 1 FROM public.colaboradores c WHERE v_email IN (lower(btrim(c.email_corporativo)), lower(btrim(c.email)))) THEN
    RAISE EXCEPTION 'Este e-mail é de uma pessoa cadastrada.' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.colaboradores (empresa_id, nome_completo, cargo, cargo_id, departamento, salario_base, tipo_contrato, data_admissao,
                                    status, cadastro_incompleto, usa_sistema, email_corporativo, metadata)
  VALUES (p_empresa, 'TESTE ' || split_part(v_email, '@', 1), btrim(p_cargo),
          (SELECT k.id FROM public.cargos k WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(p_cargo)) LIMIT 1),
          btrim(p_departamento), 0, 'representante', (now() AT TIME ZONE 'America/Sao_Paulo')::date,
          'pendente', true, true, v_email,
          -- "arquivado" ja tira da lista de pendencias do RH e do aviso da semana
          jsonb_build_object('teste', true, 'arquivado', 'colaborador de teste'))
  RETURNING id INTO v_id;
  RETURN v_id;
END
$fn$;
REVOKE ALL ON FUNCTION public.colaborador_teste_criar(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.colaborador_teste_criar(uuid, text, text, text) TO service_role;

-- Desliga (publica colaborador.desligado) ou devolve (colaborador.atualizado, ativo). So mexe em quem tem a marca.
CREATE OR REPLACE FUNCTION public.colaborador_teste_situacao(p_id uuid, p_trabalha boolean)
RETURNS text LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_status text;
BEGIN
  IF p_trabalha IS NULL THEN
    RAISE EXCEPTION 'Diga se trabalha ou não.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.colaboradores c
     SET status = CASE WHEN p_trabalha THEN 'pendente' ELSE 'desligado' END::public.status_colaborador,
         data_desligamento = CASE WHEN p_trabalha THEN NULL ELSE COALESCE(c.data_desligamento, (now() AT TIME ZONE 'America/Sao_Paulo')::date) END
   WHERE c.id = p_id AND c.metadata ? 'teste'
  RETURNING c.status::text INTO v_status;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Não é um colaborador de teste.' USING ERRCODE = '22023';
  END IF;
  RETURN v_status;
END
$fn$;
REVOKE ALL ON FUNCTION public.colaborador_teste_situacao(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.colaborador_teste_situacao(uuid, boolean) TO service_role;
