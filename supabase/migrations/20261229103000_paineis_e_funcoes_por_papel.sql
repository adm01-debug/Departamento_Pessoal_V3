-- Paineis tecnicos e funcoes conferem o papel e a empresa, como as tabelas que eles leem ou gravam.

-- 1. PAINEIS TECNICOS: na sessao de usuario, so o administrador. Rotina do banco e integracao seguem como antes.
DO $paineis$
DECLARE
  v_nome text;
  v_def text;
BEGIN
  FOREACH v_nome IN ARRAY ARRAY['dp_security_advisors', 'dp_slow_queries', 'v_slow_queries_top50'] LOOP
    IF to_regclass('public.' || v_nome) IS NULL THEN
      RAISE EXCEPTION 'visao % nao existe', v_nome;
    END IF;
    v_def := rtrim(btrim(pg_get_viewdef(to_regclass('public.' || v_nome))), ';');
    CONTINUE WHEN strpos(v_def, 'is_admin(') > 0;
    EXECUTE format('CREATE OR REPLACE VIEW public.%I WITH (security_invoker = true) AS SELECT painel.* FROM (%s) painel
                     WHERE CURRENT_USER <> ''authenticated'' OR public.is_admin(auth.uid())', v_nome, v_def);
  END LOOP;
END
$paineis$;

-- 2. FUNCOES: troca so a condicao de acesso; o resto do corpo fica igual ao que esta no banco.
DO $funcoes$
DECLARE
  f record;
  v_def text;
BEGIN
  FOR f IN
    SELECT * FROM (VALUES
      -- Documento de admissao, comunicado de ferias, regimento, contrato e remessa bancaria: RH da empresa.
      ('public.admissao_anexar_documento_rh(uuid,text,text,text,bigint)',
       'NOT public.user_belongs_to_empresa(auth.uid(), v_empresa)', 'NOT COALESCE(public.pode_gerir_rh(v_empresa), false)'),
      ('public.assinar_aviso_ferias(uuid,text,text,inet,text)',
       'IF v_empresa IS NULL THEN', 'IF v_empresa IS NULL OR NOT COALESCE(public.pode_gerir_rh(v_empresa), false) THEN'),
      ('public.sst_regimento_publicar(uuid)',
       'NOT (public.has_role(auth.uid(), ''admin'') OR public.has_role(auth.uid(), ''rh''))',
       'NOT COALESCE(public.pode_gerir_rh(v_doc.empresa_id), false)'),
      ('public.contrato_gerar_token_assinatura(uuid,text,text,integer)',
       'IF v_empresa IS NULL THEN', 'IF v_empresa IS NULL OR NOT COALESCE(public.pode_gerir_rh(v_empresa), false) THEN'),
      ('public.next_cnab_sequencial(uuid,text)',
       E'AND NOT EXISTS (\n        SELECT 1 FROM public.user_empresas ue\n        WHERE ue.user_id = actor AND ue.empresa_id = p_empresa_id\n      )',
       'AND NOT COALESCE(public.pode_gerir_rh(p_empresa_id), false)'),
      -- Importacao do relogio, medidas, acidentes e trilha de acesso: RH, como as tabelas.
      ('public.notificar_divergencias_afdt(uuid)',
       'EXISTS (SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = v_empresa)',
       'COALESCE(public.pode_gerir_rh(v_empresa), false)'),
      -- o aviso vai para quem resolve a divergencia
      ('public.notificar_divergencias_afdt(uuid)',
       E'WHERE ue.empresa_id = v_empresa\n  )',
       E'WHERE ue.empresa_id = v_empresa\n      AND (public.has_role(ue.user_id, ''rh''::public.app_role) OR public.has_role(ue.user_id, ''admin''::public.app_role))\n  )'),
      ('public.sugerir_proxima_medida(uuid,uuid)',
       '(p_empresa_id = ANY (SELECT get_user_empresas(auth.uid())))', 'COALESCE(public.pode_gerir_rh(p_empresa_id), false)'),
      ('public.sst_cat_dashboard(uuid)',
       'NOT EXISTS (SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = p_empresa_id)',
       'NOT COALESCE(public.pode_gerir_rh(p_empresa_id), false)'),
      ('public.admin_list_pii_access(uuid,timestamp with time zone,timestamp with time zone,text,text,uuid,integer)',
       'public.user_can_manage_tenant_storage(v_uid, _empresa_id)', 'COALESCE(public.pode_gerir_rh(_empresa_id), false)'),
      ('public.admin_list_pii_alerts(uuid,integer,integer)',
       'public.user_can_manage_tenant_storage(v_uid, _empresa_id)', 'COALESCE(public.pode_gerir_rh(_empresa_id), false)')
    ) t(funcao, de, para)
  LOOP
    v_def := pg_get_functiondef(f.funcao::regprocedure);
    CONTINUE WHEN strpos(v_def, f.para) > 0 AND strpos(v_def, f.de) = 0;
    IF strpos(v_def, f.de) = 0 THEN
      RAISE EXCEPTION '% mudou: a condicao de acesso esperada nao foi encontrada', f.funcao;
    END IF;
    EXECUTE replace(v_def, f.de, f.para);
  END LOOP;
END
$funcoes$;
