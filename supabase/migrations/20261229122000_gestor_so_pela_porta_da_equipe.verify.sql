-- Sidecar de verificacao da 20261229122000_gestor_so_pela_porta_da_equipe.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) FILTER (WHERE policyname = 'porta_da_equipe_le' AND cmd = 'SELECT') = 22
             AND count(*) FILTER (WHERE policyname <> 'porta_da_equipe_le') = 52
             AND bool_and(permissive = 'RESTRICTIVE' AND COALESCE(qual, '') || COALESCE(with_check, '') !~ '(''gestor''|pode_gerir_pessoas)')
             AND count(*) FILTER (WHERE COALESCE(qual, '') || COALESCE(with_check, '') LIKE '%sou_gestor_direto%' AND tablename <> 'despesas') = 0
            THEN 'ok' ELSE 'FALHOU: regras da porta da equipe: ' || count(*) END
  FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE 'porta\_da\_equipe\_%'
   -- as da 20261229123000 tem a propria verificacao
   AND tablename NOT IN ('metas_okrs', 'pdis', 'pdi_plano_desenvolvimento', 'inscricoes_cursos', 'treinamento_certificados', 'lotacoes', 'colaborador_lotacoes',
     'lgpd_consentimentos', 'sst_ordens_servico', 'pesquisas_respostas', 'treinamento_feedback', 'folha_auditoria');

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

SELECT CASE WHEN count(*) = 3 AND bool_and(permissive = 'RESTRICTIVE') THEN 'ok' ELSE 'FALHOU: despesa paga ou medida da propria pessoa' END
  FROM pg_policies WHERE schemaname = 'public' AND (tablename, policyname) IN (('despesas', 'despesa_paga_fica'), ('medidas_disciplinares', 'medida_por_outra_pessoa_altera'), ('medidas_disciplinares', 'medida_por_outra_pessoa_exclui'));

SELECT CASE WHEN count(*) = 2 AND bool_and(prosrc LIKE '%NOT public.sou_esta_pessoa(v_medida.colaborador_id)%' AND prosrc NOT LIKE '%pode_gerir_pessoas%') THEN 'ok' ELSE 'FALHOU: medida disciplinar' END
  FROM pg_proc WHERE oid IN ('public.medida_aprovar(uuid,text)'::regprocedure, 'public.medida_rejeitar(uuid,text)'::regprocedure);

SELECT CASE WHEN count(*) = 3 AND bool_and(prosrc LIKE '%sou_gestor_direto(%' AND prosrc NOT LIKE '%pode_gerir_pessoas%') THEN 'ok' ELSE 'FALHOU: despesa, comprovante ou relogio para qualquer gestor' END
  FROM pg_proc WHERE oid IN ('public.fn_despesa_propria_so_comprovante()'::regprocedure, 'public.pode_ver_arquivo_de_pessoa(text,text)'::regprocedure, 'public.colaborador_usa_relogio_por_id(uuid)'::regprocedure);

SELECT CASE WHEN r.prosrc LIKE '%usar_pin_conferido(p_colaborador_id)%' AND r.prosrc NOT LIKE '%pode_gerir_pessoas%' AND v.prosrc LIKE '%conferido_por = v_uid%' AND c.prosrc LIKE '%pode_gerir_rh(v.empresa_id)%'
             AND NOT has_function_privilege('authenticated', 'public.usar_pin_conferido(uuid)', 'EXECUTE') AND NOT has_function_privilege('anon', 'public.usar_pin_conferido(uuid)', 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: bater o ponto por outra pessoa' END
  FROM pg_proc r, pg_proc v, pg_proc c WHERE r.proname = 'registrar_batida_ponto' AND r.pronamespace = 'public'::regnamespace
   AND v.oid = 'public.verificar_pin_quiosque(uuid,text)'::regprocedure AND c.oid = 'public.corrigir_batida_ponto(uuid,text,time without time zone,text)'::regprocedure;

SELECT CASE WHEN count(*) = 1 AND bool_and(tgenabled = 'O') THEN 'ok' ELSE 'FALHOU: decisao do ajuste do dia' END
  FROM pg_trigger WHERE tgrelid = 'public.ajustes_ponto'::regclass AND tgname = 'trg_ajuste_do_dia_decisao';
