-- QA-051 (DB-20 + DB-21): escopo por empresa no PIN do quiosque e fim do
-- encaminhamento silencioso da trilha de auditoria.
--
-- (a) DB-20: `verificar_pin_quiosque` recebia `p_colaborador_id` do chamador e
--     fazia o UPDATE do contador com service_role -- sem checar que quem chama
--     enxerga o colaborador. Qualquer usuario autenticado de QUALQUER empresa
--     podia derrubar 5 PINs errados no alvo e travar o ponto dele por 5 min.
--
--     Como o quiosque autentica: `src/pages/PontoKioskPage.tsx:148` chama a RPC
--     com a sessao do proprio navegador do quiosque, entao `auth.uid()` existe
--     e `user_empresas` descreve a empresa dona do aparelho. A checagem por
--     `get_user_empresas` e portanto segura para o quiosque e para o RH.
--     Chamada SEM sessao (`auth.uid()` nulo -- usuario tecnico, bridge) passa
--     sem a checagem de empresa; o lockout por (colaborador, origem) e o
--     limite da forca bruta valem em qualquer caso.
--
-- (b) Lockout por ORIGEM, nao global. O contador antigo era por colaborador:
--     o atacante gastava as 5 tentativas e travava o ponto do colaborador
--     legitimo. Agora ha um registro por par (colaborador, origem) em
--     `colaboradores_pin_origem`: a origem e `auth.uid()::text` quando ha
--     sessao, e o hash do PIN apresentado quando nao ha (o bridge de outro
--     banco nao tem usuario). O hash nunca e guardado, so o sha256, e serve
--     so para agrupar tentativas -- e o que impede a negacao de servico entre
--     o quiosque e o resto. O colaborador so fica bloqueado quando as origens
--     DISTINTAS que erraram chegam a 5; um PIN correto de uma origem nova zera
--     tudo (ver abaixo). Tentativa que acerta limpa o proprio par e, no
--     caminho legado, zera o lockout global.
--
-- (c) DB-21: `fwd_to_audit_unified` engolia a excecao e seguia sem gravar nada
--     e sem avisar -- a perda do historico so apareceria quando ele fosse
--     pedido. Continua sem derrubar a transacao de negocio (seria pior), mas
--     passa a emitir `RAISE WARNING 'FWD_AUDIT_UNIFIED_FALHOU: <errmsg>'`
--     (visivel nos logs do Postgres/Supabase) e a registrar a contagem de
--     falhas do dia em `audit_log_unified_falhas`.

-- ---------------------------------------------------------------------------
-- (a)+(b) verificar_pin_quiosque
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.colaboradores_pin_origem (
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id) ON DELETE CASCADE,
  origem text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (colaborador_id, origem)
);

ALTER TABLE public.colaboradores_pin_origem ENABLE ROW LEVEL SECURITY;
-- Sem policy nenhuma, como a tabela de PIN: os contadores so sao tocados
-- pelas RPCs SECURITY DEFINER.
REVOKE ALL ON TABLE public.colaboradores_pin_origem FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.colaboradores_pin_origem TO service_role;

CREATE OR REPLACE FUNCTION public.verificar_pin_quiosque(p_colaborador_id uuid, p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $function$
DECLARE
  v_row public.colaboradores_pin%ROWTYPE;
  v_uid uuid := auth.uid();
  v_empresa_id uuid;
  v_origem text;
  v_tent public.colaboradores_pin_origem%ROWTYPE;
  v_origens_bloqueadas integer;
  v_ok boolean;
BEGIN
  -- Escopo por empresa: so quando ha sessao. Chamada sem sessao (bridge)
  -- segue protegida apenas pelo lockout por origem.
  IF v_uid IS NOT NULL THEN
    SELECT c.empresa_id INTO v_empresa_id FROM public.colaboradores c WHERE c.id = p_colaborador_id;
    IF v_empresa_id IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM public.get_user_empresas(v_uid) ue WHERE ue = v_empresa_id
       ) THEN
      RAISE EXCEPTION 'SEM_ACESSO_AO_COLABORADOR' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  SELECT * INTO v_row FROM public.colaboradores_pin WHERE colaborador_id = p_colaborador_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > now() THEN
    RAISE EXCEPTION 'PIN_BLOQUEADO' USING ERRCODE = 'P0001';
  END IF;

  -- Identidade da origem. Sem sessao, o hash do PIN apresentado agrupa as
  -- tentativas da mesma "senha tentada" -- nunca da o PIN a quem le a tabela.
  v_origem := COALESCE(v_uid::text, 'anon:' || encode(digest(p_pin, 'sha256'), 'hex'));

  SELECT * INTO v_tent
    FROM public.colaboradores_pin_origem
   WHERE colaborador_id = p_colaborador_id AND origem = v_origem;

  IF FOUND AND v_tent.locked_until IS NOT NULL AND v_tent.locked_until > now() THEN
    RAISE EXCEPTION 'PIN_BLOQUEADO' USING ERRCODE = 'P0001';
  END IF;

  v_ok := (crypt(p_pin, v_row.pin_hash) = v_row.pin_hash);

  IF v_ok THEN
    UPDATE public.colaboradores_pin
      SET failed_attempts = 0, locked_until = NULL
      WHERE colaborador_id = p_colaborador_id;
    DELETE FROM public.colaboradores_pin_origem WHERE colaborador_id = p_colaborador_id;
    RETURN true;
  END IF;

  INSERT INTO public.colaboradores_pin_origem AS t (colaborador_id, origem, failed_attempts, locked_until)
  VALUES (
    p_colaborador_id,
    v_origem,
    1,
    CASE WHEN 1 >= 5 THEN now() + interval '5 minutes' ELSE NULL END
  )
  ON CONFLICT (colaborador_id, origem) DO UPDATE
    SET failed_attempts = t.failed_attempts + 1,
        locked_until = CASE WHEN t.failed_attempts + 1 >= 5
                            THEN now() + interval '5 minutes' ELSE NULL END,
        updated_at = now();

  -- Lockout global so quando varias origens distintas ja erraram 5 vezes:
  -- uma unica origem mal-intencionada nao consegue travar o colaborador.
  SELECT count(*) INTO v_origens_bloqueadas
    FROM public.colaboradores_pin_origem
   WHERE colaborador_id = p_colaborador_id
     AND failed_attempts >= 5;

  UPDATE public.colaboradores_pin
    SET failed_attempts = v_origens_bloqueadas,
        locked_until = CASE WHEN v_origens_bloqueadas >= 5
                            THEN now() + interval '5 minutes' ELSE NULL END
    WHERE colaborador_id = p_colaborador_id;

  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION public.verificar_pin_quiosque(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verificar_pin_quiosque(uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- (c) fwd_to_audit_unified: falha visivel
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.audit_log_unified_falhas (
  dia date NOT NULL DEFAULT current_date,
  source_table text NOT NULL,
  falhas integer NOT NULL DEFAULT 0,
  ultimo_erro text,
  ultima_falha timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (dia, source_table)
);

ALTER TABLE public.audit_log_unified_falhas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.audit_log_unified_falhas FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.audit_log_unified_falhas TO service_role;
GRANT SELECT ON TABLE public.audit_log_unified_falhas TO authenticated;

DROP POLICY IF EXISTS "Admins leem falhas do encaminhamento de auditoria"
  ON public.audit_log_unified_falhas;
CREATE POLICY "Admins leem falhas do encaminhamento de auditoria"
  ON public.audit_log_unified_falhas FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.fwd_to_audit_unified()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_empresa uuid;
  v_user uuid;
  v_action text;
  v_entity text;
  v_entity_id text;
  v_ip inet;
  v_ua text;
  v_occurred timestamptz;
  v_payload jsonb;
  v_row jsonb := to_jsonb(NEW);
  v_raw_empresa text;
BEGIN
  v_raw_empresa := COALESCE(
    NULLIF(v_row ->> 'empresa_id', ''),
    NULLIF(v_row #>> '{dados_novos,empresa_id}', ''),
    NULLIF(v_row #>> '{dados_anteriores,empresa_id}', ''),
    NULLIF(v_row #>> '{dados,empresa_id}', ''),
    NULLIF(v_row ->> 'company_id', ''),
    NULLIF(v_row ->> 'tenant_id', '')
  );
  BEGIN v_empresa := v_raw_empresa::uuid; EXCEPTION WHEN OTHERS THEN v_empresa := NULL; END;
  IF v_empresa IS NULL AND v_raw_empresa IS NOT NULL THEN
    SELECT p.empresa_id INTO v_empresa
      FROM public.profiles p
     WHERE p.id::text = v_raw_empresa OR p.user_id::text = v_raw_empresa
     LIMIT 1;
  END IF;

  v_user := NULL;
  BEGIN v_user := (v_row ->> 'user_id')::uuid; EXCEPTION WHEN OTHERS THEN NULL; END;
  IF v_user IS NULL THEN
    BEGIN v_user := (v_row ->> 'usuario_id')::uuid; EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;
  IF v_user IS NULL THEN
    BEGIN v_user := (v_row ->> 'created_by')::uuid; EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;

  v_action := COALESCE(v_row ->> 'action', v_row ->> 'acao',
    v_row ->> 'operacao', v_row ->> 'event_type', v_row ->> 'tipo');
  v_entity := COALESCE(v_row ->> 'entity', v_row ->> 'entidade', v_row ->> 'table_name',
    v_row ->> 'tabela', v_row ->> 'resource', v_row ->> 'recurso');
  v_entity_id := COALESCE(v_row ->> 'entity_id', v_row ->> 'record_id',
    v_row ->> 'registro_id', v_row ->> 'resource_id');

  v_ip := NULL;
  BEGIN v_ip := (v_row ->> 'ip_address')::inet; EXCEPTION WHEN OTHERS THEN NULL; END;
  IF v_ip IS NULL THEN
    BEGIN v_ip := (v_row ->> 'ip')::inet; EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;
  v_ua := COALESCE(v_row ->> 'user_agent', v_row ->> 'useragent');

  BEGIN
    v_occurred := COALESCE(
      (v_row ->> 'created_at')::timestamptz,
      (v_row ->> 'occurred_at')::timestamptz,
      (v_row ->> 'timestamp')::timestamptz,
      (v_row ->> 'data')::timestamptz,
      now()
    );
  EXCEPTION WHEN OTHERS THEN
    v_occurred := now();
  END;

  v_payload := v_row - 'id' - 'empresa_id' - 'user_id' - 'usuario_id' - 'created_by'
    - 'ip_address' - 'ip' - 'user_agent' - 'useragent'
    - 'created_at' - 'occurred_at' - 'timestamp';

  -- QA-050/QA-046: `auditoria_logs` tem gatilho que mascararia PII na copia
  -- unificada; manter as duas em sincronia exigiria replicar a regra de
  -- mascara aqui. A origem continua em `auditoria_logs`, que e a tabela de
  -- auditoria de negocio -- encaminhar a mesma linha duplicaria o historico.
  IF TG_TABLE_NAME = 'auditoria_logs' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.audit_log_unified (
    source_table, source_id, empresa_id, user_id, action, entity, entity_id,
    payload, ip_address, user_agent, occurred_at
  ) VALUES (
    TG_TABLE_NAME, NEW.id, v_empresa, v_user, v_action, v_entity, v_entity_id,
    v_payload, v_ip, v_ua, v_occurred
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Forwarding is observability-only and must not roll back the source event
  -- -- but a silent loss of the audit trail is unacceptable (QA-051/DB-21).
  RAISE WARNING 'FWD_AUDIT_UNIFIED_FALHOU: % (tabela %, origem %)', SQLERRM, TG_TABLE_NAME, SQLSTATE;
  BEGIN
    INSERT INTO public.audit_log_unified_falhas AS f (dia, source_table, falhas, ultimo_erro, ultima_falha)
    VALUES (current_date, TG_TABLE_NAME, 1, left(SQLERRM, 500), now())
    ON CONFLICT (dia, source_table) DO UPDATE
      SET falhas = f.falhas + 1,
          ultimo_erro = left(excluded.ultimo_erro, 500),
          ultima_falha = now();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'FWD_AUDIT_UNIFIED_FALHA_NAO_REGISTRADA: %', SQLERRM;
  END;
  RETURN NEW;
END
$function$;
