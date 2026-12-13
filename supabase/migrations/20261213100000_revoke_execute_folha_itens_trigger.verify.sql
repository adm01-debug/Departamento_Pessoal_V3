-- Contrato do gate de sidecars (canonical-migrations.yml, passo "Verificar
-- sidecars das migracoes"): a saida roda com `psql -At` e reprova qualquer
-- linha nao vazia diferente de `ok`. Cada SELECT devolve exatamente uma linha.
--
-- Estado esperado depois de 20261213100000: a funcao de trigger existe, nao e
-- SECURITY INVOKER, e nenhum dos tres papeis de API tem EXECUTE.

SELECT CASE
  WHEN to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()') IS NULL
    THEN 'FALHOU: funcao fn_folha_itens_bloquear_pos_pagamento() ausente'
  ELSE 'ok' END;

SELECT CASE
  WHEN p.prosecdef IS NOT TRUE
    THEN 'FALHOU: funcao deixou de ser SECURITY DEFINER'
  ELSE 'ok' END
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()');

SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['public', 'anon', 'authenticated']) AS papel(nome)
    WHERE has_function_privilege(papel.nome,
          to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()'), 'EXECUTE')
  )
    THEN 'FALHOU: fn_folha_itens_bloquear_pos_pagamento() ainda executavel por PUBLIC/anon/authenticated'
  ELSE 'ok' END
WHERE to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()') IS NOT NULL;

SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.folha_itens'::regclass
      AND tgname = 'trg_folha_itens_bloquear_pos_pagamento'
      AND tgfoid = to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()')
      AND tgenabled = 'O'
  )
    THEN 'FALHOU: gatilho trg_folha_itens_bloquear_pos_pagamento inativo ou apontando para outra funcao'
  ELSE 'ok' END;

SELECT CASE
  WHEN has_function_privilege('service_role',
        to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()'), 'EXECUTE') IS NOT TRUE
    THEN 'FALHOU: service_role perdeu EXECUTE (regressao de grant)'
  ELSE 'ok' END
WHERE to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()') IS NOT NULL;

-- Segunda rotina de gatilho coberta por esta migration (10 gatilhos de DELETE).
SELECT CASE
  WHEN to_regprocedure('public.audit_delete_operation()') IS NULL
    THEN 'FALHOU: funcao audit_delete_operation() ausente'
  ELSE 'ok' END;

SELECT CASE
  WHEN p.prosecdef IS NOT TRUE
    THEN 'FALHOU: audit_delete_operation() deixou de ser SECURITY DEFINER'
  ELSE 'ok' END
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.audit_delete_operation()');

SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['public', 'anon', 'authenticated']) AS papel(nome)
    WHERE has_function_privilege(papel.nome,
          to_regprocedure('public.audit_delete_operation()'), 'EXECUTE')
  )
    THEN 'FALHOU: audit_delete_operation() ainda executavel por PUBLIC/anon/authenticated'
  ELSE 'ok' END
WHERE to_regprocedure('public.audit_delete_operation()') IS NOT NULL;

SELECT CASE
  WHEN (SELECT count(*) FROM pg_trigger
         WHERE tgfoid = to_regprocedure('public.audit_delete_operation()')
           AND NOT tgisinternal
           AND tgenabled = 'O') <> 10
    THEN 'FALHOU: gatilhos de audit_delete_operation() nao sao 10 ativos'
  ELSE 'ok' END
WHERE to_regprocedure('public.audit_delete_operation()') IS NOT NULL;
