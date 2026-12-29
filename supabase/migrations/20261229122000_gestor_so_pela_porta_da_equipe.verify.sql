-- Sidecar de verificacao da 20261229122000_gestor_so_pela_porta_da_equipe.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) FILTER (WHERE policyname = 'porta_da_equipe_le' AND cmd = 'SELECT') = 18
             AND count(*) FILTER (WHERE policyname <> 'porta_da_equipe_le') = 42
             AND bool_and(permissive = 'RESTRICTIVE' AND COALESCE(qual, '') || COALESCE(with_check, '') !~ '(gestor|pode_gerir_pessoas)')
            THEN 'ok' ELSE 'FALHOU: regras da porta da equipe: ' || count(*) END
  FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE 'porta\_da\_equipe\_%';

SELECT CASE WHEN pg_get_viewdef('public.ausencias_da_equipe'::regclass) LIKE '%sou_gestor_direto(p.id)%' AND pg_get_viewdef('public.ausencias_da_equipe'::regclass) LIKE '%pode_gerir_rh(p.empresa_id)%'
            THEN 'ok' ELSE 'FALHOU: ausencias fora da equipe' END;

SELECT CASE WHEN count(*) = 6 AND bool_and(prosrc LIKE '%sou_gestor_direto(%' AND prosrc !~ '(pode_gerir_pessoas|''gestor'')') THEN 'ok' ELSE 'FALHOU: funcao vale para qualquer gestor' END
  FROM pg_proc WHERE oid IN ('public.pode_decidir_ajuste_ponto(uuid,uuid)'::regprocedure, 'public.programacao_ferias_aprovar_gestor(uuid)'::regprocedure,
    'public.programacao_ferias_mover(uuid,integer,date)'::regprocedure, 'public.programacao_ferias_rejeitar(uuid,text)'::regprocedure, 'public.get_colaborador_banco_horas(uuid)'::regprocedure, 'public.colaboradores_visiveis()'::regprocedure);

SELECT CASE WHEN count(*) = 2 AND bool_and(prosecdef AND prosrc LIKE '%sou_gestor_direto(%' AND has_function_privilege('authenticated', oid, 'EXECUTE') AND NOT has_function_privilege('anon', oid, 'EXECUTE'))
            THEN 'ok' ELSE 'FALHOU: a porta da equipe' END
  FROM pg_proc WHERE oid IN ('public.pedidos_da_equipe()'::regprocedure, 'public.decidir_pedido_da_equipe(text,uuid,boolean,text)'::regprocedure);

SELECT CASE WHEN pg_get_function_result('public.pedidos_da_equipe()'::regprocedure) = 'TABLE(tipo text, pedido_id uuid, nome_completo text, data date, detalhe text)'
            THEN 'ok' ELSE 'FALHOU: a porta mostra coluna a mais ou a menos' END;

SELECT CASE WHEN d LIKE '%sou_gestor_direto(%' AND d LIKE '%pode_gerir_rh(%' AND d NOT LIKE '%pode_gerir_pessoas(%' AND d LIKE '%''ausente''::text)::%status_colaborador%'
            THEN 'ok' ELSE 'FALHOU: lista de pessoas fora da equipe' END FROM pg_get_viewdef('public.colaboradores_publicos'::regclass) d;
