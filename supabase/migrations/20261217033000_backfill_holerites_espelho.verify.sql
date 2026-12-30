-- Contrato do gate de sidecars (canonical-migrations.yml, passo "Verificar
-- sidecars das migracoes"): a saida roda com `psql -At` e reprova qualquer
-- linha nao vazia diferente de `ok`. Cada SELECT devolve exatamente uma linha.
--
-- Estado esperado depois de 20261217033000: todo item de folha ainda mutavel
-- tem holerite espelho, com os mesmos valores do item, e nenhuma folha
-- fechada/paga ganhou holerite novo por conta deste backfill.

SELECT CASE
  WHEN EXISTS (
    SELECT 1
      FROM public.folha_itens fi
      JOIN public.folhas_pagamento f ON f.id = fi.folha_id
      JOIN public.colaboradores c ON c.id = fi.colaborador_id
     WHERE f.status::text NOT IN ('fechada', 'paga')
       AND NOT EXISTS (
         SELECT 1 FROM public.holerites h
          WHERE h.folha_id = fi.folha_id AND h.colaborador_id = fi.colaborador_id
       )
  )
    THEN 'FALHOU: ainda ha item de folha mutavel sem holerite espelho'
  ELSE 'ok' END;

-- Valores do espelho batem com o item (so para holerite nao assinado, que e o
-- que o gatilho mantem).
SELECT CASE
  WHEN EXISTS (
    SELECT 1
      FROM public.holerites h
      JOIN public.folha_itens fi
        ON fi.folha_id = h.folha_id AND fi.colaborador_id = h.colaborador_id
     WHERE h.assinado IS NOT TRUE
       AND (
         h.total_proventos IS DISTINCT FROM COALESCE(fi.total_proventos, 0)
         OR h.total_descontos IS DISTINCT FROM COALESCE(fi.total_descontos, 0)
         OR h.liquido IS DISTINCT FROM COALESCE(fi.total_liquido, 0)
       )
  )
    THEN 'FALHOU: holerite espelho com valores diferentes do folha_itens'
  ELSE 'ok' END;

-- O gatilho que mantem o espelho continua ativo: sem ele o backfill vira
-- correcao de uma vez so e o buraco volta no proximo calculo.
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.folha_itens'::regclass
       AND tgname = 'trg_sync_holerite_folha_item'
       AND NOT tgisinternal
       AND tgenabled = 'O'
  )
    THEN 'FALHOU: gatilho trg_sync_holerite_folha_item inativo'
  ELSE 'ok' END;

-- Nenhum holerite orfao: todo holerite tem item de folha correspondente.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM public.holerites h
     WHERE NOT EXISTS (
       SELECT 1 FROM public.folha_itens fi
        WHERE fi.folha_id = h.folha_id AND fi.colaborador_id = h.colaborador_id
     )
  )
    THEN 'FALHOU: holerite sem item de folha correspondente'
  ELSE 'ok' END;
