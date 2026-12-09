-- Etapa 233 - sidecar da familia 'ponto_folha'.
-- Falha (RAISE EXCEPTION) se: (a) algum dos 10 indices que deveriam ter ficado nao existe ou ficou
-- INVALID; (b) existe indice INVALID em public deixado por um DROP/CREATE CONCURRENTLY interrompido; ou
-- (c) alguma tabela desta familia continua com dois indices sobre exatamente as mesmas colunas/predicado.
-- Sem BEGIN/COMMIT: roda como cada migration do lote.
DO $$
DECLARE
  v_faltando text;
  v_invalidos text;
  v_grupos text;
  v_mantidos text[] := ARRAY['idx_batidas_ponto_colaborador_data'::text, 'idx_batidas_ponto_empresa_data'::text, 'idx_desligamentos_empresa_data'::text, 'idx_ferias_reconciliacao_logs_empresa_executado'::text, 'idx_folhas_pagamento_empresa_competencia'::text, 'idx_folhas_pagamento_empresa_status'::text, 'idx_holerites_folha_id'::text, 'idx_registros_ponto_colaborador_data'::text, 'idx_registros_ponto_empresa_data'::text, 'registros_ponto_colaborador_data_uq'::text];
  v_tabelas  text[] := ARRAY['batidas_ponto'::text, 'desligamentos'::text, 'ferias_reconciliacao_logs'::text, 'folhas_pagamento'::text, 'holerites'::text, 'registros_ponto'::text];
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

  RAISE NOTICE 'OK: familia ponto_folha sem indices equivalentes, 10 indices mantidos validos';
END
$$;