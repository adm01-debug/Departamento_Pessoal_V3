-- Sidecar de 20261206230000_banco_horas_config_empresa_unica.sql. SÓ LEITURA.
-- Verificacao: a UNIQUE por empresa existe e nao ha duplicados sobrando.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, "Verificar
-- sidecars das migrações"): a saída roda com `psql -At` e reprova se QUALQUER
-- linha não vazia for diferente de `ok` (`grep -vx ok`) E reprova se a saída for
-- VAZIA. O `SELECT 'ok';` final não bastava: o bloco `DO $$ ... $$` que havia
-- aqui imprimia o rótulo de comando `DO` no stdout, e essa linha — que não é
-- `ok` — reprovava o deploy com o sidecar correto no mérito. Reescrito em
-- SELECTs puros: cada asserção emite SEMPRE exatamente uma linha de uma coluna.
--
-- As 2 asserções do autor original estão preservadas, na mesma ordem e com o
-- mesmo texto de falha (prefixo `VALIDACAO FALHOU: ` mantido como estava),
-- inclusive a contagem interpolada na segunda. A variável `duplicadas` do
-- DECLARE virou subconsulta agregada. O `RAISE NOTICE 'OK: ...'` do fim do bloco
-- não era asserção (ia para o stderr, não para o stdout) e não tem equivalente:
-- o `SELECT 'ok'` final é que diz ao gate que tudo passou.
--
-- Como no original, a asserção 2 lê `public.banco_horas_config` diretamente: em
-- banco onde a tabela não existe o psql erra e o lote reprova (fail-closed), que
-- é o mesmo comportamento do bloco DO anterior.

-- 1. O índice UNIQUE que o `upsert(onConflict: 'empresa_id')` do app usa existe.
SELECT CASE
         WHEN EXISTS (
                SELECT 1 FROM pg_indexes
                 WHERE schemaname = 'public'
                   AND tablename = 'banco_horas_config'
                   AND indexname = 'uq_banco_horas_config_empresa'
              )
           THEN 'ok'
         ELSE 'VALIDACAO FALHOU: indice uq_banco_horas_config_empresa nao existe'
       END;

-- 2. Nenhuma empresa com mais de uma configuracao (empresa nula nao participa da
--    UNIQUE e nao e deduplicada, igual ao original).
SELECT CASE
         WHEN d.duplicadas = 0 THEN 'ok'
         ELSE 'VALIDACAO FALHOU: ' || d.duplicadas || ' empresa(s) com mais de uma configuracao'
       END
  FROM (
    SELECT count(*) AS duplicadas
      FROM (
        SELECT empresa_id
          FROM public.banco_horas_config
         WHERE empresa_id IS NOT NULL
         GROUP BY empresa_id
        HAVING count(*) > 1
      ) x
  ) d;

SELECT 'ok';
