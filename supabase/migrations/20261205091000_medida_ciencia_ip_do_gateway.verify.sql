-- Sidecar de 20261205091000_medida_ciencia_ip_do_gateway.sql. SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, "Verificar
-- sidecars das migrações"): a saída roda com `psql -At` e reprova se QUALQUER
-- linha não vazia for diferente de `ok` (`grep -vx ok`) E reprova se a saída for
-- VAZIA. O bloco `DO $$ ... $$` que havia aqui imprimia o rótulo de comando
-- `DO` no stdout, então o sidecar — correto no mérito — reprovava o deploy.
-- Reescrito em SELECTs puros: cada asserção emite SEMPRE exatamente uma linha de
-- uma coluna (`ok` ou `FALHOU: …`), e o arquivo termina com `SELECT 'ok';`.
--
-- As 6 asserções do autor original estão preservadas uma a uma, na mesma ordem e
-- com o mesmo texto de falha (só o rótulo `verify: ` virou o prefixo `FALHOU: `).
-- Toda asserção é um agregado (`count(*)`), que devolve uma linha mesmo quando
-- não há função nenhuma: asserção com 0 linhas não imprimiria nada e, se todas
-- fossem assim, a saída vazia reprovaria por outro motivo.
--
-- Nota sobre a função ausente: igual ao original, as asserções 2–6 contam quantas
-- funções com esse nome VIOLAM a regra, logo passam vazias se a função não
-- existir. Quem acusa a ausência é a asserção 1 — no original o `RAISE EXCEPTION`
-- dela abortava o bloco antes das demais; aqui ela reprova o gate do mesmo jeito.
-- A definição é lida de pg_get_functiondef, como no original.

-- 1. A função existe (original: `IF v_def IS NULL`). Sem filtro de assinatura,
--    como no original: qualquer overload em public conta.
SELECT CASE
         WHEN (SELECT count(*)
                 FROM pg_proc p
                 JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public'
                  AND p.proname = 'medida_registrar_ciencia_publica') > 0
           THEN 'ok'
         ELSE 'FALHOU: funcao medida_registrar_ciencia_publica ausente'
       END;

-- 2. O IP vem do gateway: `x-forwarded-for` aparece no corpo.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: IP nao e derivado do gateway (x-forwarded-for ausente)'
       END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'medida_registrar_ciencia_publica'
   AND position('x-forwarded-for' in pg_get_functiondef(p.oid)) = 0;

-- 3. A regra de honrar p_ip só para service_role continua no corpo.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: regra de honrar p_ip apenas para service_role ausente'
       END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'medida_registrar_ciencia_publica'
   AND position('service_role' in pg_get_functiondef(p.oid)) = 0;

-- 4. Asserção NEGATIVA (a do original também era): `coalesce(p_ip` NÃO pode
--    aparecer, senão o IP escolhido pelo signatário volta ao hash da assinatura.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: p_ip do cliente ainda entra no hash da assinatura'
       END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'medida_registrar_ciencia_publica'
   AND position('coalesce(p_ip' in pg_get_functiondef(p.oid)) > 0;

-- 5. `ip_address` é gravado a partir do IP derivado (v_ip), não de p_ip.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: ip_address nao e gravado a partir do IP derivado'
       END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'medida_registrar_ciencia_publica'
   AND position('ip_address = v_ip' in pg_get_functiondef(p.oid)) = 0;

-- 6. anon mantém EXECUTE: o portal público /ciencia-medida/:token depende disso.
--    has_function_privilege recebe o oid, como no original (lá via v_oid).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: anon perdeu EXECUTE — o portal publico /ciencia-medida/:token quebraria'
       END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'medida_registrar_ciencia_publica'
   AND NOT has_function_privilege('anon', p.oid, 'EXECUTE');

SELECT 'ok';
