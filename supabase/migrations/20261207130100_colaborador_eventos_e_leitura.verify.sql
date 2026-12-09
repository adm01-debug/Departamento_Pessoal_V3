-- Sidecar de 20261207130100_colaborador_eventos_e_leitura.sql (RB-006). SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml:704): a saída
-- roda com `psql -At` (sem -q) e reprova se QUALQUER linha não vazia for
-- diferente de `ok`, E reprova se a saída for VAZIA. Um bloco DO imprime o
-- rótulo `DO` no stdout, que o gate lê como linha diferente de `ok` — por isso
-- aqui não há bloco DO: cada asserção é um SELECT de UMA coluna e UMA linha
-- (`count(*)`/`CASE`, nunca uma consulta que possa devolver 0 linhas) e o
-- arquivo termina com `SELECT 'ok';`.
--
-- As 5 asserções do bloco DO original (gatilho, 3 por função, cron) estão todas
-- aqui, com o mesmo texto de falha. O laço FOREACH das 5 funções virou UMA
-- asserção agregada por regra, com unnest(ARRAY[...]): a mensagem diz QUAIS
-- funções falharam — o original parava na primeira. Nenhuma asserção foi
-- afrouxada nem removida.
--
-- `search_path` é a única guarda de corpo verificada nas funções, como no
-- original: `colaborador_contrato` e as três `*_leitura` são SECURITY INVOKER
-- de propósito (só `colaboradores_publicar_evento` é DEFINER), então não cabe
-- exigir prosecdef aqui.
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
         ELSE 'verify: gatilho trg_colaboradores_publicar_evento ausente ou desligado'
       END
  FROM pg_catalog.pg_trigger tg
 WHERE tg.tgrelid = to_regclass('public.colaboradores')
   AND tg.tgname = 'trg_colaboradores_publicar_evento'
   AND tg.tgenabled = 'O'
   AND NOT tg.tgisinternal;

-- 2. As 5 funções existem com a assinatura esperada.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: função ausente: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.colaborador_contrato(public.colaboradores)',
         'public.colaboradores_publicar_evento()',
         'public.colaboradores_leitura(uuid, timestamp with time zone, uuid, integer, uuid[], boolean)',
         'public.departamentos_leitura(uuid)',
         'public.cargos_leitura(uuid)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NULL;

-- 3. Nem anon nem authenticated executam as 5 (só service_role: edges e gatilho).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: anon/authenticated executam: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.colaborador_contrato(public.colaboradores)',
         'public.colaboradores_publicar_evento()',
         'public.colaboradores_leitura(uuid, timestamp with time zone, uuid, integer, uuid[], boolean)',
         'public.departamentos_leitura(uuid)',
         'public.cargos_leitura(uuid)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NOT NULL
   AND (has_function_privilege('anon', f, 'EXECUTE')
        OR has_function_privilege('authenticated', f, 'EXECUTE'));

-- 4. As 5 têm search_path fixo.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'verify: sem search_path fixo: ' || string_agg(f, ', ' ORDER BY f)
       END
  FROM unnest(ARRAY[
         'public.colaborador_contrato(public.colaboradores)',
         'public.colaboradores_publicar_evento()',
         'public.colaboradores_leitura(uuid, timestamp with time zone, uuid, integer, uuid[], boolean)',
         'public.departamentos_leitura(uuid)',
         'public.cargos_leitura(uuid)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p
                    WHERE p.oid = to_regprocedure(f)
                      AND p.proconfig @> ARRAY['search_path=""']);

-- 5. Agendamento do despachante: exigido SÓ onde pg_cron e pg_net existem,
--    igual ao `IF EXISTS (… pg_extension …)` do original — a migration também
--    só cria o job nesse caso.
--    `cron.job` não pode ser citada direto aqui: sem pg_cron a relação não
--    existe e o psql abortaria com erro ANTES de rodar a asserção, trocando um
--    "não se aplica" por reprovação. O bloco original resolvia isso com
--    EXECUTE dinâmico; o equivalente em SELECT puro é query_to_xml, que é
--    VOLATILE (nunca pré-avaliada no plano) e, dentro do CASE, só é executada
--    quando as duas extensões existem — verificado: com extensão ausente a
--    consulta dinâmica não é avaliada nem quando aponta para tabela inexistente.
WITH ext AS (
  SELECT count(*) FILTER (WHERE e.extname = 'pg_cron') > 0
     AND count(*) FILTER (WHERE e.extname = 'pg_net')  > 0 AS tem_as_duas
    FROM pg_catalog.pg_extension e
)
SELECT CASE
         WHEN NOT x.tem_as_duas THEN 'ok'
         WHEN (xpath('/row/n/text()', query_to_xml(
                 'SELECT count(*) AS n FROM cron.job'
                 || ' WHERE jobname = ''eventos-despachante-1min'' AND active',
                 false, true, '')))[1]::text = '1' THEN 'ok'
         ELSE 'verify: cron eventos-despachante-1min ausente ou inativo'
       END
  FROM ext x;

-- Colaborador/eventos ok: gatilho ligado, 5 funções fechadas com search_path
-- fixo e despachante agendado onde pg_cron e pg_net existem.
SELECT 'ok';
