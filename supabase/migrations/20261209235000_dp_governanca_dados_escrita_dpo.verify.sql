-- Sidecar de 20261209235000_dp_governanca_dados_escrita_dpo.sql
--
-- Contrato medido do canonical-migrations.yml: o job roda este arquivo com
-- `psql -At` e REPROVA se qualquer linha não vazia da saída for diferente de
-- 'ok', e REPROVA também se a saída for vazia. Logo cada asserção devolve UMA
-- coluna e UMA linha, sem bloco DO (que imprimiria rótulo e reprovaria).

-- 1. As 4 policies de governança de dp_data_catalog existem e decidem por
--    dp_has_role (nenhuma por claim de JWT, que não é populado neste projeto).
SELECT CASE WHEN count(*) = 4 THEN 'ok'
            ELSE 'FALHOU: esperava 4 policies de governanca em dp_data_catalog, encontrei ' || count(*)
       END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename = 'dp_data_catalog'
   AND policyname IN ('dpo_readonly', 'dpo_admin_insert', 'dpo_admin_update', 'dpo_admin_delete')
   AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%dp_has_role%'
   AND (coalesce(qual, '') || coalesce(with_check, '')) NOT LIKE '%auth.jwt%';

-- 2. A policy 'rh_readonly' do canônico continua lá: esta migration é aditiva.
SELECT CASE WHEN count(*) = 1 THEN 'ok'
            ELSE 'FALHOU: policy rh_readonly de dp_data_catalog desapareceu (esperava 1, achei ' || count(*) || ')'
       END
  FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'dp_data_catalog' AND policyname = 'rh_readonly';

-- 3. As 3 policies de governança de dp_audit_config existem — sem elas a aba
--    "Política de auditoria" não lê nem grava nada.
SELECT CASE WHEN count(*) = 3 THEN 'ok'
            ELSE 'FALHOU: esperava 3 policies de governanca em dp_audit_config, encontrei ' || count(*)
       END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename = 'dp_audit_config'
   AND policyname IN ('governanca_readonly', 'dpo_admin_insert_audit_config', 'dpo_admin_update_audit_config')
   AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%dp_has_role%'
   AND (coalesce(qual, '') || coalesce(with_check, '')) NOT LIKE '%auth.jwt%';

-- 4. DELETE de authenticated em dp_audit_config continua fechado: política de
--    auditoria se desativa (`enabled = false`), não se apaga.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' policy(s) permitem DELETE de authenticated em dp_audit_config'
       END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename = 'dp_audit_config'
   AND cmd IN ('DELETE', 'ALL')
   AND roles::text LIKE '%authenticated%';

-- 5. authenticated consegue avaliar o predicado das policies.
SELECT CASE WHEN has_function_privilege('authenticated', 'public.dp_has_role(public.dp_user_role)', 'EXECUTE')
            THEN 'ok'
            ELSE 'FALHOU: authenticated sem EXECUTE em dp_has_role'
       END;

-- 6. RLS segue ligada nas duas tabelas.
SELECT CASE WHEN count(*) = 2 THEN 'ok'
            ELSE 'FALHOU: esperava RLS ligada nas 2 tabelas de governanca, achei ' || count(*)
       END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN ('dp_data_catalog', 'dp_audit_config')
   AND c.relrowsecurity = true;

-- 7. O dado real de governança não foi mutilado: no canônico são 10 linhas em
--    dp_data_catalog e 3 em dp_audit_config, e a migration não pode comer nenhuma.
--
--    A asserção aceita também a tabela COMPLETAMENTE vazia, de propósito, e isso
--    não a enfraquece para o defeito que ela existe para pegar. Motivo medido: a
--    20260912141000 versiona as tabelas dp_* como ESTRUTURA, sem seed -- o seed
--    de governança nunca foi versionado, só existe no canônico. Num banco
--    reconstruído do zero as duas nascem com 0 linhas, e a forma `>= 10` fazia
--    este sidecar reprovar um banco onde nada tinha sido perdido. É exatamente o
--    defeito que estamos consertando nas outras 10 migrations: guarda que exige
--    estado vivo.
--    O que continua pego: qualquer perda PARCIAL (1..9 em dp_data_catalog, 1..2
--    em dp_audit_config) reprova. E a perda TOTAL não é alcançável por esta
--    migration: ela não tem um único DELETE, TRUNCATE ou UPDATE de linha -- só
--    CREATE POLICY e DROP POLICY, e as suas próprias pós-condições (seção 3)
--    conferem o conjunto de policies resultante. Quem garante o seed, quando
--    alguém decidir versioná-lo, é a migration do seed, não este sidecar.
SELECT CASE WHEN (SELECT count(*) FROM public.dp_data_catalog)  IN (0)
              OR (SELECT count(*) FROM public.dp_data_catalog) >= 10
            THEN 'ok'
            ELSE 'FALHOU: dp_data_catalog perdeu linha — tem '
                 || (SELECT count(*) FROM public.dp_data_catalog)
                 || ', esperado 10 (canonico) ou 0 (banco sem o seed)'
       END;

SELECT CASE WHEN (SELECT count(*) FROM public.dp_audit_config)  IN (0)
              OR (SELECT count(*) FROM public.dp_audit_config) >= 3
            THEN 'ok'
            ELSE 'FALHOU: dp_audit_config perdeu linha — tem '
                 || (SELECT count(*) FROM public.dp_audit_config)
                 || ', esperado 3 (canonico) ou 0 (banco sem o seed)'
       END;

SELECT 'ok';
