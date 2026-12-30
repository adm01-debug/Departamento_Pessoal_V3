-- =============================================================================
-- Sidecar de verificacao da 20261215150000_colaborador_cargo_e_ferias_eventos.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. O gatilho de colaboradores publica o evento proprio de mudanca de cargo.
SELECT CASE
  WHEN bool_or(pr.prosrc ILIKE '%colaborador.cargo.alterado%') THEN 'ok'
  ELSE 'FALHOU: colaboradores_publicar_evento nao publica colaborador.cargo.alterado'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public' AND pr.proname = 'colaboradores_publicar_evento';

-- 2. O gatilho em colaboradores existe e esta ligado (INSERT, UPDATE, DELETE).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: trigger trg_colaboradores_publicar_evento ausente/duplicado'
END
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relname = 'colaboradores'
   AND t.tgname = 'trg_colaboradores_publicar_evento' AND NOT t.tgisinternal;

-- 3. Ferias passa a publicar (gatilho ligado, sem duplicata).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: trigger trg_ferias_publicar_evento ausente/duplicado'
END
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relname = 'ferias'
   AND t.tgname = 'trg_ferias_publicar_evento' AND NOT t.tgisinternal;

-- 4. Os seis tipos de evento de ferias estao no codigo do gatilho.
SELECT CASE
  WHEN bool_and(pr.prosrc ILIKE '%' || e.tipo || '%') THEN 'ok'
  ELSE 'FALHOU: ferias_publicar_evento sem algum dos tipos esperados'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
  CROSS JOIN (VALUES ('ferias.solicitada'), ('ferias.aprovada'), ('ferias.iniciada'),
                     ('ferias.concluida'), ('ferias.cancelada'), ('ferias.alterada')) AS e(tipo)
 WHERE n.nspname = 'public' AND pr.proname = 'ferias_publicar_evento';

-- 5. Os dois gatilhos sao SECURITY DEFINER com search_path fixo.
SELECT CASE
  WHEN count(*) = 2 THEN 'ok'
  ELSE 'FALHOU: ' || (2 - count(*)::int)::text || ' gatilho(s) sem SECURITY DEFINER + search_path fixo'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public'
   AND pr.proname IN ('colaboradores_publicar_evento', 'ferias_publicar_evento')
   AND pr.prosecdef
   AND coalesce(array_to_string(pr.proconfig, ','), '') ILIKE '%search_path%';

-- 6. anon/authenticated nao executam os gatilhos direto (so o banco dispara).
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' gatilho(s) executavel(is) por anon/authenticated'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public'
   AND pr.proname IN ('colaboradores_publicar_evento', 'ferias_publicar_evento')
   AND (has_function_privilege('anon', pr.oid, 'EXECUTE')
        OR has_function_privilege('authenticated', pr.oid, 'EXECUTE'));

-- 7. Evento de ferias nao carrega dinheiro nem dado pessoal sensivel.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ferias_publicar_evento cita ' || count(*)::text || ' campo(s) monetario(s)'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
  CROSS JOIN (VALUES ('salario_base'), ('valor_ferias'), ('valor_terco'), ('valor_liquido'),
                     ('valor_total'), ('valor_abono')) AS f(campo)
 WHERE n.nspname = 'public' AND pr.proname = 'ferias_publicar_evento'
   AND pr.prosrc ILIKE '%' || f.campo || '%';

-- 8. Ferias publica pela MESMA fila do DP (eventos_publicar do kit), sem fila nova.
SELECT CASE
  WHEN bool_or(pr.prosrc ILIKE '%eventos_publicar%' AND pr.prosrc ILIKE '%dp:ferias:%') THEN 'ok'
  ELSE 'FALHOU: ferias_publicar_evento nao usa eventos_publicar com chave dp:ferias:'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public' AND pr.proname = 'ferias_publicar_evento';