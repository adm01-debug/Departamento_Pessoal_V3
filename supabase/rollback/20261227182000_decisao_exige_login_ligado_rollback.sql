-- Desfaz a 20261227182000: volta as regras anteriores e retira os gatilhos e a funcao de cancelar.
-- Transacao obrigatoria: a recusa (RAISE EXCEPTION) cancela tudo; sem isto o psql seguia
-- e executava os comandos seguintes. Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction
\set ON_ERROR_STOP on
BEGIN;

DROP TRIGGER IF EXISTS trg_despesa_decisao_protegida ON public.despesas;
DROP TRIGGER IF EXISTS trg_hora_extra_decisao_protegida ON public.solicitacoes_hora_extra;
DROP TRIGGER IF EXISTS trg_banco_horas_pessoa_da_empresa ON public.banco_horas;
DROP FUNCTION IF EXISTS public.fn_despesa_decisao_protegida();
DROP FUNCTION IF EXISTS public.fn_hora_extra_decisao_protegida();
DROP FUNCTION IF EXISTS public.fn_banco_horas_pessoa_da_empresa();
CREATE OR REPLACE FUNCTION public.pode_decidir_ajuste_ponto(_empresa_id uuid, _colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(public.pode_gerir_rh(_empresa_id), false)
      OR (COALESCE(public.pode_gerir_pessoas(_empresa_id), false)
          AND NOT COALESCE(public.sou_o_colaborador(_colaborador_id), false)
          -- cadastro ainda nao ligado ao login: reconhece pelo e-mail
          AND NOT EXISTS (SELECT 1 FROM public.colaboradores c JOIN auth.users u ON u.id = auth.uid()
                           WHERE c.id = _colaborador_id AND lower(btrim(u.email)) IN (lower(btrim(c.email)), lower(btrim(c.email_corporativo)))));
$function$
;
DROP TRIGGER IF EXISTS trg_colaborador_vinculo_protegido ON public.colaboradores;
DROP FUNCTION IF EXISTS public.fn_colaborador_vinculo_protegido();
DROP TRIGGER IF EXISTS trg_zz_ponto_aprovacao_vale_o_aprovado ON public.registros_ponto;
DROP TRIGGER IF EXISTS trg_zz_ponto_aprovacao_vale_o_aprovado ON public.ajustes_ponto;
DROP FUNCTION IF EXISTS public.fn_ponto_aprovacao_vale_o_aprovado();
DROP TRIGGER IF EXISTS audit_solicitacoes_hora_extra ON public.solicitacoes_hora_extra;
DROP TRIGGER IF EXISTS audit_despesas ON public.despesas;
GRANT INSERT ON public.audit_log TO authenticated;
DROP TRIGGER IF EXISTS audit_banco_horas ON public.banco_horas;
DROP TRIGGER IF EXISTS audit_ajustes_ponto ON public.ajustes_ponto;
DO $$ BEGIN
  EXECUTE replace(pg_get_functiondef('public.log_audit_change()'::regprocedure), 'current_user_id := public.quem_pediu();', 'current_user_id := auth.uid();');
END $$;
DROP FUNCTION IF EXISTS public.cancelar_despesa_propria(uuid);
CREATE OR REPLACE FUNCTION public.fn_despesa_propria_so_comprovante()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.role() = 'authenticated' AND NOT COALESCE(public.pode_gerir_pessoas(OLD.empresa_id), false)
     AND to_jsonb(NEW) - ARRAY['comprovante_url', 'updated_at'] IS DISTINCT FROM to_jsonb(OLD) - ARRAY['comprovante_url', 'updated_at'] THEN
    RAISE EXCEPTION 'na propria despesa so o comprovante muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
;
CREATE OR REPLACE FUNCTION public.vincular_colaborador_ao_usuario()
 RETURNS TABLE(colaborador_id uuid, empresa_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
   RETURNING c.id, c.empresa_id;
END;
$function$
;
DROP FUNCTION IF EXISTS public.sou_esta_pessoa(uuid);
DROP FUNCTION IF EXISTS public.identidade_e_minha(uuid, text, text[]);
DROP FUNCTION IF EXISTS public.quem_pediu();

COMMIT;
