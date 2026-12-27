-- Funcoes que falhavam ao ler ou montar a resposta: regimento de SST, link de contrato, periodo aquisitivo e
-- arquivo da auditoria. Nenhuma linha existente muda. So CREATE OR REPLACE: permissoes e gatilhos ficam como estao.
SET lock_timeout = '10s';

CREATE OR REPLACE FUNCTION public.audit_delete_operation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.audit_log (
    user_id,
    acao,
    tabela,
    registro_id,
    empresa_id,
    dados_anteriores
  ) VALUES (
    -- vazio quando quem exclui e uma rotina: o autor precisa ser uma conta que existe
    auth.uid(),
    'DELETE',
    TG_TABLE_NAME,
    OLD.id,
    CASE WHEN TG_TABLE_NAME IN ('empresas') THEN OLD.id
         WHEN to_jsonb(OLD) ? 'empresa_id' THEN (to_jsonb(OLD)->>'empresa_id')::uuid
         -- dependente nao guarda a empresa: vale a do colaborador
         ELSE (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = (to_jsonb(OLD)->>'colaborador_id')::uuid)
    END,
    to_jsonb(OLD)
  );
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.contrato_assinar_por_token(p_token text, p_cpf text, p_nome_completo text, p_ip inet DEFAULT NULL::inet, p_user_agent text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_hash TEXT;
  v_tok RECORD;
  v_assinatura_hash TEXT;
  v_cpf_limpo TEXT;
  v_ip INET;
  v_xff TEXT;
  v_jwt_role TEXT;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN RAISE EXCEPTION 'Token inválido'; END IF;
  IF p_nome_completo IS NULL OR length(trim(p_nome_completo)) < 5 THEN
    RAISE EXCEPTION 'Nome completo obrigatório';
  END IF;

  v_cpf_limpo := regexp_replace(COALESCE(p_cpf,''), '\D', '', 'g');
  IF length(v_cpf_limpo) <> 11 THEN RAISE EXCEPTION 'CPF inválido'; END IF;

  -- IP confiável: p_ip só é honrado para service_role; demais callers usam o
  -- rightmost XFF do gateway (elemento que o gateway anexa — não forjável).
  BEGIN
    v_jwt_role := current_setting('request.jwt.claims', true)::jsonb ->> 'role';
  EXCEPTION WHEN OTHERS THEN
    v_jwt_role := NULL;
  END;
  IF current_user = 'service_role' OR v_jwt_role = 'service_role' THEN
    v_ip := p_ip;
  ELSE
    BEGIN
      v_xff := current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for';
    EXCEPTION WHEN OTHERS THEN
      v_xff := NULL;
    END;
    BEGIN
      v_ip := NULLIF(btrim(split_part(v_xff, ',', -1)), '')::inet;
    EXCEPTION WHEN OTHERS THEN
      v_ip := NULL;
    END;
  END IF;

  v_hash := encode(digest(p_token, 'sha256'), 'hex');

  SELECT * INTO v_tok FROM public.contrato_assinatura_tokens
  WHERE token_hash = v_hash FOR UPDATE;

  IF v_tok IS NULL THEN RAISE EXCEPTION 'Token não encontrado'; END IF;
  IF v_tok.revogado_em IS NOT NULL THEN RAISE EXCEPTION 'Token revogado'; END IF;
  IF v_tok.usado_em IS NOT NULL THEN RAISE EXCEPTION 'Token já utilizado'; END IF;
  IF v_tok.expira_em < now() THEN RAISE EXCEPTION 'Token expirado'; END IF;

  IF v_tok.cpf_esperado IS NOT NULL
    AND regexp_replace(v_tok.cpf_esperado, '\D', '', 'g') <> v_cpf_limpo THEN
    RAISE EXCEPTION 'CPF não confere com o destinatário';
  END IF;

  -- Hash de assinatura: contrato_sha256 + cpf + nome + timestamp + ip
  v_assinatura_hash := encode(digest(
    COALESCE((SELECT sha256 FROM public.contratos_gerados WHERE id = v_tok.contrato_id),'') ||
    v_cpf_limpo || upper(trim(p_nome_completo)) ||
    now()::text || COALESCE(v_ip::text,''),
    'sha256'
  ), 'hex');

  UPDATE public.contrato_assinatura_tokens
  SET usado_em = now(),
      assinado_ip = v_ip,
      assinado_ua = p_user_agent,
      assinatura_hash = v_assinatura_hash
  WHERE id = v_tok.id;

  UPDATE public.contratos_gerados
  SET status = 'assinado',
      assinado_em = now(),
      assinatura_metadata = jsonb_build_object(
        'cpf', v_cpf_limpo,
        'nome', upper(trim(p_nome_completo)),
        'ip', v_ip::text,
        'user_agent', p_user_agent,
        'assinatura_hash', v_assinatura_hash,
        'assinado_em', now()
      )
  WHERE id = v_tok.contrato_id;

  RETURN jsonb_build_object(
    'success', true,
    'contrato_id', v_tok.contrato_id,
    'assinatura_hash', v_assinatura_hash,
    'assinado_em', now()
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.contrato_consultar_por_token(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions'
AS $function$
DECLARE
  v_hash TEXT;
  v_tok RECORD;
  v_c RECORD;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN RAISE EXCEPTION 'Token inválido'; END IF;
  v_hash := encode(digest(p_token, 'sha256'), 'hex');

  SELECT * INTO v_tok FROM public.contrato_assinatura_tokens WHERE token_hash = v_hash;
  IF v_tok IS NULL THEN RAISE EXCEPTION 'Token não encontrado'; END IF;
  IF v_tok.revogado_em IS NOT NULL THEN RAISE EXCEPTION 'Token revogado'; END IF;
  IF v_tok.usado_em IS NOT NULL THEN RAISE EXCEPTION 'Token já utilizado'; END IF;
  IF v_tok.expira_em < now() THEN RAISE EXCEPTION 'Token expirado'; END IF;
  IF v_tok.tentativas > 20 THEN RAISE EXCEPTION 'Muitas tentativas'; END IF;

  UPDATE public.contrato_assinatura_tokens SET tentativas = tentativas + 1 WHERE id = v_tok.id;

  SELECT id, empresa_id, status, sha256, storage_path, data_inicio, data_fim, template_id
    INTO v_c FROM public.contratos_gerados WHERE id = v_tok.contrato_id;

  RETURN jsonb_build_object(
    'contrato_id', v_c.id,
    'status', v_c.status,
    'sha256', v_c.sha256,
    'data_inicio', v_c.data_inicio,
    'data_fim', v_c.data_fim,
    'requer_cpf', (v_tok.cpf_esperado IS NOT NULL),
    'expira_em', v_tok.expira_em
  );
END;
$function$;

-- Contrato: estender o prazo do link, mostrar o texto antes de assinar e recusar link que o RH cancelou.
CREATE OR REPLACE FUNCTION public.contrato_estender_expiracao(p_token_id uuid, p_dias integer DEFAULT 7)
 RETURNS TABLE(id uuid, expira_em timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_empresa uuid;
  v_role text;
  v_current timestamptz;
  v_new timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;
  IF p_dias IS NULL OR p_dias < 1 OR p_dias > 30 THEN
    RAISE EXCEPTION 'extensão deve estar entre 1 e 30 dias' USING ERRCODE = '22023';
  END IF;

  SELECT t.empresa_id, t.expira_em
    INTO v_empresa, v_current
  FROM public.contrato_assinatura_tokens t
  WHERE t.id = p_token_id
    AND t.revogado_em IS NULL
    AND t.usado_em IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'token inexistente, revogado ou já utilizado' USING ERRCODE = '02000';
  END IF;

  SELECT ur.role::text INTO v_role
  FROM public.user_roles ur
  WHERE ur.user_id = v_user
    AND ur.role::text IN ('admin','rh','super_admin')
  LIMIT 1;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'perfil sem permissão para estender token' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_empresas ue
    WHERE ue.user_id = v_user AND ue.empresa_id = v_empresa
  ) THEN
    RAISE EXCEPTION 'sem acesso à empresa do token' USING ERRCODE = '42501';
  END IF;

  v_new := GREATEST(v_current, now()) + make_interval(days => p_dias);

  UPDATE public.contrato_assinatura_tokens t
     SET expira_em = v_new
   WHERE t.id = p_token_id
  RETURNING t.id, t.expira_em
  INTO id, expira_em;

  RETURN NEXT;
END;
$function$;

-- audit-migration-style: allow-silent-drop a mesma funcao volta logo abaixo com o CPF; duas versoes deixariam a chamada ambigua
DROP FUNCTION IF EXISTS public.contrato_preview_url_por_token(text);
CREATE OR REPLACE FUNCTION public.contrato_preview_url_por_token(p_token text, p_cpf text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions'
AS $function$
DECLARE
  v_token_hash text;
  v_tok record;
  v_contrato record;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN
    RAISE EXCEPTION 'Token inválido';
  END IF;
  v_token_hash := encode(digest(p_token, 'sha256'), 'hex');

  SELECT * INTO v_tok
  FROM public.contrato_assinatura_tokens
  WHERE token_hash = v_token_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token não encontrado ou inválido';
  END IF;
  IF v_tok.revogado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Token revogado';
  END IF;
  IF v_tok.usado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Contrato já assinado';
  END IF;
  IF v_tok.expira_em < now() THEN
    RAISE EXCEPTION 'Token expirado';
  END IF;

  IF v_tok.tentativas > 20 THEN
    RAISE EXCEPTION 'Muitas tentativas';
  END IF;

  -- Com CPF informado pelo RH, a previa pede o mesmo CPF da assinatura. E resposta, e nao erro, para a contagem ficar gravada.
  IF v_tok.cpf_esperado IS NOT NULL
     AND regexp_replace(COALESCE(p_cpf, ''), '\D', '', 'g') <> regexp_replace(v_tok.cpf_esperado, '\D', '', 'g') THEN
    IF COALESCE(p_cpf, '') <> '' THEN
      UPDATE public.contrato_assinatura_tokens SET tentativas = tentativas + 1 WHERE id = v_tok.id;
    END IF;
    RETURN jsonb_build_object('requer_cpf', true);
  END IF;

  SELECT id, html_final, sha256 INTO v_contrato
  FROM public.contratos_gerados
  WHERE id = v_tok.contrato_id
  LIMIT 1;

  IF NOT FOUND OR COALESCE(v_contrato.html_final, '') = '' THEN
    RAISE EXCEPTION 'Documento indisponível';
  END IF;

  -- O texto vai para a propria pagina, em quadro isolado: nao se cria endereco do arquivo que possa circular.
  RETURN jsonb_build_object('html', v_contrato.html_final, 'sha256', v_contrato.sha256);
END;
$function$;
REVOKE ALL ON FUNCTION public.contrato_preview_url_por_token(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contrato_preview_url_por_token(text, text) TO anon, authenticated, service_role;

-- Periodo aquisitivo: a conta usava um tipo que o extract nao aceita.
CREATE OR REPLACE FUNCTION public.fn_calculate_periodo_aquisitivo(_colaborador_id uuid)
 RETURNS TABLE(inicio date, fim date)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
    data_adm DATE;
    anos_completos INTEGER;
BEGIN
    SELECT data_admissao INTO data_adm FROM public.colaboradores WHERE id = _colaborador_id;
    anos_completos := GREATEST(EXTRACT(YEAR FROM age(CURRENT_DATE, data_adm))::integer, 0);
    
    IF data_adm IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY SELECT 
        (data_adm + (anos_completos * interval '1 year'))::DATE,
        (data_adm + ((anos_completos + 1) * interval '1 year') - interval '1 day')::DATE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fwd_to_audit_unified()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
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

-- Auditoria: mudar linha antiga para o arquivo sem perder nenhuma, e registrar a exclusao de dependente.
CREATE OR REPLACE FUNCTION public.maintenance_archive_old_audit(_days integer DEFAULT 180, _batch integer DEFAULT 5000)
 RETURNS TABLE(archived bigint, purged bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cutoff TIMESTAMPTZ := now() - make_interval(days => _days);
  v_archived BIGINT := 0;
  v_lote BIGINT;
  v_ids UUID[];
BEGIN
  LOOP
    SELECT array_agg(id) INTO v_ids
    FROM (
      SELECT id FROM public.audit_log_unified
      WHERE occurred_at < v_cutoff
      ORDER BY occurred_at ASC
      LIMIT _batch
    ) s;

    EXIT WHEN v_ids IS NULL OR array_length(v_ids, 1) = 0;

    -- Muda de tabela num comando so: a linha que nao entrar no arquivo derruba tudo e continua onde estava.
    WITH movidas AS (
      DELETE FROM public.audit_log_unified WHERE id = ANY(v_ids)
      RETURNING id, source_table, source_id, empresa_id, user_id, action, entity, entity_id, payload,
        ip_address, user_agent, occurred_at, ingested_at
    ), arquivadas AS (
      INSERT INTO public.audit_log_unified_archive (id, source_table, source_id, empresa_id, user_id, action,
        entity, entity_id, payload, ip_address, user_agent, occurred_at, ingested_at)
      SELECT * FROM movidas
      RETURNING 1
    )
    SELECT count(*) INTO v_lote FROM arquivadas;
    v_archived := v_archived + v_lote;
  END LOOP;

  -- purged continua na resposta por contrato: nada e apagado sem estar no arquivo
  RETURN QUERY SELECT v_archived, 0::bigint;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sst_regimento_notificar_pendentes(p_empresa_id uuid)
 RETURNS TABLE(notificados integer, ja_assinados integer, sem_user integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_doc RECORD;
  v_notif int := 0;
  v_assin int := 0;
  v_sem_user int := 0;
BEGIN
  -- Requer papel administrativo na empresa
  IF NOT COALESCE(public.pode_gerir_rh(p_empresa_id), false) THEN
    RAISE EXCEPTION 'Acesso negado: requer papel administrativo';
  END IF;

  -- Documento vigente
  SELECT id, titulo, versao
    INTO v_doc
    FROM public.sst_regimento_documentos
   WHERE empresa_id = p_empresa_id
     AND status = 'PUBLICADO'
   ORDER BY versao DESC
   LIMIT 1;

  IF v_doc.id IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0;
    RETURN;
  END IF;

  -- Contadores auxiliares
  SELECT count(*) INTO v_assin
    FROM public.sst_regimento_assinaturas a
    JOIN public.colaboradores c ON c.id = a.colaborador_id
   WHERE a.documento_id = v_doc.id
     AND c.empresa_id = p_empresa_id;

  SELECT count(*) INTO v_sem_user
    FROM public.colaboradores c
   WHERE c.empresa_id = p_empresa_id
     AND COALESCE(c.status, 'ativo') = 'ativo'
     AND c.user_id IS NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.sst_regimento_assinaturas a
        WHERE a.documento_id = v_doc.id AND a.colaborador_id = c.id
     );

  -- Insere notificações para colaboradores ativos, com user_id, ainda não assinantes,
  -- e sem notificação da MESMA versão nos últimos 7 dias (dedupe).
  WITH candidatos AS (
    SELECT c.id AS colaborador_id, c.user_id
      FROM public.colaboradores c
     WHERE c.empresa_id = p_empresa_id
       AND COALESCE(c.status, 'ativo') = 'ativo'
       AND c.user_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM public.sst_regimento_assinaturas a
          WHERE a.documento_id = v_doc.id
            AND a.colaborador_id = c.id
       )
       AND NOT EXISTS (
         SELECT 1 FROM public.notificacoes n
          WHERE n.user_id = c.user_id
            AND n.tipo = 'regimento_sst_pendente'
            AND n.entidade_id = v_doc.id
            AND n.created_at > now() - interval '7 days'
       )
  ), ins AS (
    INSERT INTO public.notificacoes
      (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, lida)
    SELECT
      user_id,
      p_empresa_id,
      'regimento_sst_pendente',
      'Regimento Interno de SST — assinatura pendente',
      format('Você ainda não assinou %s (versão %s). Acesse o portal para regularizar.',
             v_doc.titulo, v_doc.versao),
      'sst_regimento_documento',
      v_doc.id,
      false
    FROM candidatos
    RETURNING 1
  )
  SELECT count(*) INTO v_notif FROM ins;

  RETURN QUERY SELECT v_notif, v_assin, v_sem_user;
END;
$function$;

-- Regimento de SST: lista de quem falta assinar e aviso. Usavam um papel e uma coluna que nao existem, e a lista
-- procurava o ultimo aviso por outro nome.
CREATE OR REPLACE FUNCTION public.sst_regimento_pendentes_lista(p_empresa_id uuid)
 RETURNS TABLE(colaborador_id uuid, nome text, email text, cargo text, departamento text, tem_usuario boolean, ultima_notificacao timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_doc_id uuid;
  v_versao integer;
BEGIN
  IF NOT COALESCE(public.pode_gerir_rh(p_empresa_id), false) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  SELECT d.id, d.versao INTO v_doc_id, v_versao
  FROM public.sst_regimento_documentos d
  WHERE d.empresa_id = p_empresa_id AND d.status = 'PUBLICADO'
  ORDER BY d.versao DESC
  LIMIT 1;

  IF v_doc_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    c.id,
    c.nome_completo::text,
    c.email::text,
    c.cargo::text,
    c.departamento::text,
    (c.user_id IS NOT NULL) AS tem_usuario,
    (
      SELECT MAX(n.created_at)
      FROM public.notificacoes n
      WHERE n.user_id = c.user_id
        AND n.tipo = 'regimento_sst_pendente'
        AND n.entidade_id = v_doc_id
    ) AS ultima_notificacao
  FROM public.colaboradores c
  WHERE c.empresa_id = p_empresa_id
    AND coalesce(c.status::text, 'ativo') = 'ativo'
    AND NOT EXISTS (
      SELECT 1 FROM public.sst_regimento_assinaturas a
      WHERE a.documento_id = v_doc_id AND a.colaborador_id = c.id
    )
  ORDER BY c.nome_completo ASC
  LIMIT 500;
END;
$function$;

RESET lock_timeout;
