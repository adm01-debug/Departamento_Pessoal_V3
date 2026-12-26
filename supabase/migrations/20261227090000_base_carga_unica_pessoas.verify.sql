-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'. So leitura.
SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: arquivo ou conferencia sem RLS forcada' END
  FROM pg_class WHERE oid IN ('public.legado_people_hub'::regclass, 'public.colaboradores_conferencia'::regclass)
   AND relrowsecurity AND relforcerowsecurity;
SELECT CASE WHEN bool_or(has_table_privilege('anon', t, 'SELECT')
                      OR has_table_privilege('authenticated', t, 'INSERT,UPDATE,DELETE,TRUNCATE')
                      OR has_table_privilege('service_role', t, 'DELETE,TRUNCATE'))
  THEN 'FALHOU: grants abertos no arquivo ou na conferencia' ELSE 'ok' END
  FROM unnest(ARRAY['public.legado_people_hub', 'public.colaboradores_conferencia']) t;
SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: leitura do arquivo e da conferencia nao e so do RH' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('legado_people_hub', 'colaboradores_conferencia')
   AND cmd = 'SELECT' AND qual LIKE '%pode_gerir_rh%';
SELECT CASE WHEN count(*) = 4 THEN 'ok' ELSE 'FALHOU: travas contra apagar ausentes' END
  FROM pg_trigger WHERE NOT tgisinternal AND tgname IN (
    'trg_legado_people_hub_protege', 'trg_legado_people_hub_protege_truncate',
    'trg_colaboradores_conferencia_protege', 'trg_colaboradores_conferencia_protege_truncate');
SELECT CASE WHEN count(*) = 2 AND bool_and(is_nullable = 'YES') THEN 'ok' ELSE 'FALHOU: jornada_id ou tipo_contrato' END
  FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'colaboradores'
   AND column_name IN ('jornada_id', 'tipo_contrato');
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: contrato nao e exigido no cadastro completo' END
  FROM pg_constraint WHERE conrelid = 'public.colaboradores'::regclass
   AND conname = 'colaboradores_obrigatorios_quando_completo' AND pg_get_constraintdef(oid) LIKE '%tipo_contrato%';
SELECT CASE WHEN has_function_privilege('authenticated', 'public.fn_importar_pessoas_carga_unica(uuid,jsonb,uuid[],boolean)', 'EXECUTE')
              OR has_function_privilege('authenticated', 'public.fn_arquivar_people_hub(uuid,text,jsonb,timestamptz)', 'EXECUTE')
              OR has_function_privilege('service_role', 'public.fn_importar_colaboradores_bitrix(uuid,jsonb,uuid[])', 'EXECUTE')
  THEN 'FALHOU: carga exposta ou importacao parcial liberada' ELSE 'ok' END;
SELECT CASE WHEN public.cpf_digitos_conferem('52998224725') AND NOT public.cpf_digitos_conferem('52998224724')
  THEN 'ok' ELSE 'FALHOU: digito do CPF' END;
-- As tres funcoes de divergencia gravam em colunas que a trilha tem e exigem o RH.
SELECT CASE WHEN count(*) = 3 THEN 'ok' ELSE 'FALHOU: funcoes de divergencia do ponto' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND proname IN ('resolver_divergencia_afdt', 'criar_batida_da_divergencia_afdt', 'associar_pis_colaborador_afdt')
   AND prosrc LIKE '%usuario_id, acao%' AND prosrc LIKE '%pode_gerir_rh%' AND prosrc NOT LIKE '%executado_por%';
-- Nenhuma pessoa entra por esta migration.
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: situacao do cadastro nao le' END
  FROM public.vw_colaboradores_situacao_cadastro WHERE colaborador_id IS NULL;
