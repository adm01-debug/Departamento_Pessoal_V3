-- Sidecar de 20261207130200_calendario_feriado_eventos.sql (RB-006 + RB-005).
-- SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml:704): a saída
-- roda com `psql -At` (sem -q) e reprova se QUALQUER linha não vazia for
-- diferente de `ok`, E reprova se a saída for VAZIA. Um bloco DO imprime o
-- rótulo `DO` no stdout, que o gate lê como linha diferente de `ok` — por isso
-- aqui não há bloco DO: cada asserção é um SELECT de UMA coluna e UMA linha
-- (`count(*)`/`CASE`, nunca uma consulta que possa devolver 0 linhas) e o
-- arquivo termina com `SELECT 'ok';`.
--
-- As 4 asserções do bloco DO original (gatilho + 3 por função) estão todas
-- aqui, com o mesmo texto de falha. O laço FOREACH das 2 funções virou UMA
-- asserção agregada por regra, com unnest(ARRAY[...]): a mensagem diz QUAIS
-- funções falharam — o original parava na primeira. Nenhuma asserção foi
-- afrouxada nem removida.
--
-- `search_path` é a única guarda de corpo verificada, como no original:
-- `calendario_versao_lista` é SECURITY INVOKER de propósito (só
-- `feriados_publicar_evento` é DEFINER), então não cabe exigir prosecdef aqui.
--
-- Todo lookup usa to_regclass/to_regprocedure (que devolvem NULL) e não o cast
-- `::regclass` do bloco original: objeto ausente tem de virar linha de falha
-- legível, não erro de psql. As asserções 3 e 4 só olham as funções que
-- existem, porque has_function_privilege levanta erro em função ausente e
-- esconderia a asserção 2, que é quem reporta a ausência.

-- 1. O gatilho de publicação existe NA TABELA CERTA, ligado (tgenabled = 'O')
--    e não é interno. (tgrelid, tgname) é único: count(*) = 1 é o EXISTS do
--    original.
SELECT CASE
         WHEN count(*) = 1 THEN 'ok'
         ELSE 'verify: gatilho trg_feriados_publicar_evento ausente ou desligado'
       END
  FROM pg_catalog.pg_trigger tg
 WHERE tg.tgrelid = to_regclass('public.feriados')
   AND tg.tgname = 'trg_feriados_publicar_evento'
   AND tg.tgenabled = 'O'
   AND NOT tg.tgisinternal;

-- 2. As 2 funções existem com a assinatura esperada.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: função ausente: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.calendario_versao_lista(uuid)',
         'public.feriados_publicar_evento()'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NULL;

-- 3. Nem anon nem authenticated executam as 2 (só service_role e o gatilho).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: anon/authenticated executam: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.calendario_versao_lista(uuid)',
         'public.feriados_publicar_evento()'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NOT NULL
   AND (has_function_privilege('anon', f, 'EXECUTE')
        OR has_function_privilege('authenticated', f, 'EXECUTE'));

-- 4. As 2 têm search_path fixo.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: sem search_path fixo: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.calendario_versao_lista(uuid)',
         'public.feriados_publicar_evento()'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p
                    WHERE p.oid = to_regprocedure(f)
                      AND p.proconfig @> ARRAY['search_path=""']);

-- Calendário/feriados ok: gatilho ligado em public.feriados e as 2 funções
-- fechadas, com search_path fixo.
SELECT 'ok';
