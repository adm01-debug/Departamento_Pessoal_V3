-- Sidecar da 20261209140000_rubricas_catalogo_canonico.sql (RB-133). SO LEITURA.
--
-- CONTRATO DO GATE: a saida roda com `psql -At` e reprova se qualquer linha nao
-- vazia for diferente de `ok` ou se a saida for vazia. Bloco DO imprime "DO" no
-- stdout e reprova o deploy; por isso um unico SELECT que emite SEMPRE uma linha.
--
-- Reprova se sobrar rubrica global duplicada, se o indice unico parcial nao
-- existir, se alguma rubrica que os motores emitem continuar fora do catalogo,
-- ou se o salario-familia (1010) voltar a incidir em INSS, IRRF ou FGTS.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM public.rubricas_folha
     WHERE empresa_id IS NULL
     GROUP BY codigo HAVING count(*) > 1)
    THEN 'FALHOU: codigo de rubrica global duplicado'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public'
       AND tablename  = 'rubricas_folha'
       AND indexname  = 'ux_rubricas_folha_codigo_global')
    THEN 'FALHOU: indice unico parcial ux_rubricas_folha_codigo_global ausente'
  WHEN EXISTS (
    SELECT 1
      FROM unnest(ARRAY['1004','1010','1050','5010','5015','5016','5017','5020','5099']) AS c
     WHERE NOT EXISTS (
       SELECT 1 FROM public.rubricas_folha r
        WHERE r.codigo = c AND r.empresa_id IS NULL))
    THEN 'FALHOU: rubrica emitida pelos motores fora do catalogo (1004, 1010, 1050, 5010, 5015, 5016, 5017, 5020 ou 5099)'
  WHEN NOT EXISTS (
    SELECT 1 FROM public.rubricas_folha
     WHERE codigo = '1010' AND empresa_id IS NULL)
    THEN 'FALHOU: salario-familia (1010) ausente'
  WHEN EXISTS (
    SELECT 1 FROM public.rubricas_folha
     WHERE codigo = '1010' AND empresa_id IS NULL
       AND (incide_inss OR incide_irrf OR incide_fgts))
    THEN 'FALHOU: salario-familia (1010) incidindo em INSS, IRRF ou FGTS'
  ELSE 'ok'
END;
