-- Quem decide pela equipe precisa ter o login ligado a um cadastro, e nunca decide pela propria pessoa.
--
-- Vale para RH e gestor. O administrador decide por todos. Sem ligacao, o banco nao sabe qual e a propria linha:
-- ate la decide outra pessoa do RH ou o administrador. A leitura nao muda.
-- A ligacao do proprio login e o proprio CPF mudam por outra pessoa, e a despesa pendente pode ser cancelada por quem a lancou.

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
          -- a mesma pessoa pode ter cadastro em mais de uma empresa: compara tambem o CPF
          AND NOT EXISTS (
            SELECT 1 FROM public.colaboradores eu JOIN public.colaboradores p ON p.id = _colaborador_id
             WHERE eu.user_id = auth.uid()
               AND (p.id = eu.id OR p.user_id = eu.user_id
                    OR NULLIF(regexp_replace(p.cpf, '\D', '', 'g'), '') = NULLIF(regexp_replace(eu.cpf, '\D', '', 'g'), ''))));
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
  IF OLD.status NOT IN ('rascunho', 'pendente') AND NEW.valor IS DISTINCT FROM OLD.valor THEN
    RAISE EXCEPTION 'O valor de uma despesa já decidida não muda.' USING ERRCODE = '22023';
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

-- 4. BANCO DE HORAS: a pessoa tem de ser da empresa do lancamento ----------------------------------------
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
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_banco_horas_pessoa_da_empresa ON public.banco_horas;
CREATE TRIGGER trg_banco_horas_pessoa_da_empresa BEFORE INSERT OR UPDATE OF empresa_id, colaborador_id ON public.banco_horas
  FOR EACH ROW EXECUTE FUNCTION public.fn_banco_horas_pessoa_da_empresa();

-- 5. A LIGACAO DO LOGIN AO CADASTRO e feita por outra pessoa ------------------------------------------------
-- Vale para quem nao e administrador. Rotina e conta de servico nao tem pessoa logada e seguem iguais.
CREATE OR REPLACE FUNCTION public.fn_colaborador_login_proprio_protegido()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR COALESCE(public.is_admin(v_uid), false) THEN RETURN NEW; END IF;

  -- a ligacao automatica pelo e-mail confirmado roda com o dono e tem a propria regra, logo abaixo
  IF current_user = 'authenticated'
     AND ((TG_OP = 'INSERT' AND NEW.user_id = v_uid)
          OR (TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id AND (NEW.user_id = v_uid OR OLD.user_id = v_uid))) THEN
    RAISE EXCEPTION 'O próprio login é ligado ao cadastro por outra pessoa do RH ou pelo administrador.' USING ERRCODE = '42501';
  END IF;

  -- o CPF reconhece a mesma pessoa em mais de uma empresa: vale tambem para o cadastro ainda sem login
  IF TG_OP = 'UPDATE' AND NEW.cpf IS DISTINCT FROM OLD.cpf
     AND (NEW.user_id = v_uid OR OLD.user_id = v_uid
          OR EXISTS (SELECT 1 FROM public.colaboradores eu WHERE eu.user_id = v_uid
                      AND regexp_replace(eu.cpf, '\D', '', 'g') = NULLIF(regexp_replace(OLD.cpf, '\D', '', 'g'), ''))) THEN
    RAISE EXCEPTION 'O próprio CPF é corrigido por outra pessoa do RH ou pelo administrador.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_colaborador_login_proprio_protegido ON public.colaboradores;
CREATE TRIGGER trg_colaborador_login_proprio_protegido BEFORE INSERT OR UPDATE OF user_id, cpf ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaborador_login_proprio_protegido();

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

REVOKE ALL ON FUNCTION public.fn_colaborador_login_proprio_protegido() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_despesa_decisao_protegida() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_hora_extra_decisao_protegida() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_banco_horas_pessoa_da_empresa() FROM PUBLIC, anon, authenticated;
