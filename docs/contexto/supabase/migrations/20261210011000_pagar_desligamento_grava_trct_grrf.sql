-- Etapa 316: public.pagar_desligamento passa a gravar TRCT e GRRF nas
-- tabelas próprias (criadas em 20261211210000_trct_grrf_criar_tabelas.sql,
-- renomeada de 20261210010000 para evitar colisão de timestamp com
-- 20261210010000_rls_dropa_policies_legadas_sem_escopo.sql já em main), não só como jsonb dentro de
-- audit_log. Cópia literal do corpo de 20261124090000_pagar_desligamento_etapa_concluido.sql
-- com UMA troca: a seção "Obrigações documentais" vira dois INSERTs reais.
--
-- GRRF só é criado quando há multa de FGTS a recolher (v_multa > 0) — sem
-- multa não há guia de recolhimento rescisório. TRCT é sempre emitido: todo
-- desligamento pago tem termo de rescisão.
--
-- ON CONFLICT (desligamento_id) DO NOTHING nos dois: a RPC já é fail-closed
-- contra chamada repetida (o CHECK de status 'homologado' acima aborta a
-- segunda chamada antes de chegar aqui), o ON CONFLICT é só defesa em
-- profundidade contra o índice único criado em 20261211210000_trct_grrf_criar_tabelas.sql.
--
-- Reverter: nova migration com CREATE OR REPLACE do corpo de
-- 20261124090000 (guardado integralmente lá).

DROP FUNCTION IF EXISTS public.pagar_desligamento(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.pagar_desligamento(
  _desligamento_id UUID,
  _comprovante_url TEXT DEFAULT NULL,
  _actor_id UUID DEFAULT NULL
)
RETURNS public.desligamentos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_row public.desligamentos%ROWTYPE;
  v_multa numeric;
  v_numero_trct text;
BEGIN
  IF _actor_id IS NULL THEN
    RAISE EXCEPTION 'Ator obrigatório (chamada só pela edge pagar-desligamento)' USING ERRCODE = '42501';
  END IF;
  -- Sessão de usuário (se houver) não pode agir em nome de outro.
  IF auth.uid() IS NOT NULL AND auth.uid() IS DISTINCT FROM _actor_id THEN
    RAISE EXCEPTION 'Ator divergente da sessão' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.desligamentos WHERE id = _desligamento_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Desligamento nao encontrado' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.pode_gerir_rh_para(_actor_id, v_row.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão para registrar pagamento de rescisão' USING ERRCODE = '42501';
  END IF;

  IF v_row.status IS DISTINCT FROM 'homologado' THEN
    RAISE EXCEPTION 'Rescisao so pode ser paga apos homologacao (status atual: %)', v_row.status
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT COALESCE(v_row.assinado_empresa, false) OR NOT COALESCE(v_row.assinado_colaborador, false) THEN
    RAISE EXCEPTION 'Rescisao precisa da assinatura da empresa e do colaborador antes do pagamento'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT COALESCE(v_row.checklist_homologacao, false) THEN
    RAISE EXCEPTION 'Rescisao precisa da homologacao concluida antes do pagamento'
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.desligamentos
  SET status = 'pago', etapa = 'concluido', checklist_pagamento = true,
      data_pagamento = now(), comprovante_pagamento_url = COALESCE(_comprovante_url, comprovante_pagamento_url)
  WHERE id = _desligamento_id
  RETURNING * INTO v_row;

  -- Desativa o colaborador na mesma transação: antes era um segundo UPDATE
  -- client-side cujo erro era apenas logado (desligamento 'pago' com
  -- colaborador 'ativo').
  UPDATE public.colaboradores
  SET status = 'desligado', data_desligamento = v_row.data_desligamento
  WHERE id = v_row.colaborador_id AND empresa_id = v_row.empresa_id;

  v_multa := COALESCE(v_row.multa_fgts, NULLIF(v_row.detalhes_calculo->>'multaFGTS', '')::numeric, 0);

  -- Etapa 316: TRCT e GRRF em tabela própria (antes só jsonb em audit_log).
  v_numero_trct := 'TRCT-' || left(v_row.id::text, 8);

  INSERT INTO public.trct (empresa_id, colaborador_id, desligamento_id, numero, valor, status)
  VALUES (v_row.empresa_id, v_row.colaborador_id, v_row.id, v_numero_trct, v_row.valor_liquido, 'emitido')
  ON CONFLICT (desligamento_id) DO NOTHING;

  IF v_multa > 0 THEN
    INSERT INTO public.grrf (empresa_id, colaborador_id, desligamento_id, valor, status)
    VALUES (v_row.empresa_id, v_row.colaborador_id, v_row.id, v_multa, 'pendente')
    ON CONFLICT (desligamento_id) DO NOTHING;
  END IF;

  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, dados_novos)
  VALUES ('desligamentos', _desligamento_id, 'UPDATE', _actor_id,
          jsonb_build_object(
            'action', 'pagar_desligamento',
            'comprovante_url', _comprovante_url,
            'empresa_id', v_row.empresa_id,
            'colaborador_id', v_row.colaborador_id,
            'colaborador_desativado', true,
            'trct_numero', v_numero_trct,
            'grrf_pendente', v_multa > 0,
            'grrf_valor', CASE WHEN v_multa > 0 THEN v_multa END
          ));

  RETURN v_row;
END;
$function$;

REVOKE ALL ON FUNCTION public.pagar_desligamento(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pagar_desligamento(UUID, TEXT, UUID) TO service_role;
