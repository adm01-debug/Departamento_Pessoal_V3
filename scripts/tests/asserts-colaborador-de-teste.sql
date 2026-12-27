-- Provas da 20261228175000 e da 20261228180000, com pessoas ficticias (ensaio-semente.sql). Roda em BEGIN..ROLLBACK.
CREATE FUNCTION pg_temp.confere(nome text, passou boolean, detalhe text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT CASE WHEN passou IS TRUE THEN 'ok: ' || nome ELSE 'FALHOU: ' || nome || ' -> ' || coalesce(detalhe, 'nulo') END $$;
CREATE FUNCTION pg_temp.tenta(comando text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  BEGIN EXECUTE comando INTO r; EXCEPTION WHEN OTHERS THEN RETURN 'erro: ' || SQLERRM; END;
  RETURN coalesce(r, 'feito');
END $$;
-- sem destino ligado o aviso nao entra na fila
INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env) VALUES ('teste.pessoas', 'http://127.0.0.1:1/x', ARRAY['colaborador.criado', 'colaborador.atualizado', 'colaborador.desligado'], 'PROMO_EVENTOS_TESTE');
CREATE TEMP TABLE fora ON COMMIT DROP AS SELECT count(*) n FROM public.colaboradores;
CREATE TEMP TABLE t ON COMMIT DROP AS SELECT public.colaborador_teste_criar('00000000-0000-4000-8000-0000000000a1', ' Vendedor.Teste@exemplo.com ', 'Vendedor', 'Comercial') id;
SELECT set_config('dp.t', id::text, true) IS NOT NULL FROM t;
SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;
SELECT pg_temp.confere('nasce marcado, representante, sem documento', nome_completo = 'TESTE vendedor.teste' AND tipo_contrato::text = 'representante' AND metadata ? 'teste'
  AND num_nonnulls(cpf, pis_pasep, bitrix_id, user_id) = 0 AND salario_base = 0, nome_completo) FROM public.colaboradores WHERE id = current_setting('dp.t')::uuid;
SELECT pg_temp.confere('chamar de novo devolve o mesmo', public.colaborador_teste_criar('00000000-0000-4000-8000-0000000000a1', 'vendedor.teste@exemplo.com', 'Vendedor', 'Comercial') = current_setting('dp.t')::uuid);
SELECT pg_temp.confere('entrou uma pessoa so', (SELECT count(*) FROM public.colaboradores) = n + 1) FROM fora;
SELECT pg_temp.confere('publica colaborador.criado com o e-mail e ativo', count(*) = 1 AND bool_and(x ~ '"email_corporativo": "vendedor.teste@exemplo.com"' AND x ~ '"ativo": true'), string_agg(x, ' | '))
  FROM (SELECT to_jsonb(o)::text x FROM public.outbox o WHERE o.tipo = 'colaborador.criado') y WHERE x ~ current_setting('dp.t');

SELECT pg_temp.confere('fora da folha: a lista e so de empregado', tipo_contrato::text NOT IN ('clt', 'temporario', 'intermitente', 'aprendiz')) FROM public.colaboradores WHERE id = current_setting('dp.t')::uuid;
SELECT pg_temp.confere('fora das pendencias do RH', count(*) = 0) FROM public.vw_colaboradores_situacao_cadastro WHERE colaborador_id = current_setting('dp.t')::uuid;
SELECT pg_temp.confere('nao muda: ' || caso, r ~ '^erro: Colaborador de teste fica', r) FROM (SELECT caso, pg_temp.tenta(format('UPDATE public.colaboradores SET %s WHERE id = %L', troca, current_setting('dp.t'))) r FROM (VALUES
  ('vira CLT', 'tipo_contrato = ''clt'''), ('ganha CPF', 'cpf = ''52998224725'''), ('ganha salario', 'salario_base = 2000'), ('perde o TESTE do nome', 'nome_completo = ''Fulano de Tal'''),
  ('fica ativo', 'status = ''ativo'''), ('vira completo', 'cadastro_incompleto = false'), ('ganha codigo do Bitrix', 'bitrix_id = ''999'''),
  ('e-mail de outra pessoa', 'email_corporativo = ''gerente@exemplo.com'''), ('sem e-mail', 'email_corporativo = NULL'), ('teste so depois do @', 'email_corporativo = ''gerente@teste.com'''),
  ('teste dentro de outra palavra', 'email_corporativo = ''contestes@exemplo.com'''), ('e-mail comum', 'email = ''gerente@exemplo.com'''), ('e-mail pessoal', 'email_pessoal = ''gerente@exemplo.com'''),
  ('telefone', 'telefone = ''6400000000'''), ('celular', 'celular = ''64900000000'''), ('WhatsApp', 'whatsapp = ''64900000000'''),
  ('ganha login', 'user_id = ''00000000-0000-4000-8000-000000000001'''), ('volta para as pendencias', 'metadata = metadata - ''arquivado''')) v(caso, troca)) z;
SELECT pg_temp.confere('a marca nao sai', r ~ 'marca de teste', r) FROM (SELECT pg_temp.tenta(format('UPDATE public.colaboradores SET metadata = ''{}'' WHERE id = %L', current_setting('dp.t'))) r) z;
SELECT pg_temp.confere('a marca nao entra em pessoa de verdade', r ~ 'marca de teste', r) FROM (SELECT pg_temp.tenta('UPDATE public.colaboradores SET metadata = ''{"teste":true}'' WHERE id = ''00000000-0000-4000-8000-0000000000c4''') r) z;
SELECT pg_temp.confere('nunca se apaga', r ~ 'nunca apagado', r) FROM (SELECT pg_temp.tenta(format('DELETE FROM public.colaboradores WHERE id = %L', current_setting('dp.t'))) r) z;

SELECT pg_temp.confere('desliga', public.colaborador_teste_situacao(current_setting('dp.t')::uuid, false) = 'desligado');
SELECT pg_temp.confere('publica colaborador.desligado', count(*) = 1) FROM public.outbox o WHERE o.tipo = 'colaborador.desligado' AND to_jsonb(o)::text ~ current_setting('dp.t');
SELECT pg_temp.confere('volta', public.colaborador_teste_situacao(current_setting('dp.t')::uuid, true) = 'pendente');
SELECT pg_temp.confere('publica colaborador.atualizado com ativo', count(*) >= 1) FROM public.outbox o WHERE o.tipo = 'colaborador.atualizado' AND to_jsonb(o)::text ~ current_setting('dp.t') AND to_jsonb(o)::text ~ '"ativo": true';
SELECT pg_temp.confere('desliga de novo e publica de novo', public.colaborador_teste_situacao(current_setting('dp.t')::uuid, false) = 'desligado');
SELECT pg_temp.confere('segundo desligamento no mesmo dia sai', count(*) = 2, count(*)::text) FROM public.outbox o WHERE o.tipo = 'colaborador.desligado' AND to_jsonb(o)::text ~ current_setting('dp.t');
SELECT pg_temp.confere('pessoa de verdade nao muda por aqui', r ~ 'Não é um colaborador de teste', r) FROM (SELECT pg_temp.tenta('SELECT public.colaborador_teste_situacao(''00000000-0000-4000-8000-0000000000c4'', false)') r) z;
SELECT pg_temp.confere('e-mail de pessoa cadastrada e recusado', r ~ 'pessoa cadastrada', r) FROM (SELECT set_config('dp.x', (SELECT 'x') , true), pg_temp.tenta('WITH u AS (UPDATE public.colaboradores SET email_corporativo = ''gente@exemplo.com'' WHERE id = ''00000000-0000-4000-8000-0000000000c4'' RETURNING 1) SELECT count(*) FROM u') a) q,
  LATERAL (SELECT pg_temp.tenta('SELECT public.colaborador_teste_criar(''00000000-0000-4000-8000-0000000000a1'', ''Gente@exemplo.com'', ''Vendedor'', ''Comercial'')') r WHERE q.a IS NOT NULL) z;
SELECT pg_temp.confere('e-mail sem a palavra teste nao cria', r ~ '^erro: Colaborador de teste fica', r) FROM (SELECT pg_temp.tenta('SELECT public.colaborador_teste_criar(''00000000-0000-4000-8000-0000000000a1'', ''administrador@exemplo.com'', ''Vendedor'', ''Comercial'')') r) z;
SELECT pg_temp.confere('falta dado: ' || caso, r ~ '^erro: Informe', r) FROM (SELECT caso, pg_temp.tenta(format('SELECT public.colaborador_teste_criar(''00000000-0000-4000-8000-0000000000a1'', %L, %L, %L)', e, c, d)) r
  FROM (VALUES ('e-mail', ' ', 'Vendedor', 'Comercial'), ('cargo', 'a@exemplo.com', NULL, 'Comercial'), ('departamento', 'a@exemplo.com', 'Vendedor', '')) v(caso, e, c, d)) z;

-- quem usa o sistema nao cria nem mexe, nem pelo cadastro comum
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true) IS NOT NULL;
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('administrador na tela nao chama a funcao', r ~ 'permission denied', r) FROM (SELECT pg_temp.tenta('SELECT public.colaborador_teste_criar(''00000000-0000-4000-8000-0000000000a1'', ''b@exemplo.com'', ''Vendedor'', ''Comercial'')') r) z;
SELECT pg_temp.confere('nem insere com a marca', r ~ 'só nasce', r) FROM (SELECT pg_temp.tenta('INSERT INTO public.colaboradores (empresa_id, nome_completo, cargo, departamento, salario_base, tipo_contrato, status, cadastro_incompleto, metadata) VALUES (''00000000-0000-4000-8000-0000000000a1'', ''TESTE x'', ''Vendedor'', ''Comercial'', 0, ''representante'', ''pendente'', true, ''{"teste":true,"arquivado":"x"}'')') r) z;
RESET ROLE;
