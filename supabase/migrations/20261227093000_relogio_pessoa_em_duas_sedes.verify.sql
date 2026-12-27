-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'. So leitura.
SELECT CASE WHEN to_regclass('public.ux_ponto_rep_funcionarios_colaborador_por_empresa') IS NULL
             AND (SELECT indisunique AND pg_get_indexdef(indexrelid) LIKE '%(dispositivo_id, colaborador_id)%'
                    FROM pg_index WHERE indexrelid = to_regclass('public.ux_ponto_rep_funcionarios_colaborador_por_relogio'))
  THEN 'ok' ELSE 'FALHOU: vinculo ainda e por empresa' END;
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: conversor nao junta as sedes' END
  FROM pg_proc WHERE oid = 'public.ponto_rep_converter_dia(uuid)'::regprocedure AND prosrc LIKE '%ponto_rep_juntar_sedes%';
SELECT CASE WHEN bool_or(has_function_privilege('authenticated', oid, 'EXECUTE')) THEN 'FALHOU: conversor exposto' ELSE 'ok' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND proname IN ('ponto_rep_converter_dia', 'ponto_rep_juntar_sedes', 'ponto_rep_marcacoes_do_dia');
SELECT CASE WHEN prosrc LIKE '%ponto_rep_empresa:%' AND prosrc LIKE '%EXCEPTION WHEN OTHERS%' THEN 'ok' ELSE 'FALHOU: fila do relogio sem isolamento por dia' END
  FROM pg_proc WHERE oid = 'public.ponto_rep_processar_dias(uuid,integer)'::regprocedure;
