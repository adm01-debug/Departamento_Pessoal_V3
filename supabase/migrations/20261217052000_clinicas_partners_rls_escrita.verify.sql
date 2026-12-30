-- Sidecar da 20261217052000_clinicas_partners_rls_escrita.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.

-- a1: RLS continua ligada na tabela.
select case when bool_and(c.relrowsecurity) then 'ok'
            else 'FALHOU a1: public.clinicas_partners esta com RLS desligada' end
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'clinicas_partners';

-- a2: as tres policies de escrita existem, uma de cada comando.
select case when count(*) = 3 then 'ok'
            else 'FALHOU a2: policies de escrita em clinicas_partners esperado 3, achou ' || count(*) end
  from pg_policies
 where schemaname = 'public' and tablename = 'clinicas_partners'
   and policyname in ('clinicas_partners_insert_rh_empresa',
                      'clinicas_partners_update_rh_empresa',
                      'clinicas_partners_delete_rh_empresa');

-- a3: cada comando de escrita coberto exatamente uma vez.
select case when count(*) = 3 then 'ok'
            else 'FALHOU a3: comandos de escrita cobertos esperado 3 (INSERT/UPDATE/DELETE), achou ' || count(*) end
  from (
    select cmd from pg_policies
     where schemaname = 'public' and tablename = 'clinicas_partners'
       and cmd in ('INSERT', 'UPDATE', 'DELETE')
     group by cmd
  ) d;

-- a4: nenhuma policy `ALL` foi criada por engano (escopo mais largo que o pedido).
select case when count(*) = 0 then 'ok'
            else 'FALHOU a4: clinicas_partners ganhou policy ALL, escopo maior que o da migration' end
  from pg_policies
 where schemaname = 'public' and tablename = 'clinicas_partners' and cmd = 'ALL';

-- a5: a leitura nao foi afrouxada -- segue uma unica policy de SELECT.
select case when count(*) = 1 then 'ok'
            else 'FALHOU a5: policies de SELECT em clinicas_partners esperado 1, achou ' || count(*) end
  from pg_policies
 where schemaname = 'public' and tablename = 'clinicas_partners' and cmd = 'SELECT';

-- a6: as tres de escrita sao so para `authenticated` (nunca anon/public).
select case when count(*) = 3 then 'ok'
            else 'FALHOU a6: policy de escrita fora de {authenticated} em clinicas_partners' end
  from pg_policies
 where schemaname = 'public' and tablename = 'clinicas_partners'
   and cmd in ('INSERT', 'UPDATE', 'DELETE')
   and roles::text = '{authenticated}';

-- a7: todas as tres decidem autorizacao no servidor (has_role), nunca pelo JWT.
select case when count(*) = 0 then 'ok'
            else 'FALHOU a7: ha policy de escrita em clinicas_partners sem has_role ou lendo auth.jwt()' end
  from pg_policies
 where schemaname = 'public' and tablename = 'clinicas_partners'
   and cmd in ('INSERT', 'UPDATE', 'DELETE')
   and (
        (coalesce(qual, '') || coalesce(with_check, '')) !~ 'has_role'
     or (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.jwt'
   );

-- a8: todas as tres amarram a linha a empresa do usuario via user_empresas.
select case when count(*) = 3 then 'ok'
            else 'FALHOU a8: policies de escrita citando user_empresas esperado 3, achou ' || count(*) end
  from pg_policies
 where schemaname = 'public' and tablename = 'clinicas_partners'
   and cmd in ('INSERT', 'UPDATE', 'DELETE')
   and (coalesce(qual, '') || coalesce(with_check, '')) like '%user_empresas%';

-- a9: as policies das tabelas filhas seguem intactas.
select case when count(*) = 2 then 'ok'
            else 'FALHOU a9: policies ALL das filhas (servicos/horarios) esperado 2, achou ' || count(*) end
  from pg_policies
 where schemaname = 'public'
   and tablename in ('clinicas_partners_servicos', 'clinicas_partners_horarios')
   and cmd = 'ALL';

-- a10: nenhuma clinica foi perdida (a migration nao toca em dado).
select case when count(*) >= 3 then 'ok'
            else 'FALHOU a10: clinicas_partners caiu para ' || count(*) || ' linhas (eram 3 em 17/12/2026)' end
  from public.clinicas_partners;
