-- Sidecar da 20261221110000. Contrato: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
--
-- O gate audit-secdef-authz.mjs reprova toda funcao SECURITY DEFINER que anon
-- ou authenticated alcancam sem prova de autorizacao no corpo. Este sidecar
-- confere exatamente aquilo que o gate mede: o privilegio EXECUTE por papel.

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
