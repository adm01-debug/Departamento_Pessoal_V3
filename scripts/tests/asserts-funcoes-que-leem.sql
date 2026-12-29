-- Provas da 20261228120000 e da 20261228125000, por papel, com pessoas ficticias (ensaio-semente.sql). Roda dentro de BEGIN/ROLLBACK.
-- Usuarios da semente: 1 admin, 2 RH, 3 gestor, 4 comum, 5 RH da empresa B.
CREATE FUNCTION pg_temp.confere(nome text, passou boolean, detalhe text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT CASE WHEN passou IS TRUE THEN 'ok: ' || nome ELSE 'FALHOU: ' || nome || ' -> ' || coalesce(detalhe, 'nulo') END $$;
CREATE FUNCTION pg_temp.pede(n text, comando text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  IF n = 'anon' THEN
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true); SET LOCAL ROLE anon;
  ELSE
    PERFORM set_config('request.jwt.claims', json_build_object('sub','00000000-0000-4000-8000-00000000000'||n,'role','authenticated')::text, true);
    SET LOCAL ROLE authenticated;
  END IF;
  BEGIN EXECUTE comando INTO r; EXCEPTION WHEN OTHERS THEN r := 'erro: ' || SQLERRM; END;
  RESET ROLE; PERFORM set_config('request.jwt.claims', '', true);
  RETURN r;
END $$;

-- regimento de SST
INSERT INTO public.sst_regimento_documentos(id,empresa_id,titulo,conteudo_html,versao,status) VALUES
 ('00000000-0000-4000-8000-0000000000e1','00000000-0000-4000-8000-0000000000a1','Regimento','<p>x</p>',901,'RASCUNHO');
SET LOCAL session_replication_role=replica;
UPDATE public.sst_regimento_documentos SET status='PUBLICADO' WHERE id='00000000-0000-4000-8000-0000000000e1';
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('regimento: RH ve quem falta assinar', r='3', r) FROM (SELECT pg_temp.pede('2','SELECT count(*) FROM public.sst_regimento_pendentes_lista(''00000000-0000-4000-8000-0000000000a1'')') r) t;
SELECT pg_temp.confere('regimento: administrador ve', r='3', r) FROM (SELECT pg_temp.pede('1','SELECT count(*) FROM public.sst_regimento_pendentes_lista(''00000000-0000-4000-8000-0000000000a1'')') r) t;
SELECT pg_temp.confere('regimento: usuario '||n||' nao ve', r ~ 'Acesso negado', r) FROM (SELECT n, pg_temp.pede(n,'SELECT count(*) FROM public.sst_regimento_pendentes_lista(''00000000-0000-4000-8000-0000000000a1'')') r FROM unnest(ARRAY['3','4','5']) n) t;
SELECT pg_temp.confere('regimento: RH de outra empresa nao avisa', r ~ 'Acesso negado', r) FROM (SELECT pg_temp.pede('5','SELECT notificados FROM public.sst_regimento_notificar_pendentes(''00000000-0000-4000-8000-0000000000a1'')') r) t;
SELECT pg_temp.confere('regimento: RH avisa quem tem login', r='2 0 1', r) FROM (SELECT pg_temp.pede('2','SELECT concat_ws('' '',notificados,ja_assinados,sem_user) FROM public.sst_regimento_notificar_pendentes(''00000000-0000-4000-8000-0000000000a1'')') r) t;
SELECT pg_temp.confere('regimento: repetir em 7 dias nao avisa de novo', r='0', r) FROM (SELECT pg_temp.pede('2','SELECT notificados FROM public.sst_regimento_notificar_pendentes(''00000000-0000-4000-8000-0000000000a1'')') r) t;
SELECT pg_temp.confere('regimento: a lista mostra quando avisou', r='2', r) FROM (SELECT pg_temp.pede('2','SELECT count(ultima_notificacao) FROM public.sst_regimento_pendentes_lista(''00000000-0000-4000-8000-0000000000a1'')') r) t;

-- link do contrato
SET LOCAL session_replication_role=replica;
INSERT INTO public.contrato_templates(id,empresa_id,nome,tipo_contrato,corpo_html) VALUES ('00000000-0000-4000-8000-0000000000b1','00000000-0000-4000-8000-0000000000a1','Experiencia','clt_experiencia','x');
INSERT INTO public.contratos_gerados(id,empresa_id,template_id,template_versao,colaborador_id,status,html_final,sha256) SELECT ('00000000-0000-4000-8000-0000000000d'||n)::uuid,'00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1',1,'00000000-0000-4000-8000-0000000000c4','enviado',CASE WHEN n<4 THEN '<p>contrato '||n||'</p>' END,'abc' FROM generate_series(1,4) n;
INSERT INTO public.contrato_assinatura_tokens(id,contrato_id,empresa_id,token_hash,expira_em,revogado_em,usado_em)
SELECT ('00000000-0000-4000-8000-00000000007'||n)::uuid,('00000000-0000-4000-8000-0000000000d'||least(n,4))::uuid,'00000000-0000-4000-8000-0000000000a1',encode(extensions.digest('chave-ficticia-numero-'||n,'sha256'),'hex'),
  CASE WHEN n=3 THEN now()-interval '1 day' ELSE now()+interval '2 days' END, CASE WHEN n=2 THEN now() END, CASE WHEN n=5 THEN now() END FROM generate_series(1,5) n;
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('contrato: quem tem o link le o texto', r='<p>contrato 1</p>', r) FROM (SELECT pg_temp.pede('anon','SELECT public.contrato_preview_url_por_token(''chave-ficticia-numero-1'')->>''html''') r) t;
SELECT pg_temp.confere('contrato: a previa nao devolve caminho nem endereco', r='html sha256', r) FROM (SELECT pg_temp.pede('anon','SELECT string_agg(k,'' '' ORDER BY k) FROM jsonb_object_keys(public.contrato_preview_url_por_token(''chave-ficticia-numero-1'')) k') r) t;
SELECT pg_temp.confere('contrato: link '||n||' nao mostra o texto', r ~ e, r) FROM (SELECT n, e, pg_temp.pede('anon','SELECT public.contrato_preview_url_por_token(''chave-ficticia-numero-'||n||''')') r FROM (VALUES (2,'revogado'),(3,'expirado'),(4,'indispon'),(5,'assinado'),(9,'inválido')) v(n,e)) t;
-- com CPF informado pelo RH, o texto so abre para quem o souber; errar conta tentativa
UPDATE public.contrato_assinatura_tokens SET cpf_esperado = '111.222.333-44', erros_cpf = 0 WHERE token_hash = encode(extensions.digest('chave-ficticia-numero-1', 'sha256'), 'hex');
CREATE FUNCTION pg_temp.previa(c text) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.pede('anon', format('SELECT public.contrato_preview_url_por_token(''chave-ficticia-numero-1'', %L)::text', c)) $$;
SELECT pg_temp.confere('contrato: sem CPF pede o CPF e nao mostra nada', r = '{"requer_cpf": true}', r) FROM (SELECT pg_temp.previa(NULL) r) t;
SELECT pg_temp.confere('contrato: CPF errado nao mostra nada', r ~ '"requer_cpf": true' AND r !~ 'html', r) FROM (SELECT pg_temp.previa('99999999999') r) t;
SELECT pg_temp.confere('contrato: so o CPF errado conta', erros_cpf = 1, erros_cpf::text) FROM public.contrato_assinatura_tokens WHERE token_hash = encode(extensions.digest('chave-ficticia-numero-1', 'sha256'), 'hex');
SELECT pg_temp.confere('contrato: CPF certo mostra o texto', r ~ 'contrato 1', r) FROM (SELECT pg_temp.previa('11122233344') r) t;

-- limite por link: leitura e assinatura somam
CREATE FUNCTION pg_temp.assina(c text, n text DEFAULT '1') RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.pede('anon', format('SELECT public.contrato_assinar_por_token(''chave-ficticia-numero-%s'', %L, ''Comum Ficticio'')::text', n, c)) $$;
CREATE FUNCTION pg_temp.vem_de(p_cab text) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.headers', p_cab, true) $$;
SELECT pg_temp.vem_de('{"cf-connecting-ip": "203.0.113.1", "x-forwarded-for": "198.51.100.9, 10.0.0.1"}');
SELECT pg_temp.confere('contrato: CPF errado nao assina', r ~ '"success": false' AND r ~ 'não é o do contrato', r) FROM (SELECT pg_temp.assina('99999999999') r) t;
SELECT count(pg_temp.assina(lpad(n::text, 11, '0'))) > 0 FROM generate_series(1, 3) n;
SELECT pg_temp.confere('contrato: cinco erros gravados', erros_cpf = 5 AND usado_em IS NULL, erros_cpf::text) FROM public.contrato_assinatura_tokens WHERE id = '00000000-0000-4000-8000-000000000071';
SELECT pg_temp.confere('contrato: link bloqueado nao assina nem com o CPF certo', r ~ '"success": false' AND r ~ 'bloqueado', r) FROM (SELECT pg_temp.assina('11122233344') r) t;
SELECT pg_temp.confere('contrato: link bloqueado nao mostra o texto', r ~ 'bloqueado' AND r !~ 'html', r) FROM (SELECT pg_temp.previa('11122233344') r) t;
SELECT pg_temp.confere('contrato: bloqueado nao conta mais', erros_cpf = 5, erros_cpf::text) FROM public.contrato_assinatura_tokens WHERE id = '00000000-0000-4000-8000-000000000071';
SELECT pg_temp.confere('contrato: o erro guarda o endereco de quem errou', count(*) = 4, count(*)::text) FROM public.ciencia_rate_limits WHERE rpc_name = 'contrato_cpf_errado' AND ip_address = '203.0.113.1';

-- limite por endereco: vale para outro link, e so para aquele endereco
INSERT INTO public.ciencia_rate_limits (ip_address, rpc_name, identifier, success) SELECT '203.0.113.1', 'contrato_cpf_errado', 'outros links', false FROM generate_series(1, 16);
UPDATE public.contrato_assinatura_tokens SET erros_cpf = 0 WHERE id = '00000000-0000-4000-8000-000000000071';
SELECT pg_temp.confere('contrato: endereco com 20 erros espera', r ~ 'uma hora', r) FROM (SELECT pg_temp.assina('11122233344') r) t;
SELECT pg_temp.confere('contrato: endereco que espera nao gasta o link', erros_cpf = 0, erros_cpf::text) FROM public.contrato_assinatura_tokens WHERE id = '00000000-0000-4000-8000-000000000071';
SELECT pg_temp.vem_de('{"cf-connecting-ip": "203.0.113.2"}');
SELECT pg_temp.confere('contrato: outro endereco le normalmente', r ~ 'contrato 1', r) FROM (SELECT pg_temp.previa('11122233344') r) t;
SELECT pg_temp.vem_de('{"cf-connecting-ip": "203.0.113.1", "x-dp-ip": "203.0.113.3"}');
SELECT pg_temp.confere('contrato: a pagina nao troca o proprio endereco', r ~ 'uma hora', r) FROM (SELECT pg_temp.previa('11122233344') r) t;
UPDATE public.ciencia_rate_limits SET created_at = now() - interval '61 minutes' WHERE rpc_name = 'contrato_cpf_errado';
SELECT pg_temp.confere('contrato: depois de uma hora volta', r ~ 'contrato 1', r) FROM (SELECT pg_temp.previa('11122233344') r) t;

-- de onde vem o endereco
CREATE FUNCTION pg_temp.endereco(papel text, cab text, p inet DEFAULT NULL) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', jsonb_build_object('role', papel)::text, true), set_config('request.headers', cab, true);
  RETURN COALESCE(host(public.contrato_endereco_de_quem_chama(p)), 'nenhum');
END $$;
SELECT pg_temp.confere('endereco: ' || caso, r = e, r) FROM (SELECT caso, e, pg_temp.endereco(papel, cab, p) r FROM (VALUES
  ('a ponte informa', 'service_role', '{"x-dp-ip":"203.0.113.7","cf-connecting-ip":"10.9.9.9"}', NULL::inet, '203.0.113.7'),
  ('servidor sem cabecalho usa o parametro', 'service_role', '{}', '203.0.113.8', '203.0.113.8'),
  ('pagina nao usa o parametro', 'anon', '{"cf-connecting-ip":"203.0.113.9"}', '203.0.113.8', '203.0.113.9'),
  ('sem cf, o primeiro da lista', 'anon', '{"x-forwarded-for":"203.0.113.10, 10.0.0.1"}', NULL, '203.0.113.10'),
  ('IPv6', 'anon', '{"cf-connecting-ip":"2001:db8::1"}', NULL, '2001:db8::1'),
  ('cabecalho estragado', 'service_role', '{"x-dp-ip":"unknown"}', NULL, 'nenhum'),
  ('sem cabecalho nenhum', 'anon', '', NULL, 'nenhum')) v(caso, papel, cab, p, e)) t;
SELECT set_config('request.headers', '', true) IS NOT NULL, set_config('request.jwt.claims', '', true) IS NOT NULL;
UPDATE public.contrato_assinatura_tokens SET cpf_esperado = NULL, erros_cpf = 0 WHERE token_hash = encode(extensions.digest('chave-ficticia-numero-1', 'sha256'), 'hex');
SELECT pg_temp.confere('contrato: link cancelado nao abre', r ~ 'revogado', r) FROM (SELECT pg_temp.pede('anon','SELECT public.contrato_consultar_por_token(''chave-ficticia-numero-2'')') r) t;
SELECT pg_temp.confere('contrato: link cancelado nao assina', r ~ 'revogado', r) FROM (SELECT pg_temp.pede('anon','SELECT public.contrato_assinar_por_token(''chave-ficticia-numero-2'',''22222222222'',''Comum Ficticio'')') r) t;
SELECT pg_temp.confere('contrato: cancelado continua sem assinatura', status='enviado' AND assinado_em IS NULL, status) FROM public.contratos_gerados WHERE id='00000000-0000-4000-8000-0000000000d2';
SELECT pg_temp.confere('contrato: link valido abre', r='enviado', r) FROM (SELECT pg_temp.pede('anon','SELECT public.contrato_consultar_por_token(''chave-ficticia-numero-1'')->>''status''') r) t;
SELECT pg_temp.confere('contrato: RH estende o prazo', r='true', r) FROM (SELECT pg_temp.pede('2','SELECT expira_em > now()+interval ''8 days'' FROM public.contrato_estender_expiracao(''00000000-0000-4000-8000-000000000071'',7)') r) t;
SELECT pg_temp.confere('contrato: usuario '||n||' nao estende', r ~ '^erro: (perfil|sem acesso)', r) FROM (SELECT n, pg_temp.pede(n,'SELECT expira_em FROM public.contrato_estender_expiracao(''00000000-0000-4000-8000-000000000071'',7)') r FROM unnest(ARRAY['3','4','5']) n) t;
SELECT pg_temp.confere('contrato: cancelado nao se estende', r ~ 'revogado', r) FROM (SELECT pg_temp.pede('2','SELECT expira_em FROM public.contrato_estender_expiracao(''00000000-0000-4000-8000-000000000072'',7)') r) t;
SELECT pg_temp.confere('contrato: link valido assina', r='true', r) FROM (SELECT pg_temp.pede('anon','SELECT public.contrato_assinar_por_token(''chave-ficticia-numero-1'',''22222222222'',''Comum Ficticio'')->>''success''') r) t;

-- periodo aquisitivo
SELECT pg_temp.confere('periodo aquisitivo: o ano em curso', inicio <= current_date AND fim >= current_date AND fim = (inicio + interval '1 year' - interval '1 day')::date AND to_char(inicio,'MM-DD')='01-01', inicio||' '||fim) FROM public.fn_calculate_periodo_aquisitivo('00000000-0000-4000-8000-0000000000c4');
SELECT pg_temp.confere('periodo aquisitivo: pessoa inexistente nao devolve nada', count(*)=0, count(*)::text) FROM public.fn_calculate_periodo_aquisitivo('00000000-0000-4000-8000-0000000000ff');

-- auditoria: mudar de lugar sem perder
DELETE FROM public.audit_log_unified;
INSERT INTO public.audit_log_unified(id,source_table,source_id,action,payload,occurred_at) SELECT gen_random_uuid(),'teste',gen_random_uuid(),'acao',jsonb_build_object('n',n),now()-make_interval(days=>CASE WHEN n<=7 THEN 400 ELSE 1 END) FROM generate_series(1,10) n;
CREATE TEMP TABLE antes AS SELECT * FROM public.audit_log_unified;
SELECT pg_temp.confere('auditoria: move as antigas em lotes', archived=7 AND purged=0, archived||' '||purged) FROM public.maintenance_archive_old_audit(180,3);
SELECT pg_temp.confere('auditoria: nenhuma linha se perde nem muda', NOT EXISTS (SELECT * FROM antes EXCEPT (SELECT * FROM public.audit_log_unified UNION ALL SELECT * FROM public.audit_log_unified_archive)) AND (SELECT count(*) FROM public.audit_log_unified)=3 AND (SELECT count(*) FROM public.audit_log_unified_archive WHERE source_table='teste')=7);
CREATE FUNCTION pg_temp.recusa() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'arquivo cheio'; END $$;
CREATE TRIGGER trg_teste_recusa BEFORE INSERT ON public.audit_log_unified_archive FOR EACH ROW EXECUTE FUNCTION pg_temp.recusa();
DO $$ BEGIN PERFORM public.maintenance_archive_old_audit(0,3); RAISE NOTICE 'nao falhou'; EXCEPTION WHEN OTHERS THEN NULL; END $$;
SELECT pg_temp.confere('auditoria: se o arquivo recusa, nada sai do lugar', count(*)=3, count(*)::text) FROM public.audit_log_unified;
DROP TRIGGER trg_teste_recusa ON public.audit_log_unified_archive;

-- excluir dependente deixa trilha com a empresa do colaborador
SET LOCAL session_replication_role=replica;
INSERT INTO public.dependentes(id,colaborador_id,nome,parentesco,data_nascimento) VALUES ('00000000-0000-4000-8000-0000000000de','00000000-0000-4000-8000-0000000000c4','Dependente Ficticio','filho','2020-01-01');
SET LOCAL session_replication_role=origin;
DELETE FROM public.dependentes WHERE id='00000000-0000-4000-8000-0000000000de';
SELECT pg_temp.confere('dependente: exclusao fica na trilha com a empresa', count(*)=1, count(*)::text) FROM public.audit_log WHERE tabela='dependentes' AND registro_id::text='00000000-0000-4000-8000-0000000000de' AND empresa_id='00000000-0000-4000-8000-0000000000a1';
