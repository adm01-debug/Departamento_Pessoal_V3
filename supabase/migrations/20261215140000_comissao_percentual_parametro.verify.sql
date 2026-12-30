-- =============================================================================
-- Sidecar de verificacao da 20261215140000_comissao_percentual_parametro.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. Toda empresa tem o percentual padrao (DD-32 = 4%) e ele nao e vazio.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' empresa(s) sem comissao.percentual_padrao'
END
  FROM public.empresas e
 WHERE NOT EXISTS (
   SELECT 1 FROM public.parametros_sistema p
    WHERE p.empresa_id = e.id
      AND p.nome = 'comissao.percentual_padrao'
      AND nullif(btrim(p.valor), '') IS NOT NULL
 );

-- 2. Papeis da DD-32 (closer e sdr) existem por empresa.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' empresa(s) sem comissao.percentual.closer/sdr'
END
  FROM public.empresas e
 WHERE (SELECT count(*) FROM public.parametros_sistema p
         WHERE p.empresa_id = e.id
           AND p.nome IN ('comissao.percentual.closer', 'comissao.percentual.sdr')) <> 2;

-- 3. Leitura vigente cai em 4% quando a empresa nunca configurou nada.
SELECT CASE
  WHEN (SELECT percentual FROM public.comissao_percentual_vigente(gen_random_uuid(), 'padrao')) = 4
   AND (SELECT origem FROM public.comissao_percentual_vigente(gen_random_uuid(), 'inexistente')) = 'padrao_sistema'
  THEN 'ok'
  ELSE 'FALHOU: comissao_percentual_vigente nao cai no padrao de 4%'
END;

-- 4. Historico e append-only: trigger BEFORE UPDATE/DELETE presente.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: trigger append-only ausente/duplicado em comissao_percentual_historico'
END
  FROM pg_trigger tg
  JOIN pg_class c ON c.oid = tg.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname = 'comissao_percentual_historico'
   AND tg.tgname = 'tr_comissao_percentual_hist_append_only'
   AND NOT tg.tgisinternal;

-- 5. Nenhuma policy de UPDATE/DELETE/ALL no historico (so SELECT + escrita por funcao).
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policy(ies) de escrita direta em comissao_percentual_historico'
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename = 'comissao_percentual_historico'
   AND cmd <> 'SELECT';

-- 6. As duas tabelas novas estao com RLS ligada e FORCE (nem service_role escapa).
SELECT CASE
  WHEN count(*) = 2 THEN 'ok'
  ELSE 'FALHOU: RLS/FORCE ausente em ' || (2 - count(*)::int)::text || ' tabela(s) nova(s)'
END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN ('comissao_percentual_historico', 'comissao_percentual_autorizados')
   AND c.relrowsecurity AND c.relforcerowsecurity;

-- 7. As quatro funcoes sao SECURITY DEFINER com search_path fixo.
SELECT CASE
  WHEN count(*) = 4 THEN 'ok'
  ELSE 'FALHOU: ' || (4 - count(*)::int)::text || ' funcao(oes) sem SECURITY DEFINER + search_path fixo'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public'
   AND pr.proname IN (
     'comissao_pode_ajustar',
     'comissao_percentual_vigente',
     'salvar_comissao_percentual',
     'autorizar_comissao_percentual'
   )
   AND pr.prosecdef
   AND coalesce(array_to_string(pr.proconfig, ','), '') ILIKE '%search_path%';

-- 8. anon nao executa nenhuma delas.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' funcao(oes) de comissao executavel(is) por anon'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public'
   AND pr.proname IN (
     'comissao_pode_ajustar',
     'comissao_percentual_vigente',
     'salvar_comissao_percentual',
     'autorizar_comissao_percentual'
   )
   AND has_function_privilege('anon', pr.oid, 'EXECUTE');

-- 9. A gravacao realmente passa pela autorizacao (nao ha UPDATE direto liberado).
SELECT CASE
  WHEN bool_or(pr.prosrc ILIKE '%comissao_pode_ajustar%') THEN 'ok'
  ELSE 'FALHOU: salvar_comissao_percentual nao checa comissao_pode_ajustar'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public'
   AND pr.proname = 'salvar_comissao_percentual';