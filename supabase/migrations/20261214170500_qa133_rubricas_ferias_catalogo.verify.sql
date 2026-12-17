-- =============================================================================
-- Sidecar de verificacao da 20261214170000_qa133_rubricas_ferias_catalogo.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. Os sete codigos que `gerar_rubricas_ferias` resolve existem como rubrica
--    global (empresa_id IS NULL).
SELECT CASE
  WHEN count(*) = 7 THEN 'ok'
  ELSE 'FALHOU: catalogo global tem ' || count(*)::text || ' de 7 rubricas de ferias (1050..1056)'
END
  FROM public.rubricas_folha
 WHERE empresa_id IS NULL
   AND codigo IN ('1050','1051','1052','1053','1054','1055','1056');

-- 2. 1050 e 'Ferias', nao 'Adicionais Diversos'.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: rubrica global 1050 nao esta rotulada como Ferias'
END
  FROM public.rubricas_folha
 WHERE empresa_id IS NULL AND codigo = '1050' AND descricao = 'Férias';

-- 3. Verbas indenizatorias (abono e 1/3 do abono) nao incidem INSS/IRRF/FGTS.
SELECT CASE
  WHEN count(*) = 2 THEN 'ok'
  ELSE 'FALHOU: abono pecuniario ou 1/3 do abono com incidencia indevida'
END
  FROM public.rubricas_folha
 WHERE empresa_id IS NULL
   AND codigo IN ('1052','1053')
   AND incide_inss = false AND incide_irrf = false AND incide_fgts = false;

-- 4. As duas rubricas de desconto de ferias sao do tipo desconto.
SELECT CASE
  WHEN count(*) = 2 THEN 'ok'
  ELSE 'FALHOU: 1054/1055 nao estao como desconto'
END
  FROM public.rubricas_folha
 WHERE empresa_id IS NULL
   AND codigo IN ('1054','1055') AND tipo = 'desconto';

-- 5. Nenhuma duplicata global foi criada (o indice unico parcial tem de existir
--    e cobrir o catalogo).
SELECT CASE
  WHEN to_regclass('public.ux_rubricas_folha_codigo_global') IS NOT NULL THEN 'ok'
  ELSE 'FALHOU: indice unico ux_rubricas_folha_codigo_global ausente'
END;
