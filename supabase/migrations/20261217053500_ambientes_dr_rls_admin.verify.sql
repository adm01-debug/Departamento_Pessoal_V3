-- Sidecar da 20261217053500_ambientes_dr_rls_admin.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.

-- a1: RLS continua ligada nas duas tabelas.
select case when count(*) = 2 then 'ok'
            else 'FALHOU a1: tabelas com RLS ligada esperado 2, achou ' || count(*) end
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname in ('dp_environments', 'dp_backup_runbook')
   and c.relrowsecurity;

-- a2: as tres policies novas existem.
select case when count(*) = 3 then 'ok'
            else 'FALHOU a2: policies novas esperado 3, achou ' || count(*) end
  from pg_policies
 where schemaname = 'public'
   and policyname in ('dp_environments_select_admin',
                      'dp_backup_runbook_select_admin',
                      'dp_backup_runbook_update_admin');

-- a3: o administrador passa a ler os dois cadastros.
select case when count(*) = 2 then 'ok'
            else 'FALHOU a3: tabelas com SELECT para authenticated esperado 2, achou ' || count(*) end
  from (
    select tablename from pg_policies
     where schemaname = 'public' and tablename in ('dp_environments', 'dp_backup_runbook')
       and cmd = 'SELECT' and 'authenticated' = any(roles)
     group by tablename
  ) d;

-- a4: o runbook ganhou UPDATE; os ambientes NAO (escopo igual ao da tela).
select case when count(*) filter (where tablename = 'dp_backup_runbook') = 1
             and count(*) filter (where tablename = 'dp_environments') = 0
            then 'ok'
            else 'FALHOU a4: UPDATE para authenticated fora do escopo (runbook 1 / ambientes 0), achou runbook '
                 || count(*) filter (where tablename = 'dp_backup_runbook')
                 || ' e ambientes ' || count(*) filter (where tablename = 'dp_environments') end
  from pg_policies
 where schemaname = 'public' and tablename in ('dp_environments', 'dp_backup_runbook')
   and cmd = 'UPDATE' and 'authenticated' = any(roles);

-- a5: nada de INSERT ou DELETE para authenticated nas duas.
select case when count(*) = 0 then 'ok'
            else 'FALHOU a5: apareceu policy de INSERT/DELETE para authenticated em ' || string_agg(distinct tablename, ', ') end
  from pg_policies
 where schemaname = 'public' and tablename in ('dp_environments', 'dp_backup_runbook')
   and cmd in ('INSERT', 'DELETE') and 'authenticated' = any(roles);

-- a6: nenhuma policy `ALL` para authenticated (escopo mais largo que o pedido).
select case when count(*) = 0 then 'ok'
            else 'FALHOU a6: policy ALL para authenticated em ' || string_agg(distinct tablename, ', ') end
  from pg_policies
 where schemaname = 'public' and tablename in ('dp_environments', 'dp_backup_runbook')
   and cmd = 'ALL' and 'authenticated' = any(roles);

-- a7: as tres decidem no servidor (is_admin/dp_has_role) e nenhuma le auth.jwt().
select case when count(*) = 0 then 'ok'
            else 'FALHOU a7: policy nova sem is_admin/dp_has_role ou lendo auth.jwt()' end
  from pg_policies
 where schemaname = 'public'
   and policyname in ('dp_environments_select_admin',
                      'dp_backup_runbook_select_admin',
                      'dp_backup_runbook_update_admin')
   and (
        (coalesce(qual, '') || coalesce(with_check, '')) !~ 'is_admin'
     or (coalesce(qual, '') || coalesce(with_check, '')) !~ 'dp_has_role'
     or (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.jwt'
   );

-- a8: as policies de service_role seguem intactas.
select case when count(*) = 2 then 'ok'
            else 'FALHOU a8: policies ALL de service_role esperado 2, achou ' || count(*) end
  from pg_policies
 where schemaname = 'public' and tablename in ('dp_environments', 'dp_backup_runbook')
   and cmd = 'ALL' and 'service_role' = any(roles);

-- a9: as duas funcoes de autorizacao continuam no banco.
select case when to_regprocedure('public.is_admin(uuid)') is not null
             and to_regprocedure('public.dp_has_role(dp_user_role)') is not null
            then 'ok'
            else 'FALHOU a9: is_admin(uuid) ou dp_has_role(dp_user_role) sumiu do banco' end;

-- a10: nenhum dado perdido (a migration nao toca em linha).
select case when (select count(*) from public.dp_environments) >= 4
             and (select count(*) from public.dp_backup_runbook) >= 24
            then 'ok'
            else 'FALHOU a10: dp_environments com ' || (select count(*) from public.dp_environments)
                 || ' (eram 4) e dp_backup_runbook com ' || (select count(*) from public.dp_backup_runbook)
                 || ' (eram 24)' end;

-- a11: as irmas que ficam fora do alcance do JWT seguem fora.
select case when count(*) = 0 then 'ok'
            else 'FALHOU a11: dp_mcp_config/dp_retention_policy ganharam policy para authenticated' end
  from pg_policies
 where schemaname = 'public' and tablename in ('dp_mcp_config', 'dp_retention_policy')
   and 'authenticated' = any(roles);
