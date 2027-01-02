-- Sidecar de verificacao da 20261229110000_arquivar_com_motivo.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = cardinality(public.tabelas_que_pedem_motivo()) THEN 'ok' ELSE 'FALHOU: tabela sem a exigencia de motivo' END
  FROM pg_trigger WHERE tgname = 'aa_motivo_ao_arquivar' AND tgenabled = 'O';

SELECT CASE WHEN prosrc LIKE '%app.arquivar_motivo%' AND prosrc LIKE '%e.lote = pg_catalog.txid_current()%' THEN 'ok' ELSE 'FALHOU: a trilha nao guarda o motivo ou a empresa do filho' END
  FROM pg_proc WHERE oid = 'public.arquivar_registro_excluido()'::regprocedure;

SELECT CASE WHEN NOT prosecdef AND has_function_privilege('authenticated', oid, 'EXECUTE') AND NOT has_function_privilege('anon', oid, 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: arquivar_registro com permissao errada' END
  FROM pg_proc WHERE oid = 'public.arquivar_registro(text,uuid,text)'::regprocedure;

SELECT CASE WHEN pg_get_function_result(oid) LIKE '%motivo text%' AND NOT has_function_privilege('anon', oid, 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: a lista de registros excluidos nao mostra o motivo' END
  FROM pg_proc WHERE oid = 'public.listar_registros_excluidos(uuid,text,bigint,integer)'::regprocedure;
