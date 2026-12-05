-- ok so se esocial_eventos.tipo_evento tiver o CHECK de formato (S-NNNN) e
-- nenhuma linha de dado real violar o formato. Linhas fora do padrao saem
-- listadas para limpeza — nao bloqueiam, mas precisam de decisao. QA-036.
-- Linhas fora do formato (nao bloqueiam, mas precisam de limpeza com o dono).
SELECT 'tipo_evento_fora_do_formato' AS checagem, tipo_evento, count(*) AS linhas
  FROM public.esocial_eventos
 WHERE tipo_evento !~ '^S-[0-9]{4}$'
 GROUP BY tipo_evento
 ORDER BY linhas DESC
 LIMIT 20;

SELECT 'esocial_eventos_check_tipo' AS checagem,
       CASE
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.esocial_eventos'::regclass
              AND conname = 'esocial_eventos_tipo_evento_formato'
         ) THEN 'FALHOU: constraint ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.esocial_eventos'::regclass
              AND conname = 'esocial_eventos_tipo_evento_formato'
              AND pg_get_constraintdef(oid) LIKE '%S-[0-9]{4}%'
         ) THEN 'FALHOU: constraint sem a regra de formato'
         ELSE 'ok'
       END;