-- Sidecar de 20261205092000_audit_log_acao_envio_ia.sql. SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, "Verificar
-- sidecars das migrações"): a saída roda com `psql -At` e reprova se QUALQUER
-- linha não vazia for diferente de `ok` (`grep -vx ok`) E reprova se a saída for
-- VAZIA. O `SELECT 'ok';` final não bastava: o bloco `DO $$ ... $$` que havia
-- aqui imprimia o rótulo de comando `DO` no stdout, e essa linha — que não é
-- `ok` — reprovava o deploy com o sidecar correto no mérito. Reescrito em
-- SELECTs puros: cada asserção emite SEMPRE exatamente uma linha de uma coluna.
--
-- As 5 asserções do autor original estão preservadas uma a uma, na mesma ordem e
-- com o mesmo texto de falha (só o rótulo `verify: ` virou o prefixo `FALHOU: `).
-- A 4ª, que no original era um único `IF` com seis `position(...) = 0` ligados
-- por OR, virou uma asserção agregada sobre `unnest(ARRAY[...])`: continua sendo
-- UMA linha de saída, mas agora a mensagem diz QUAIS ações sumiram, em vez de só
-- repetir a lista inteira.
--
-- Toda asserção é um agregado (`count(*)`), que devolve uma linha mesmo quando a
-- constraint não existe. Igual ao original, as asserções 2–5 contam quantas
-- definições VIOLAM a regra, logo passam vazias se a constraint faltar: quem
-- acusa a ausência é a asserção 1 (no original o `RAISE EXCEPTION` dela abortava
-- o bloco antes das demais; aqui ela reprova o gate do mesmo jeito).

-- 1. A constraint existe (original: `IF v_def IS NULL`).
SELECT CASE
         WHEN (SELECT count(*)
                 FROM pg_constraint c
                 JOIN pg_class t ON t.oid = c.conrelid
                 JOIN pg_namespace n ON n.oid = t.relnamespace
                WHERE n.nspname = 'public'
                  AND t.relname = 'audit_log'
                  AND c.conname = 'audit_log_acao_check') > 0
           THEN 'ok'
         ELSE 'FALHOU: constraint audit_log_acao_check ausente'
       END;

-- 2. ENVIO_IA (a ação que esta migration acrescenta) está no CHECK.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: ENVIO_IA ausente do CHECK de audit_log.acao'
       END
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
 WHERE n.nspname = 'public'
   AND t.relname = 'audit_log'
   AND c.conname = 'audit_log_acao_check'
   AND position($q$'ENVIO_IA'$q$ in pg_get_constraintdef(c.oid)) = 0;

-- 3. AUTO_PURGE não regrediu (veio da 20261014120000).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: AUTO_PURGE sumiu do CHECK — regressao da 20261014120000'
       END
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
 WHERE n.nspname = 'public'
   AND t.relname = 'audit_log'
   AND c.conname = 'audit_log_acao_check'
   AND position($q$'AUTO_PURGE'$q$ in pg_get_constraintdef(c.oid)) = 0;

-- 4. Acoes que existiam no CHECK vivo de producao em 05/12/2026 e que a lista
--    original desta migration esquecia: o DROP+ADD as teria apagado.
--    Uma asserção agregada cobre as seis: a mensagem nomeia as que faltarem.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: acao viva do CHECK de producao sumiu (CALCULATE/TERMINATION_CALC/FOLHA_*): '
              || string_agg(acao, ', ' ORDER BY acao)
       END
  FROM unnest(ARRAY[
         'CALCULATE', 'TERMINATION_CALC',
         'FOLHA_PROCESS', 'FOLHA_CLOSE', 'FOLHA_REOPEN', 'FOLHA_REPROCESS'
       ]) AS v(acao)
 WHERE EXISTS (
         SELECT 1
           FROM pg_constraint c
           JOIN pg_class t ON t.oid = c.conrelid
           JOIN pg_namespace n ON n.oid = t.relnamespace
          WHERE n.nspname = 'public'
            AND t.relname = 'audit_log'
            AND c.conname = 'audit_log_acao_check'
            AND position(quote_literal(v.acao) in pg_get_constraintdef(c.oid)) = 0
       );

-- 5. A lista canonica continua lá (ESOCIAL_SEND é a sentinela do autor).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: lista canonica perdida'
       END
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
 WHERE n.nspname = 'public'
   AND t.relname = 'audit_log'
   AND c.conname = 'audit_log_acao_check'
   AND position($q$'ESOCIAL_SEND'$q$ in pg_get_constraintdef(c.oid)) = 0;

SELECT 'ok';
