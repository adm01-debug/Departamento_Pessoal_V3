-- Sidecar de verificação de 20261214210000_catalogo_faixas_inss_irrf.sql.
-- Contrato: cada linha devolve 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 8 THEN 'ok' ELSE 'FALHOU: faixas_inss deveria ter 8 linhas (4 x 2025, 4 x 2026)' END
  FROM public.faixas_inss WHERE ano IN (2025, 2026);

SELECT CASE WHEN count(*) = 10 THEN 'ok' ELSE 'FALHOU: faixas_irrf deveria ter 10 linhas (5 x 2025, 5 x 2026)' END
  FROM public.faixas_irrf WHERE ano IN (2025, 2026);

SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: cada exercicio precisa de exatamente uma faixa com teto de INSS' END
  FROM public.faixas_inss WHERE ano IN (2025, 2026) AND teto IS NOT NULL;

SELECT CASE
         WHEN bool_and(aliquota BETWEEN 0 AND 0.30) AND bool_and(deducao >= 0) THEN 'ok'
         ELSE 'FALHOU: aliquota/deducao do IRRF fora do intervalo esperado'
       END
  FROM public.faixas_irrf WHERE ano IN (2025, 2026);

SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: faixa de IRRF com limite nulo que nao e a ultima do exercicio' END
  FROM (
    SELECT ano FROM public.faixas_irrf
     WHERE ano IN (2025, 2026) AND limite IS NULL
     GROUP BY ano HAVING count(*) <> 1
  ) t;

SELECT CASE WHEN bool_and(ano IS NOT NULL) THEN 'ok' ELSE 'FALHOU: faixa de INSS sem ano' END
  FROM public.faixas_inss;