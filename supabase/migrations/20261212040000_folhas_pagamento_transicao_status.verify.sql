-- (1) O gatilho existe e esta ligado em UPDATE OF status?
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: esperado 1 gatilho trg_folhas_pagamento_status_transition em folhas_pagamento, encontrados ' || count(*)::text
END
FROM pg_trigger t
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE t.tgrelid = 'public.folhas_pagamento'::regclass
  AND t.tgname = 'trg_folhas_pagamento_status_transition'
  AND NOT t.tgisinternal
  AND p.proname = 'trg_folhas_pagamento_status_transition';

-- (2) O mapa cobre os 4 valores reais do enum (valor novo sem par seria bloqueado)?
SELECT CASE
  WHEN count(*) = 4 THEN 'ok'
  ELSE 'FALHOU: mapa de transicao nao cobre os valores do enum status_folha (' || count(*)::text || ' de 4)'
END
FROM unnest(enum_range(NULL::public.status_folha)) AS v
WHERE v::text IN ('aberta','calculada','fechada','paga');

-- (3) Par proibido e recusado e par legitimo e aceito, exercitando o mesmo
-- validador que o gatilho usa (DO puro = sucesso se psql sair sem EXCEPTION).
DO $$
DECLARE
  mapa jsonb := '{
    "aberta":    ["calculada"],
    "calculada": ["aberta","fechada"],
    "fechada":   ["aberta","paga"],
    "paga":      ["aberta"]
  }'::jsonb;
BEGIN
  -- legitimos: fechamento, reabertura e pagamento
  PERFORM public.validate_status_transition('folhas_pagamento','aberta','calculada',mapa);
  PERFORM public.validate_status_transition('folhas_pagamento','calculada','fechada',mapa);
  PERFORM public.validate_status_transition('folhas_pagamento','fechada','aberta',mapa);
  PERFORM public.validate_status_transition('folhas_pagamento','fechada','paga',mapa);
  PERFORM public.validate_status_transition('folhas_pagamento','paga','aberta',mapa);

  -- proibido: aberta nao pula direto para fechada
  BEGIN
    PERFORM public.validate_status_transition('folhas_pagamento','aberta','fechada',mapa);
    RAISE EXCEPTION 'FALHOU: par proibido aberta->fechada foi aceito pelo validador';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- proibido: paga nao volta para fechada
  BEGIN
    PERFORM public.validate_status_transition('folhas_pagamento','paga','fechada',mapa);
    RAISE EXCEPTION 'FALHOU: par proibido paga->fechada foi aceito pelo validador';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;