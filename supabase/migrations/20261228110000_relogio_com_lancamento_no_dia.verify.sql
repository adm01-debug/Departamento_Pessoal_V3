-- =============================================================================
-- Sidecar de verificacao da 20261228110000_relogio_com_lancamento_no_dia.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: o relogio nao confirma o lancamento na correcao' END
  FROM pg_trigger WHERE tgname = 'trg_relogio_confirma_lancamento' AND tgenabled = 'O' AND tgtype & 4 = 4 AND tgtype & 16 = 16;

SELECT CASE WHEN prosrc LIKE '%confirmada_pelo_relogio%' AND prosrc NOT LIKE '%RETURN NULL%' THEN 'ok' ELSE 'FALHOU: batida do relogio ainda e ignorada' END
  FROM pg_proc WHERE oid = 'public.fn_relogio_confirma_lancamento()'::regprocedure;

SELECT CASE WHEN prosrc LIKE '%b.ordem <= 12%' THEN 'ok' ELSE 'FALHOU: lancamento no dia ainda para as duas sedes' END
  FROM pg_proc WHERE oid = 'public.ponto_rep_juntar_sedes(uuid,uuid,date)'::regprocedure;

SELECT CASE WHEN prosrc LIKE '%COALESCE(MAX(ordem), 0), 12)%' THEN 'ok' ELSE 'FALHOU: batida da conferencia ocupa posicao do relogio' END
  FROM pg_proc WHERE oid = 'public.criar_batida_da_divergencia_afdt(uuid,text)'::regprocedure;

SELECT CASE WHEN has_function_privilege('authenticated', 'public.ponto_rep_juntar_sedes(uuid,uuid,date)', 'EXECUTE')
              OR has_function_privilege('authenticated', 'public.fn_batida_de_correcao(uuid,uuid,date,time,text,text,jsonb)', 'EXECUTE')
              OR has_function_privilege('anon', 'public.registrar_batida_ponto(uuid,uuid,date,time,text,text,numeric,numeric,integer,text,boolean,text,text,text,jsonb)', 'EXECUTE')
            THEN 'FALHOU: funcao interna do ponto exposta' ELSE 'ok' END;

SELECT CASE WHEN has_column_privilege('authenticated', 'public.ponto_rep_dispositivos', 'token_hash', 'SELECT') THEN 'FALHOU: codigo de acesso do relogio legivel'
            WHEN NOT has_column_privilege('authenticated', 'public.ponto_rep_dispositivos', 'numero_rep', 'SELECT')
              OR NOT has_column_privilege('service_role', 'public.ponto_rep_dispositivos', 'token_hash', 'SELECT') THEN 'FALHOU: leitura do relogio' ELSE 'ok' END;

-- CPF do arquivo AFD e dado pessoal: so service_role (admin/RH) le. Revogar a coluna
-- sozinha nao basta, porque o grant de tabela continua valendo para ela.
SELECT CASE WHEN has_column_privilege('authenticated', 'public.afdt_divergencias', 'cpf', 'SELECT')
              OR has_column_privilege('anon', 'public.afdt_divergencias', 'cpf', 'SELECT') THEN 'FALHOU: CPF do AFD legivel por qualquer logado'
            WHEN NOT has_column_privilege('service_role', 'public.afdt_divergencias', 'cpf', 'SELECT') THEN 'FALHOU: admin/RH nao le o CPF do AFD'
            WHEN NOT has_column_privilege('authenticated', 'public.afdt_divergencias', 'id', 'SELECT') THEN 'FALHOU: a tela perdeu a leitura da divergencia'
            ELSE 'ok' END;

SELECT CASE WHEN has_function_privilege('anon', 'public.definir_numero_relogio(uuid,text)', 'EXECUTE') THEN 'FALHOU: anon altera o relogio' ELSE 'ok' END;

SELECT CASE WHEN has_function_privilege('anon', 'public.reconciliar_afdt(uuid,integer)', 'EXECUTE') THEN 'FALHOU: anon confere arquivo do relogio'
            WHEN pg_get_functiondef('public.reconciliar_afdt(uuid,integer)'::regprocedure) !~ 'America/Sao_Paulo' THEN 'FALHOU: conferencia fora da hora de Brasilia' ELSE 'ok' END;

SELECT CASE WHEN pg_get_constraintdef(oid) !~ '''AFD''' THEN 'FALHOU: AFD nao entra na importacao' ELSE 'ok' END
  FROM pg_constraint WHERE conrelid = 'public.afdt_importacoes'::regclass AND conname = 'afdt_importacoes_tipo_check';
