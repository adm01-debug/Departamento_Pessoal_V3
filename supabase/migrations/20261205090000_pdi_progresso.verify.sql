-- Sidecar da 20261205090000_pdi_progresso.sql: reprova se a coluna nao existir,
-- nao for inteira ou se o CHECK de faixa 0-100 estiver ausente.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml): o sidecar roda
-- com `psql -At`, SEM -q, e o gate reprova se QUALQUER linha nao vazia for
-- diferente de `ok` E tambem se a saida for VAZIA. Um bloco DO/PL-pgSQL imprime
-- o rotulo de comando `DO` no stdout, o que por si so reprova o deploy; por isso
-- este arquivo e so SELECT e comentario, sem bloco DO e sem meta-comando de psql.
--
-- Cada asercao do bloco original virou UM SELECT que devolve SEMPRE exatamente
-- uma linha e uma coluna: `ok` quando passa, a mensagem do autor original quando
-- falha. As 3 asercoes do bloco DO original estao as tres aqui, com o mesmo
-- texto de falha; nenhuma foi afrouxada nem removida.

-- 1. A coluna existe. O subselect pode nao devolver linha nenhuma, por isso a
--    asercao e um CASE sobre EXISTS (nunca zero linhas na saida).
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'pdi_plano_desenvolvimento'
              AND column_name = 'progresso'
         ) THEN 'ok'
         ELSE 'verify: coluna progresso ausente em pdi_plano_desenvolvimento'
       END;

-- 2. ... e o tipo e smallint. `(ausente)` cobre o caso de a coluna nao existir,
--    em que o subselect e NULL: sem o coalesce a linha sairia vazia e o gate a
--    descartaria, deixando a falha passar calada.
SELECT CASE
         WHEN (SELECT data_type FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'pdi_plano_desenvolvimento'
                  AND column_name = 'progresso') = 'smallint' THEN 'ok'
         ELSE 'verify: progresso deveria ser smallint, encontrado '
              || coalesce((SELECT data_type FROM information_schema.columns
                            WHERE table_schema = 'public'
                              AND table_name = 'pdi_plano_desenvolvimento'
                              AND column_name = 'progresso'), '(ausente)')
       END;

-- 3. O CHECK de faixa 0-100 existe. `to_regclass` em vez do cast direto
--    `::regclass`: tabela ausente tem de virar linha de falha legivel, nao erro
--    de psql (no original o cast abortaria o lote).
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = to_regclass('public.pdi_plano_desenvolvimento')
              AND conname = 'pdi_plano_desenvolvimento_progresso_check'
         ) THEN 'ok'
         ELSE 'verify: CHECK de faixa 0-100 ausente'
       END;

SELECT 'ok';
