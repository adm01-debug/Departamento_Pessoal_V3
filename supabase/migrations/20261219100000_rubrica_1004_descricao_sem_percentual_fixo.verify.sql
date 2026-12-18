-- Sidecar da 20261219100000. Contrato: toda linha nao-vazia e 'ok' ou
-- 'FALHOU: <motivo>'.
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM public.rubricas_folha WHERE codigo = '1004' AND empresa_id IS NULL)
           THEN 'FALHOU: rubrica 1004 global nao existe'
         WHEN EXISTS (
                SELECT 1 FROM public.rubricas_folha
                 WHERE codigo = '1004' AND empresa_id IS NULL AND descricao <> 'Adicional Noturno'
              )
           THEN 'FALHOU: descricao da rubrica 1004 ainda carrega percentual fixo'
         ELSE 'ok'
       END;

-- A 1004 continua sendo provento que integra INSS, IRRF e FGTS — o UPDATE
-- nao pode ter mexido nas flags de incidencia.
SELECT CASE
         WHEN EXISTS (
                SELECT 1 FROM public.rubricas_folha
                 WHERE codigo = '1004' AND empresa_id IS NULL
                   AND (tipo <> 'provento' OR incide_inss IS NOT TRUE OR incide_irrf IS NOT TRUE OR incide_fgts IS NOT TRUE)
              )
           THEN 'FALHOU: 1004 perdeu incidencia (INSS/IRRF/FGTS) ou virou desconto'
         ELSE 'ok'
       END;

-- Nenhuma rubrica personalizada de empresa pode ter sido renomeada pelo UPDATE.
SELECT CASE
         WHEN EXISTS (
                SELECT 1 FROM public.rubricas_folha
                 WHERE codigo = '1004' AND empresa_id IS NOT NULL AND descricao = 'Adicional Noturno'
              )
           THEN 'FALHOU: UPDATE alcancou rubrica personalizada de empresa'
         ELSE 'ok'
       END;
