-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'. So leitura.
SELECT CASE WHEN count(*) = 4 THEN 'ok' ELSE 'FALHOU: gatilhos do percentual de comissao: ' || count(*) END
  FROM pg_trigger WHERE NOT tgisinternal AND tgdeferrable AND tginitdeferred AND tgenabled = 'O'
   AND tgname IN ('trg_comissao_regra_publicar', 'trg_comissao_padrao_publicar', 'trg_comissao_colaborador_publicar',
                  'trg_comissao_cargo_publicar');
SELECT CASE WHEN bool_or(has_function_privilege('authenticated', oid, 'EXECUTE')) THEN 'FALHOU: publicacao de comissao exposta' ELSE 'ok' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND proname IN ('comissao_publicar_percentual', 'comissao_publicar_todos', 'fn_comissao_regra_publicar',
                   'fn_comissao_padrao_publicar', 'fn_comissao_colaborador_publicar',
                   'fn_comissao_cargo_publicar');
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: padrao de comissao aberto a empresa' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'parametros_sistema' AND permissive = 'RESTRICTIVE'
   AND policyname = 'comissao_padrao_so_quem_ajusta' AND cmd = 'SELECT';
SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: leitura do padrao ou valor anterior a primeira mudanca' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND ((proname = 'comissao_percentual_vigente' AND prosrc LIKE '%comissao_pode_ajustar%')
     OR (proname = 'comissao_resolver' AND prosrc LIKE '%COALESCE(h.percentual_anterior, 4)%'));
