-- Etapa 233 - sidecar da familia 'cadastro'.
-- Falha (RAISE EXCEPTION) se: (a) algum dos 9 indices que deveriam ter ficado nao existe ou ficou
-- INVALID; (b) existe indice INVALID em public deixado por um DROP/CREATE CONCURRENTLY interrompido; ou
-- (c) alguma tabela desta familia continua com dois indices sobre exatamente as mesmas colunas/predicado.
-- Sem BEGIN/COMMIT: roda como cada migration do lote.
DO $$
DECLARE
  v_faltando text;
  v_invalidos text;
  v_grupos text;
  v_mantidos text[] := ARRAY['idx_anotacoes_colaborador_colaborador_id'::text, 'idx_asos_colaborador_id'::text, 'idx_beneficios_colaborador_colaborador_id'::text, 'idx_contatos_emergencia_colaborador_id'::text, 'idx_despesas_colaborador_id'::text, 'idx_formacoes_academicas_colaborador_id'::text, 'idx_historico_salarial_colaborador_id'::text, 'idx_onboarding_colaborador_colaborador_id'::text, 'idx_periodos_experiencia_colaborador_id'::text];
  v_tabelas  text[] := ARRAY['anotacoes_colaborador'::text, 'asos'::text, 'beneficios_colaborador'::text, 'contatos_emergencia'::text, 'despesas'::text, 'formacoes_academicas'::text, 'historico_salarial'::text, 'onboarding_colaborador'::text, 'periodos_experiencia'::text];
BEGIN
  SELECT string_agg(n, ', ' ORDER BY n) INTO v_faltando
  FROM unnest(v_mantidos) AS n
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
    JOIN pg_namespace s ON s.oid = c.relnamespace
    WHERE s.nspname = 'public' AND c.relname = n AND i.indisvalid
  );
  IF v_faltando IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: indice mantido ausente ou INVALID: %', v_faltando;
  END IF;

  SELECT string_agg(c.relname, ', ' ORDER BY c.relname) INTO v_invalidos
  FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
  JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND NOT i.indisvalid;
  IF v_invalidos IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: indice INVALID em public: % - rode DROP INDEX CONCURRENTLY', v_invalidos;
  END IF;

  SELECT string_agg(g.tabela || '=' || g.qtd, ', ' ORDER BY g.tabela) INTO v_grupos
  FROM (
    SELECT relname AS tabela, count(*) AS qtd
    FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid
    JOIN pg_namespace s ON s.oid = c.relnamespace
    WHERE s.nspname = 'public' AND c.relname = ANY (v_tabelas)
    GROUP BY relname, i.indkey, i.indpred, i.indexprs, i.indisunique
    HAVING count(*) > 1
 ) g;
  IF v_grupos IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: ainda ha indices equivalentes nesta familia: %', v_grupos;
  END IF;

  RAISE NOTICE 'OK: familia cadastro sem indices equivalentes, 9 indices mantidos validos';
END
$$;