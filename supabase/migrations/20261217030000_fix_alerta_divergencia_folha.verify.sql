-- Contrato do gate de sidecars (canonical-migrations.yml, passo "Verificar
-- sidecars das migracoes"): a saida roda com `psql -At` e reprova qualquer
-- linha nao vazia diferente de `ok`. Cada SELECT devolve exatamente uma linha.
--
-- Estado esperado depois de 20261217030000: a funcao existe, nao cita mais a
-- coluna inexistente `colaborador_id`, filtra por empresa/tipo, limita a base a
-- 3 competencias, protege contra divisao por zero, e o gatilho esta LIGADO.

SELECT CASE
  WHEN to_regprocedure('public.verificar_divergencias_folha()') IS NULL
    THEN 'FALHOU: funcao verificar_divergencias_folha() ausente'
  ELSE 'ok' END;

SELECT CASE
  WHEN p.prosrc LIKE '%colaborador_id%'
    THEN 'FALHOU: funcao ainda referencia colaborador_id (coluna inexistente em folhas_pagamento)'
  ELSE 'ok' END
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.verificar_divergencias_folha()');

SELECT CASE
  WHEN p.prosrc NOT LIKE '%NEW.empresa_id%' OR p.prosrc NOT LIKE '%NEW.tipo%'
    THEN 'FALHOU: funcao nao compara por empresa_id e tipo'
  ELSE 'ok' END
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.verificar_divergencias_folha()');

SELECT CASE
  WHEN p.prosrc NOT LIKE '%media_anterior <= 0%'
    THEN 'FALHOU: funcao sem guarda de divisao por zero (media_anterior <= 0)'
  ELSE 'ok' END
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.verificar_divergencias_folha()');

SELECT CASE
  WHEN p.prosrc NOT LIKE '%EXCEPTION%'
    THEN 'FALHOU: funcao sem bloco EXCEPTION; falha do alerta derrubaria o calculo da folha'
  ELSE 'ok' END
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.verificar_divergencias_folha()');

SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.folhas_pagamento'::regclass
      AND tgname = 'trigger_alerta_divergencia'
      AND NOT tgisinternal
      AND tgfoid = to_regprocedure('public.verificar_divergencias_folha()')
      AND tgenabled = 'O'
  )
    THEN 'FALHOU: gatilho trigger_alerta_divergencia desligado ou apontando para outra funcao'
  ELSE 'ok' END;

-- A consulta de base precisa resolver contra o schema real: se alguma coluna
-- sumir, isto reprova antes de o gatilho quebrar o calculo em producao.
SELECT CASE
  WHEN (
    SELECT count(*) FROM (
      SELECT fp.total_proventos / fp.total_colaboradores AS por_colaborador
      FROM public.folhas_pagamento fp
      WHERE fp.empresa_id IS NOT NULL
        AND fp.tipo IS NOT NULL
        AND fp.status IN ('fechada'::status_folha, 'paga'::status_folha)
        AND fp.total_proventos IS NOT NULL
        AND COALESCE(fp.total_colaboradores, 0) > 0
      ORDER BY fp.competencia DESC
      LIMIT 3
    ) AS base
  ) IS NULL
    THEN 'FALHOU: consulta de base do alerta nao resolve'
  ELSE 'ok' END;
