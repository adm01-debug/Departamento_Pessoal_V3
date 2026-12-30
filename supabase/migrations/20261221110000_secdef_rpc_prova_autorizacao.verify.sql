-- Sidecar da 20261221110000. Contrato: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
--
-- O gate audit-secdef-authz.mjs reprova toda funcao SECURITY DEFINER que anon
-- ou authenticated alcancam sem prova de autorizacao no corpo. Este sidecar
-- confere exatamente aquilo que o gate mede: privilegio EXECUTE por papel e
-- o auto-escopo do corpo (tem_permissao so responde pelo proprio auth.uid()).

SELECT CASE
  WHEN has_function_privilege('anon', 'public.tem_permissao(uuid, text, text)', 'EXECUTE')
    THEN 'FALHOU: anon ainda executa public.tem_permissao (oraculo de permissao por user_id qualquer)'
  WHEN NOT has_function_privilege('authenticated', 'public.tem_permissao(uuid, text, text)', 'EXECUTE')
    THEN 'FALHOU: authenticated perdeu EXECUTE em public.tem_permissao — as policies e o front chamam por esse papel'
  ELSE 'ok'
END;

SELECT CASE
  WHEN has_function_privilege('anon', 'public.provisionar_holerite(uuid)', 'EXECUTE')
    THEN 'FALHOU: anon ainda executa public.provisionar_holerite (rotina interna exposta como RPC)'
  WHEN has_function_privilege('authenticated', 'public.provisionar_holerite(uuid)', 'EXECUTE')
    THEN 'FALHOU: authenticated ainda executa public.provisionar_holerite (rotina interna exposta como RPC)'
  ELSE 'ok'
END;

-- Prova comportamental sem escrever em tabela de producao: usa uma linha real
-- da matriz (allowed=true) e troca so a claim sub da transacao (SET LOCAL).
DO $$
DECLARE
  v_user uuid;
  v_recurso text;
  v_acao text;
  v_como_outro boolean;
  v_como_proprio boolean;
BEGIN
  SELECT ur.user_id, p.resource, p.action
    INTO v_user, v_recurso, v_acao
    FROM public.user_roles ur
    JOIN public.permissions p
      ON p.role = ur.role
     AND p.allowed
   WHERE ur.role IN ('admin', 'gestor', 'rh')
   ORDER BY (p.resource = 'auditoria' AND p.action = 'read') DESC, ur.user_id
   LIMIT 1;

  IF v_user IS NULL THEN
    RETURN;  -- banco sem matriz semeada: os privilegios acima ja foram conferidos
  END IF;

  PERFORM set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  v_como_outro := public.tem_permissao(v_user, v_recurso, v_acao);
  IF v_como_outro THEN
    RAISE EXCEPTION 'FALHOU: tem_permissao responde sobre outro usuario (sem auto-escopo por auth.uid)';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
  v_como_proprio := public.tem_permissao(v_user, v_recurso, v_acao);
  IF NOT v_como_proprio THEN
    RAISE EXCEPTION 'FALHOU: tem_permissao nega a permissao ao proprio usuario (% / %)', v_recurso, v_acao;
  END IF;
END
$$;
