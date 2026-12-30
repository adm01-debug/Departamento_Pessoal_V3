-- Sidecar da 20261217051000_auditoria_colaboradores_sem_duplicata.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.

-- a1: o gatilho que FICA continua existindo e habilitado.
select case when count(*) = 1 then 'ok'
            else 'FALHOU a1: tr_audit_colaboradores habilitado esperado 1, achou ' || count(*) end
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'colaboradores'
   and t.tgname = 'tr_audit_colaboradores' and not t.tgisinternal
   and t.tgenabled::text = 'O';

-- a2: o duplicado foi removido.
select case when count(*) = 0 then 'ok'
            else 'FALHOU a2: trg_audit_colaboradores ainda existe em public.colaboradores' end
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'colaboradores'
   and t.tgname = 'trg_audit_colaboradores' and not t.tgisinternal;

-- a3: sobra exatamente UM gatilho de process_audit_log em colaboradores.
select case when count(*) = 1 then 'ok'
            else 'FALHOU a3: gatilhos de process_audit_log em colaboradores esperado 1, achou ' || count(*) end
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
 where n.nspname = 'public' and c.relname = 'colaboradores'
   and p.proname = 'process_audit_log' and not t.tgisinternal;

-- a4: nenhuma tabela do schema ficou com process_audit_log duplicado.
select case when count(*) = 0 then 'ok'
            else 'FALHOU a4: ainda ha tabela com process_audit_log duplicado: ' || string_agg(tabela, ', ') end
  from (
    select c.relname as tabela
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
      join pg_proc p on p.oid = t.tgfoid
     where n.nspname = 'public' and p.proname = 'process_audit_log' and not t.tgisinternal
     group by c.relname having count(*) > 1
  ) d;

-- a5: a funcao de auditoria continua no banco (nao foi tocada).
select case when count(*) = 1 then 'ok'
            else 'FALHOU a5: public.process_audit_log() nao existe' end
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'process_audit_log' and p.pronargs = 0;

-- a6: a auditoria da folha segue intacta.
select case when count(*) = 1 then 'ok'
            else 'FALHOU a6: trg_audit_folha em folhas_pagamento esperado 1, achou ' || count(*) end
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'folhas_pagamento'
   and t.tgname = 'trg_audit_folha' and not t.tgisinternal;

-- a7: a outra trilha de colaboradores (log_audit_change -> audit_log) segue intacta.
select case when count(*) = 1 then 'ok'
            else 'FALHOU a7: audit_colaboradores (log_audit_change) esperado 1, achou ' || count(*) end
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
 where n.nspname = 'public' and c.relname = 'colaboradores'
   and t.tgname = 'audit_colaboradores' and p.proname = 'log_audit_change'
   and not t.tgisinternal;

-- a8: nenhuma linha de auditoria foi apagada (append-only preservado).
select case when count(*) >= 666 then 'ok'
            else 'FALHOU a8: auditoria_logs caiu para ' || count(*) || ' linhas (eram 666 em 17/12/2026)' end
  from public.auditoria_logs;

-- a9: as guardas append-only de auditoria_logs continuam de pe.
select case when count(*) = 2 then 'ok'
            else 'FALHOU a9: guardas no_delete/no_update de auditoria_logs esperado 2, achou ' || count(*) end
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'auditoria_logs'
   and t.tgname in ('trg_auditoria_logs_no_delete', 'trg_auditoria_logs_no_update')
   and not t.tgisinternal;
