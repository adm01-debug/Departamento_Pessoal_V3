-- Sidecar de 20261207130000_promo_eventos_kit.sql (kit de eventos do
-- promo-tarefas, RB-004/RB-006). SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml:704): a saída
-- roda com `psql -At` (sem -q) e reprova se QUALQUER linha não vazia for
-- diferente de `ok`, E reprova se a saída for VAZIA. Um bloco DO imprime o
-- rótulo `DO` no stdout, que o gate lê como linha diferente de `ok` — por isso
-- aqui não há bloco DO: cada asserção é um SELECT de UMA coluna e UMA linha
-- (`count(*)`/`CASE`, nunca uma consulta que possa devolver 0 linhas) e o
-- arquivo termina com `SELECT 'ok';`.
--
-- As 8 asserções do bloco DO original (4 por tabela + 4 por função) estão
-- todas aqui, com o mesmo texto de falha. Cada laço FOREACH virou UMA asserção
-- agregada com unnest(ARRAY[...]): uma linha de saída cobre a lista inteira e a
-- mensagem diz QUAIS itens falharam — o original parava no primeiro.
-- Nenhuma asserção foi afrouxada nem removida.
--
-- Todo lookup usa to_regclass/to_regprocedure (que devolvem NULL) e as
-- asserções 2, 3, 4, 6, 7 e 8 só olham os objetos que existem: sem a guarda,
-- has_table_privilege/has_function_privilege levantariam erro de psql em
-- objeto ausente e esconderiam a asserção 1 (ou 5), que é quem reporta a
-- ausência de forma legível — igual ao original, em que o RAISE da ausência
-- cortava o laço antes dos demais IFs.

-- 1. As 4 tabelas do kit existem.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: tabela ausente: '
              || string_agg('public.' || t, ', ' ORDER BY t)
       END
  FROM unnest(ARRAY['evento_destinos', 'outbox', 'outbox_entregas', 'evento_inbox']) AS a(t)
 WHERE to_regclass('public.' || t) IS NULL;

-- 2. RLS ligada nas 4.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: RLS desligada em: '
              || string_agg('public.' || t, ', ' ORDER BY t)
       END
  FROM unnest(ARRAY['evento_destinos', 'outbox', 'outbox_entregas', 'evento_inbox']) AS a(t)
 WHERE to_regclass('public.' || t) IS NOT NULL
   AND NOT (SELECT c.relrowsecurity
              FROM pg_catalog.pg_class c
             WHERE c.oid = to_regclass('public.' || t));

-- 3. Nem anon nem authenticated têm acesso (a fila é só do service_role).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: anon/authenticated com acesso a: '
              || string_agg('public.' || t, ', ' ORDER BY t)
       END
  FROM unnest(ARRAY['evento_destinos', 'outbox', 'outbox_entregas', 'evento_inbox']) AS a(t)
 WHERE to_regclass('public.' || t) IS NOT NULL
   AND (has_table_privilege('anon', 'public.' || t, 'SELECT')
        OR has_table_privilege('authenticated', 'public.' || t, 'SELECT')
        OR has_table_privilege('authenticated', 'public.' || t, 'INSERT'));

-- 4. Nenhuma policy nas 4: sem policy = nenhuma linha para anon/authenticated
--    (deny por padrão); service_role ignora RLS.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: deveria ficar sem policy (só service_role): '
              || string_agg('public.' || t, ', ' ORDER BY t)
       END
  FROM unnest(ARRAY['evento_destinos', 'outbox', 'outbox_entregas', 'evento_inbox']) AS a(t)
 WHERE to_regclass('public.' || t) IS NOT NULL
   AND EXISTS (SELECT 1 FROM pg_catalog.pg_policies p
                WHERE p.schemaname = 'public' AND p.tablename = t);

-- 5. As 4 funções do kit existem com a assinatura esperada.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: função ausente: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.eventos_publicar(text, text, jsonb, jsonb, text)',
         'public.eventos_reservar_lote(integer)',
         'public.eventos_finalizar(uuid, text, boolean, text)',
         'public.eventos_receber(uuid, text, text, timestamp with time zone, jsonb, jsonb)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NULL;

-- 6. Nem anon nem authenticated executam as 4.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: anon/authenticated executam: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.eventos_publicar(text, text, jsonb, jsonb, text)',
         'public.eventos_reservar_lote(integer)',
         'public.eventos_finalizar(uuid, text, boolean, text)',
         'public.eventos_receber(uuid, text, text, timestamp with time zone, jsonb, jsonb)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NOT NULL
   AND (has_function_privilege('anon', f, 'EXECUTE')
        OR has_function_privilege('authenticated', f, 'EXECUTE'));

-- 7. service_role executa as 4 (é quem o despachante e os gatilhos usam).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: service_role sem EXECUTE em: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.eventos_publicar(text, text, jsonb, jsonb, text)',
         'public.eventos_reservar_lote(integer)',
         'public.eventos_finalizar(uuid, text, boolean, text)',
         'public.eventos_receber(uuid, text, text, timestamp with time zone, jsonb, jsonb)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NOT NULL
   AND NOT has_function_privilege('service_role', f, 'EXECUTE');

-- 8. As 4 são SECURITY DEFINER com search_path fixo.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: sem SECURITY DEFINER + search_path fixo: '
              || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.eventos_publicar(text, text, jsonb, jsonb, text)',
         'public.eventos_reservar_lote(integer)',
         'public.eventos_finalizar(uuid, text, boolean, text)',
         'public.eventos_receber(uuid, text, text, timestamp with time zone, jsonb, jsonb)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p
                    WHERE p.oid = to_regprocedure(f)
                      AND p.prosecdef
                      AND p.proconfig @> ARRAY['search_path=""']);

-- Kit de eventos ok: 4 tabelas fechadas (RLS, sem grant, sem policy) e 4
-- funções SECURITY DEFINER só para service_role.
SELECT 'ok';
