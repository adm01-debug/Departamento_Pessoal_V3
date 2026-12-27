SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'contrato_assinatura_tokens' AND column_name = 'erros_cpf')
    THEN 'FALHOU: falta a contagem de erros do link'
  WHEN (SELECT count(*) FROM pg_proc WHERE oid IN ('public.contrato_assinar_por_token(text,text,text,inet,text)'::regprocedure, 'public.contrato_preview_url_por_token(text,text)'::regprocedure)
          AND prosrc ~ 'contrato_conferir_cpf') <> 2
    THEN 'FALHOU: leitura e assinatura nao usam a mesma conferencia'
  WHEN has_function_privilege('anon', 'public.contrato_conferir_cpf(uuid,text,inet)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.contrato_conferir_cpf(uuid,text,inet)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.contrato_endereco_de_quem_chama(inet)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.contrato_endereco_de_quem_chama(inet)', 'EXECUTE')
    THEN 'FALHOU: funcao interna aberta'
  WHEN NOT has_function_privilege('anon', 'public.contrato_assinar_por_token(text,text,text,inet,text)', 'EXECUTE')
    OR NOT has_function_privilege('anon', 'public.contrato_preview_url_por_token(text,text)', 'EXECUTE')
    THEN 'FALHOU: quem recebe o link nao consegue ler ou assinar'
  ELSE 'ok' END;
