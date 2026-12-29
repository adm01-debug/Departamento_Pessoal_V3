-- Quem decide pela equipe precisa ter o login ligado a um cadastro, e nunca decide pela propria pessoa.
--
-- Vale para RH e gestor. O administrador decide por todos. Sem ligacao, o banco nao sabe qual e a propria linha:
-- ate la decide outra pessoa do RH ou o administrador. A leitura nao muda.
-- A conta e ligada ao cadastro pelo administrador, ou sozinha ao abrir o portal. A aprovacao vale para o que foi aprovado: mudou o
-- valor, as horas ou a data, volta a esperar decisao. A despesa pendente pode ser cancelada por quem a lancou.

-- 0. QUEM PEDE E QUEM E A PESSOA -------------------------------------------------------------------
-- A conta de servico pode dizer em nome de quem grava, no cabecalho x-solicitante; de outra conta o cabecalho nao vale.
CREATE OR REPLACE FUNCTION public.quem_pediu()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT COALESCE(auth.uid(), CASE WHEN auth.role() = 'service_role'
    THEN NULLIF(NULLIF(current_setting('request.headers', true), '')::json ->> 'x-solicitante', '')::uuid END)
$$;
COMMENT ON FUNCTION public.quem_pediu() IS 'A pessoa por tras do comando: quem esta logado ou, na conta de servico, quem a funcao informou em x-solicitante.';

-- A mesma pessoa pode ter cadastro em mais de uma empresa, nem todo ligado a conta: reconhece pela ligacao, pelo CPF
-- e pelos tres e-mails, comparados com o do login e com os dos cadastros ja ligados.
CREATE OR REPLACE FUNCTION public.identidade_e_minha(_conta uuid, _cpf text, _emails text[])
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  WITH eu AS (SELECT c.cpf, c.email, c.email_corporativo, c.email_pessoal FROM public.colaboradores c WHERE c.user_id = public.quem_pediu()),
       meus AS (SELECT lower(btrim(x.e)) AS e
                  FROM (SELECT u.email::text AS e FROM auth.users u WHERE u.id = public.quem_pediu()
                        UNION ALL SELECT unnest(ARRAY[eu.email, eu.email_corporativo, eu.email_pessoal]::text[]) FROM eu) x
                 WHERE btrim(x.e) <> '')
  SELECT public.quem_pediu() IS NOT NULL
     AND (COALESCE(_conta = public.quem_pediu(), false)
          OR EXISTS (SELECT 1 FROM eu WHERE regexp_replace(eu.cpf, '\D', '', 'g') = NULLIF(regexp_replace(_cpf, '\D', '', 'g'), ''))
          OR EXISTS (SELECT 1 FROM unnest(_emails) d JOIN meus ON meus.e = lower(btrim(d))))
$$;
CREATE OR REPLACE FUNCTION public.sou_esta_pessoa(_colaborador_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.colaboradores p
                  WHERE p.id = _colaborador_id
                    AND public.identidade_e_minha(p.user_id, p.cpf, ARRAY[p.email, p.email_corporativo, p.email_pessoal]::text[]))
$$;
COMMENT ON FUNCTION public.sou_esta_pessoa(uuid) IS 'Este cadastro e de quem consulta: pela ligacao da conta, pelo CPF ou pelo e-mail, em qualquer empresa.';
REVOKE ALL ON FUNCTION public.quem_pediu() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.identidade_e_minha(uuid, text, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sou_esta_pessoa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quem_pediu() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.identidade_e_minha(uuid, text, text[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sou_esta_pessoa(uuid) TO authenticated, service_role;

-- 1. QUEM DECIDE POR QUEM --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pode_decidir_ajuste_ponto(_empresa_id uuid, _colaborador_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT COALESCE(public.is_admin(auth.uid()), false)
      OR ((COALESCE(public.pode_gerir_rh(_empresa_id), false) OR COALESCE(public.pode_gerir_pessoas(_empresa_id), false))
          AND EXISTS (SELECT 1 FROM public.colaboradores eu WHERE eu.user_id = auth.uid() AND eu.status::text <> 'desligado')
          AND NOT public.sou_esta_pessoa(_colaborador_id));
$$;
COMMENT ON FUNCTION public.pode_decidir_ajuste_ponto(uuid, uuid) IS
  'Decisao sobre ponto, banco de horas, hora extra e despesa de uma pessoa: administrador; RH e gestor da empresa com login ligado a um cadastro, nunca pela propria pessoa.';

-- 2. DESPESA: a decisao passa pelas funcoes de aprovar e rejeitar -------------------------------------
CREATE OR REPLACE FUNCTION public.fn_despesa_decisao_protegida()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id) THEN
    RAISE EXCEPTION 'A despesa não troca de pessoa nem de empresa. Cancele esta e lance outra.' USING ERRCODE = '22023';
  END IF;
  -- paga ou na folha nao volta atras: voltaria a ser aprovada, e paga duas vezes
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status
     AND (OLD.status = 'pago' OR (OLD.status = 'integrado_folha' AND NEW.status IS DISTINCT FROM 'pago')) THEN
    RAISE EXCEPTION 'Despesa paga ou já na folha não volta atrás. Para corrigir, lance outra.' USING ERRCODE = '22023';
  END IF;
  -- a decisao vale para o valor e a data que foram decididos, e a que volta a esperar perde a assinatura; a anterior fica na trilha
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado', 'rejeitado')
     AND ((NEW.valor, NEW.data_despesa) IS DISTINCT FROM (OLD.valor, OLD.data_despesa) OR NEW.status IN ('rascunho', 'pendente')) THEN
    NEW.status := 'pendente';
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
    RETURN NEW;
  END IF;
  -- quem lancou, ou escreveu por ultimo o valor ou a data, segundo a trilha, nao aprova
  IF TG_OP = 'UPDATE' AND NEW.status = 'aprovado' AND OLD.status IS DISTINCT FROM 'aprovado' AND NOT COALESCE(public.is_admin(auth.uid()), false)
     AND EXISTS (WITH escrita AS (SELECT a.user_id, a.created_at FROM public.audit_log a
                                   WHERE a.tabela = 'despesas' AND a.registro_id = NEW.id
                                     AND (a.acao = 'INSERT' OR a.campos_alterados && ARRAY['valor', 'data_despesa']))
                 SELECT 1 FROM escrita e WHERE e.created_at = (SELECT max(created_at) FROM escrita) AND e.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Quem lançou a despesa não aprova. Decide outra pessoa do RH ou o administrador.' USING ERRCODE = '42501';
  END IF;
  -- as funcoes de decisao rodam com o dono, e as rotinas com a conta de servico
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.status, 'pendente') NOT IN ('rascunho', 'pendente') OR NEW.aprovado_por IS NOT NULL OR NEW.aprovado_em IS NOT NULL
       OR NEW.folha_id IS NOT NULL OR NEW.integrado_folha_em IS NOT NULL THEN
      RAISE EXCEPTION 'A despesa começa pendente e sem aprovação.' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por OR NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em
     OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovado', 'rejeitado')) THEN
    RAISE EXCEPTION 'A despesa só é aprovada ou rejeitada pelos botões Aprovar e Rejeitar.' USING ERRCODE = '22023';
  END IF;
  IF OLD.status NOT IN ('rascunho', 'pendente') AND (NEW.valor, NEW.data_despesa) IS DISTINCT FROM (OLD.valor, OLD.data_despesa) THEN
    RAISE EXCEPTION 'O valor e a data de uma despesa cancelada, paga ou já na folha não mudam.' USING ERRCODE = '22023';
  END IF;
  IF NEW.folha_id IS DISTINCT FROM OLD.folha_id OR NEW.integrado_folha_em IS DISTINCT FROM OLD.integrado_folha_em
     OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'integrado_folha') THEN
    IF OLD.status IS DISTINCT FROM 'aprovado' OR NOT COALESCE(public.pode_gerir_rh(NEW.empresa_id), false) THEN
      RAISE EXCEPTION 'Só o RH integra despesa à folha, e só depois de aprovada.' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'pago' AND OLD.status NOT IN ('aprovado', 'integrado_folha') THEN
    RAISE EXCEPTION 'Só despesa aprovada pode ser marcada como paga.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_despesa_decisao_protegida ON public.despesas;
CREATE TRIGGER trg_despesa_decisao_protegida BEFORE INSERT OR UPDATE ON public.despesas
  FOR EACH ROW EXECUTE FUNCTION public.fn_despesa_decisao_protegida();

-- 3. HORA EXTRA: quem decidiu e quando sao do banco, nao da tela ------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_hora_extra_decisao_protegida()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id) THEN
    RAISE EXCEPTION 'A hora extra não troca de pessoa nem de empresa. Exclua esta e faça outra.' USING ERRCODE = '22023';
  END IF;
  -- quem escreveu as horas e o dia que valem e quem lancou; o anterior fica na trilha
  IF auth.uid() IS NOT NULL THEN
    NEW.created_by := CASE WHEN TG_OP = 'INSERT' OR (NEW.horas_solicitadas, NEW.data) IS DISTINCT FROM (OLD.horas_solicitadas, OLD.data)
                           THEN auth.uid() ELSE OLD.created_by END;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status <> 'pendente' AND (NEW.horas_solicitadas, NEW.data) IS DISTINCT FROM (OLD.horas_solicitadas, OLD.data) THEN
    -- a decisao vale para as horas e o dia que foram decididos; a anterior fica na trilha
    NEW.status := 'pendente';
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovada', 'aprovado')
     AND NEW.created_by = auth.uid() AND NOT COALESCE(public.is_admin(auth.uid()), false) THEN
    RAISE EXCEPTION 'Quem lançou a hora extra não aprova. Decide outra pessoa do RH ou o administrador.' USING ERRCODE = '42501';
  END IF;
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.status, 'pendente') <> 'pendente' OR NEW.aprovado_por IS NOT NULL OR NEW.aprovado_em IS NOT NULL THEN
      RAISE EXCEPTION 'A hora extra começa pendente e sem aprovação.' USING ERRCODE = '22023';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.aprovado_por := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE auth.uid() END;
    NEW.aprovado_em := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE now() END;
  ELSIF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por OR NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em THEN
    RAISE EXCEPTION 'Quem aprovou a hora extra só muda com uma nova decisão.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_hora_extra_decisao_protegida ON public.solicitacoes_hora_extra;
CREATE TRIGGER trg_hora_extra_decisao_protegida BEFORE INSERT OR UPDATE ON public.solicitacoes_hora_extra
  FOR EACH ROW EXECUTE FUNCTION public.fn_hora_extra_decisao_protegida();

-- 4. BANCO DE HORAS: a pessoa tem de ser da empresa do lancamento, e quem lancou e quem esta logado ------------------
CREATE OR REPLACE FUNCTION public.fn_banco_horas_pessoa_da_empresa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_empresa uuid;
BEGIN
  SELECT c.empresa_id INTO v_empresa FROM public.colaboradores c WHERE c.id = NEW.colaborador_id;
  IF NEW.empresa_id IS NULL THEN NEW.empresa_id := v_empresa; END IF;
  IF NEW.empresa_id IS DISTINCT FROM v_empresa THEN
    RAISE EXCEPTION 'Esta pessoa não é da empresa do lançamento.' USING ERRCODE = '22023';
  END IF;
  -- mudou as horas, o dia ou o sentido: o lancamento passa a ser de quem mudou, e o anterior fica na trilha
  IF auth.uid() IS NOT NULL THEN
    NEW.created_by := CASE WHEN TG_OP = 'INSERT' OR (NEW.horas, NEW.data, NEW.tipo, NEW.percentual_adicional, NEW.colaborador_id)
                                IS DISTINCT FROM (OLD.horas, OLD.data, OLD.tipo, OLD.percentual_adicional, OLD.colaborador_id)
                           THEN auth.uid() ELSE OLD.created_by END;
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_banco_horas_pessoa_da_empresa ON public.banco_horas;
CREATE TRIGGER trg_banco_horas_pessoa_da_empresa BEFORE INSERT OR UPDATE ON public.banco_horas
  FOR EACH ROW EXECUTE FUNCTION public.fn_banco_horas_pessoa_da_empresa();

-- PONTO: o dia aprovado e o ajuste aprovado tambem voltam a esperar quando as horas ou a data mudam ---------------------
CREATE OR REPLACE FUNCTION public.fn_ponto_aprovacao_vale_o_aprovado()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  c_horas constant text[] := ARRAY['colaborador_id', 'data', 'entrada_1', 'saida_1', 'entrada_2', 'saida_2', 'entrada_3', 'saida_3', 'entrada_4', 'saida_4',
    'entrada_5', 'saida_5', 'entrada_6', 'saida_6', 'horas_trabalhadas', 'horas_extras', 'horas_extras_50', 'horas_extras_100', 'horas_noturnas', 'horas_falta',
    'registro_ponto_id', 'campo_alterado', 'valor_anterior', 'valor_novo'];
  v_mudou boolean;
BEGIN
  SELECT bool_or(to_jsonb(NEW) -> c IS DISTINCT FROM to_jsonb(OLD) -> c) INTO v_mudou FROM unnest(c_horas) c;
  IF NOT v_mudou THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'registros_ponto' THEN
    IF COALESCE(OLD.aprovado, false) THEN
      NEW := jsonb_populate_record(NEW, '{"aprovado": false, "aprovado_por": null, "aprovado_em": null}'::jsonb);
    END IF;
  ELSIF OLD.status IS DISTINCT FROM 'pendente' THEN
    NEW := jsonb_populate_record(NEW, '{"status": "pendente", "aprovado_por": null, "aprovado_em": null}'::jsonb);
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_zz_ponto_aprovacao_vale_o_aprovado ON public.registros_ponto;
CREATE TRIGGER trg_zz_ponto_aprovacao_vale_o_aprovado BEFORE UPDATE ON public.registros_ponto
  FOR EACH ROW EXECUTE FUNCTION public.fn_ponto_aprovacao_vale_o_aprovado();
DROP TRIGGER IF EXISTS trg_zz_ponto_aprovacao_vale_o_aprovado ON public.ajustes_ponto;
CREATE TRIGGER trg_zz_ponto_aprovacao_vale_o_aprovado BEFORE UPDATE ON public.ajustes_ponto
  FOR EACH ROW EXECUTE FUNCTION public.fn_ponto_aprovacao_vale_o_aprovado();

-- A trilha guarda a versao anterior, com quem tinha aprovado. registros_ponto ja a tem.
DROP TRIGGER IF EXISTS audit_solicitacoes_hora_extra ON public.solicitacoes_hora_extra;
CREATE TRIGGER audit_solicitacoes_hora_extra AFTER INSERT OR UPDATE OR DELETE ON public.solicitacoes_hora_extra FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();
DROP TRIGGER IF EXISTS audit_despesas ON public.despesas;
CREATE TRIGGER audit_despesas AFTER INSERT OR UPDATE OR DELETE ON public.despesas FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();
DROP TRIGGER IF EXISTS audit_banco_horas ON public.banco_horas;
CREATE TRIGGER audit_banco_horas AFTER INSERT OR UPDATE OR DELETE ON public.banco_horas FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();
DROP TRIGGER IF EXISTS audit_ajustes_ponto ON public.ajustes_ponto;
CREATE TRIGGER audit_ajustes_ponto AFTER INSERT OR UPDATE OR DELETE ON public.ajustes_ponto FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();
-- As travas acima e a ligacao da conta perguntam a trilha quem escreveu: so o banco e as funcoes escrevem nela.
-- A tela registra por registrar_auditoria, que grava em audit_log_unified e segue igual.
REVOKE INSERT ON public.audit_log FROM PUBLIC, anon, authenticated;

-- 5. A LIGACAO DA CONTA AO CADASTRO: so o administrador, ou a automatica do portal ---------------------------------
-- Vale tambem para a conta de servico quando ela diz em nome de quem grava. Carga e rotina, sem pessoa, seguem iguais.
CREATE OR REPLACE FUNCTION public.fn_colaborador_vinculo_protegido()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_quem uuid := public.quem_pediu();
  v_mudou boolean := TG_OP = 'INSERT';
BEGIN
  IF v_quem IS NULL OR COALESCE(public.is_admin(v_quem), false) THEN RETURN NEW; END IF;

  -- a ligacao automatica pelo e-mail confirmado roda com o dono e tem a propria regra, logo abaixo
  IF current_user IN ('authenticated', 'service_role')
     AND ((TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL) OR (TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id)) THEN
    RAISE EXCEPTION 'A conta é ligada ao cadastro pelo administrador, ou sozinha quando a pessoa abre o portal.' USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_mudou := (NEW.cpf, NEW.email, NEW.email_corporativo, NEW.email_pessoal) IS DISTINCT FROM (OLD.cpf, OLD.email, OLD.email_corporativo, OLD.email_pessoal);
    IF v_mudou AND (OLD.user_id IS NOT NULL OR public.sou_esta_pessoa(OLD.id)) THEN
      RAISE EXCEPTION 'O CPF e o e-mail do próprio cadastro, ou de um cadastro já ligado a uma conta, só mudam pelo administrador.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF v_mudou AND public.identidade_e_minha(NULL, NEW.cpf, ARRAY[NEW.email, NEW.email_corporativo, NEW.email_pessoal]::text[]) THEN
    RAISE EXCEPTION 'O cadastro com o seu próprio CPF ou e-mail é feito pelo administrador.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_colaborador_vinculo_protegido ON public.colaboradores;
CREATE TRIGGER trg_colaborador_vinculo_protegido BEFORE INSERT OR UPDATE OF user_id, cpf, email, email_corporativo, email_pessoal ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaborador_vinculo_protegido();

-- A trilha guarda tambem a pessoa que a conta de servico informou. O resto do corpo fica igual.
DO $trilha$
DECLARE
  v_def text := pg_get_functiondef('public.log_audit_change()'::regprocedure);
  c_de constant text := 'current_user_id := auth.uid();';
  c_para constant text := 'current_user_id := public.quem_pediu();';
BEGIN
  IF strpos(v_def, c_para) > 0 THEN RETURN; END IF;
  IF strpos(v_def, c_de) = 0 THEN RAISE EXCEPTION 'log_audit_change mudou: o autor esperado nao foi encontrado'; END IF;
  EXECUTE replace(v_def, c_de, c_para);
END
$trilha$;

-- A ligacao automatica pelo e-mail nao vale quando foi a propria conta que escreveu esse e-mail no cadastro.
CREATE OR REPLACE FUNCTION public.vincular_colaborador_ao_usuario()
RETURNS TABLE(colaborador_id uuid, empresa_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_email     text;
  v_confirmed boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;

  SELECT lower(trim(u.email)), (u.email_confirmed_at IS NOT NULL)
    INTO v_email, v_confirmed
    FROM auth.users u WHERE u.id = v_uid;

  -- Sem posse comprovada do endereço não há vínculo: uma conta criada com o
  -- e-mail de outra pessoa não pode tomar o cadastro dela (SEC_0002).
  IF v_email IS NULL OR v_email = '' OR NOT v_confirmed THEN
    RETURN;
  END IF;

  -- Só vincula quando o e-mail identifica UM colaborador por empresa — contando
  -- TODOS os cadastros (vinculados ou não). Se um duplicado já está vinculado,
  -- o restante NÃO vira candidato único para outra conta assumir (SEC-1/review).
  RETURN QUERY
  WITH cand AS (
    SELECT c.id, c.empresa_id AS emp,
           count(*) OVER (PARTITION BY c.empresa_id) AS n
      FROM public.colaboradores c
     WHERE (   lower(trim(c.email))             = v_email
            OR lower(trim(c.email_corporativo)) = v_email
            OR lower(trim(c.email_pessoal))     = v_email)
  )
  UPDATE public.colaboradores c
     SET user_id = v_uid
    FROM cand
   WHERE c.id = cand.id
     AND cand.n = 1
     AND c.user_id IS NULL
     -- a trilha do cadastro (audit_log, que ninguem altera nem apaga) diz quem escreveu cada e-mail por ultimo
     AND (COALESCE(public.is_admin(v_uid), false) OR NOT EXISTS (
           SELECT 1 FROM unnest(ARRAY['email', 'email_corporativo', 'email_pessoal']) campo
            WHERE lower(trim(to_jsonb(c) ->> campo)) = v_email
              AND v_uid = (SELECT a.user_id FROM public.audit_log a
                            WHERE a.tabela = 'colaboradores' AND a.registro_id = c.id
                              AND (a.acao = 'INSERT' OR campo = ANY (a.campos_alterados))
                            ORDER BY a.created_at DESC LIMIT 1)))
   RETURNING c.id, c.empresa_id;
END;
$$;

-- 6. DESPESA PROPRIA AINDA PENDENTE: a pessoa cancela ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_despesa_propria_so_comprovante()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_livres text[] := ARRAY['comprovante_url', 'updated_at'];
BEGIN
  -- o cancelamento passa por cancelar_despesa_propria, que roda com o dono
  IF current_user <> 'authenticated' AND OLD.status IN ('rascunho', 'pendente') AND NEW.status = 'cancelado' THEN
    v_livres := v_livres || ARRAY['status'];
  END IF;
  IF auth.role() = 'authenticated' AND NOT COALESCE(public.pode_gerir_pessoas(OLD.empresa_id), false)
     AND to_jsonb(NEW) - v_livres IS DISTINCT FROM to_jsonb(OLD) - v_livres THEN
    RAISE EXCEPTION 'na propria despesa so o comprovante muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.cancelar_despesa_propria(_despesa_id uuid)
RETURNS public.despesas
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  _row public.despesas;
BEGIN
  UPDATE public.despesas
     SET status = 'cancelado', updated_at = now()
   WHERE id = _despesa_id
     AND status IN ('rascunho', 'pendente')
     AND public.sou_o_colaborador(colaborador_id)
  RETURNING * INTO _row;
  IF _row.id IS NULL THEN
    RAISE EXCEPTION 'Só dá para cancelar a própria despesa, e só enquanto ela está pendente.' USING ERRCODE = '22023';
  END IF;
  RETURN _row;
END
$$;
COMMENT ON FUNCTION public.cancelar_despesa_propria(uuid) IS 'A pessoa cancela a propria despesa ainda pendente. A linha fica guardada como cancelada e no historico.';
REVOKE ALL ON FUNCTION public.cancelar_despesa_propria(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancelar_despesa_propria(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.fn_colaborador_vinculo_protegido() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_ponto_aprovacao_vale_o_aprovado() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_despesa_decisao_protegida() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_hora_extra_decisao_protegida() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_banco_horas_pessoa_da_empresa() FROM PUBLIC, anon, authenticated;
