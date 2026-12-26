-- Verifica 20261225120000_folha_ponto_restritos_rh.sql
DO $$
DECLARE faltando text;
BEGIN
  SELECT string_agg(e.p, ', ') INTO faltando
  FROM (VALUES
    ('folhas_pagamento','folhas_pagamento_restrito_select'),
    ('itens_folha','itens_folha_restrito_select'),
    ('itens_folha','itens_folha_restrito_insert'),
    ('itens_folha','itens_folha_restrito_update'),
    ('itens_folha','itens_folha_restrito_delete'),
    ('holerite_distribuicoes','holerite_distribuicoes_restrito_select'),
    ('historico_calculos_folha','historico_calculos_folha_restrito_select'),
    ('historico_calculos_folha','historico_calculos_folha_restrito_insert'),
    ('provisoes_mensais','provisoes_mensais_restrito_select'),
    ('provisoes_mensais','provisoes_mensais_restrito_insert'),
    ('provisoes_mensais','provisoes_mensais_restrito_update'),
    ('provisoes_mensais','provisoes_mensais_restrito_delete'),
    ('registros_ponto','registros_ponto_restrito_select'),
    ('batidas_ponto','batidas_ponto_restrito_select'),
    ('ajustes_ponto','ajustes_ponto_restrito_select'),
    ('ajustes_ponto','ajustes_ponto_restrito_insert'),
    ('ajustes_ponto','ajustes_ponto_restrito_update'),
    ('ajustes_ponto','ajustes_ponto_restrito_delete'),
    ('banco_horas','banco_horas_restrito_select'),
    ('banco_horas','banco_horas_restrito_insert'),
    ('banco_horas','banco_horas_restrito_update'),
    ('banco_horas','banco_horas_restrito_delete')
  ) AS e(t, p)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies x
    WHERE x.schemaname = 'public' AND x.tablename = e.t AND x.policyname = e.p AND x.permissive = 'RESTRICTIVE'
  );
  IF faltando IS NOT NULL THEN
    RAISE EXCEPTION 'policies restritivas ausentes: %', faltando;
  END IF;
  RAISE NOTICE 'ok: folha e ponto restritos';
END
$$;
