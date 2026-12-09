-- Sidecar da 20261207120000_calendario_dias_e_horas_uteis.sql (RB-005):
-- reprova se alguma das 4 funções faltar, não tiver search_path fixado, for
-- SECURITY DEFINER, estiver executável por anon, ou se o prazo de referência
-- do cartão (sexta 17h + 8 h úteis, sem feriado no meio) não bater. SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, "Verificar
-- sidecars das migrações"): a saída roda com `psql -At` e reprova se QUALQUER
-- linha não vazia for diferente de `ok` (`grep -vx ok`) E reprova se a saída for
-- VAZIA. O `SELECT 'ok';` final não bastava: o bloco `DO $$ ... $$` que havia
-- aqui imprimia o rótulo de comando `DO` no stdout, e essa linha — que não é
-- `ok` — reprovava o deploy com o sidecar correto no mérito. Reescrito em
-- SELECTs puros: cada asserção emite SEMPRE exatamente uma linha de uma coluna.
--
-- As 5 asserções do autor original estão preservadas, na mesma ordem e com o
-- mesmo texto de falha (só o rótulo `verify: ` virou o prefixo `FALHOU: `). As 4
-- que no original estavam dentro do `FOREACH ... IN ARRAY ARRAY[...]` viraram
-- asserções AGREGADAS sobre `unnest(ARRAY[...])` das mesmas 4 assinaturas: cada
-- uma continua sendo UMA linha de saída, mas agora cobre as quatro funções de
-- uma vez e a mensagem nomeia TODAS as que falharam, em vez de parar na
-- primeira. A variável `v_oid` do DECLARE virou `to_regprocedure(assinatura)`
-- chamado onde era usado.

-- 1. As 4 funções existem, com a assinatura exata que a edge calendario-api usa.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: função ausente: ' || string_agg(assinatura, ', ' ORDER BY assinatura)
       END
  FROM unnest(ARRAY[
         'public.calendario_feriados(uuid, date, date)',
         'public.calendario_eh_dia_util(uuid, date)',
         'public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text)',
         'public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text)'
       ]) AS v(assinatura)
 WHERE to_regprocedure(v.assinatura) IS NULL;

-- 2. search_path fixado E SECURITY INVOKER (não DEFINER) nas 4. A função ausente
--    é acusada só pela asserção 1 — no original o RAISE EXCEPTION dela abortava
--    o laço antes de chegar aqui.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: sem search_path fixado ou SECURITY DEFINER: '
              || string_agg(assinatura, ', ' ORDER BY assinatura)
       END
  FROM unnest(ARRAY[
         'public.calendario_feriados(uuid, date, date)',
         'public.calendario_eh_dia_util(uuid, date)',
         'public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text)',
         'public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text)'
       ]) AS v(assinatura)
 WHERE to_regprocedure(v.assinatura) IS NOT NULL
   AND NOT EXISTS (
         SELECT 1 FROM pg_catalog.pg_proc
          WHERE oid = to_regprocedure(v.assinatura)
            AND NOT prosecdef
            AND proconfig IS NOT NULL
            AND EXISTS (SELECT 1 FROM unnest(proconfig) AS c WHERE c LIKE 'search_path=%')
       );

-- 3. anon NÃO pode executar nenhuma das 4 (REVOKE da migration).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: anon pode executar ' || string_agg(assinatura, ', ' ORDER BY assinatura)
       END
  FROM unnest(ARRAY[
         'public.calendario_feriados(uuid, date, date)',
         'public.calendario_eh_dia_util(uuid, date)',
         'public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text)',
         'public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text)'
       ]) AS v(assinatura)
 WHERE to_regprocedure(v.assinatura) IS NOT NULL
   AND has_function_privilege('anon', to_regprocedure(v.assinatura), 'EXECUTE');

-- 4. authenticated E service_role mantêm EXECUTE nas 4 (GRANT da migration).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: authenticated/service_role sem EXECUTE em '
              || string_agg(assinatura, ', ' ORDER BY assinatura)
       END
  FROM unnest(ARRAY[
         'public.calendario_feriados(uuid, date, date)',
         'public.calendario_eh_dia_util(uuid, date)',
         'public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text)',
         'public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text)'
       ]) AS v(assinatura)
 WHERE to_regprocedure(v.assinatura) IS NOT NULL
   AND (NOT has_function_privilege('authenticated', to_regprocedure(v.assinatura), 'EXECUTE')
        OR NOT has_function_privilege('service_role', to_regprocedure(v.assinatura), 'EXECUTE'));

-- 5. Sexta 11/09/2026 17h + 8 h úteis = segunda 14/09 15h (08–18h, sem feriado
--    de data fixa no meio; empresa nula = só feriados globais e de data fixa).
--    Chamada direta, como no original: em banco sem a função o psql erra e o
--    lote reprova (fail-closed). O original usava `<>`, que com resultado NULL
--    daria NULL e NÃO levantaria a excecao; aqui NULL cai no ELSE e reprova —
--    mais estrito, nunca mais frouxo.
SELECT CASE
         WHEN public.calendario_somar_horas_uteis(NULL, '2026-09-11 17:00-03', 8)
              = '2026-09-14 15:00-03'::timestamptz
           THEN 'ok'
         ELSE 'FALHOU: prazo de referência (sexta 17h + 8 h úteis) não bateu'
       END;

SELECT 'ok';
