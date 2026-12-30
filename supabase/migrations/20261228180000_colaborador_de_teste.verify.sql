SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.colaboradores'::regclass AND tgname = 'trg_colaborador_teste_protege' AND tgenabled = 'O')
    THEN 'FALHOU: falta a trava do colaborador de teste'
  WHEN has_function_privilege('anon', 'public.colaborador_teste_criar(uuid,text,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.colaborador_teste_criar(uuid,text,text,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.colaborador_teste_situacao(uuid,boolean)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.colaborador_teste_situacao(uuid,boolean)', 'EXECUTE')
    THEN 'FALHOU: usuario do sistema cria colaborador de teste'
  ELSE 'ok' END;
