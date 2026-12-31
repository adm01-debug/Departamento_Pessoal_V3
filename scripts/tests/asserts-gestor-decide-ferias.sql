-- Provas da primeira etapa das ferias pelo gestor, com dados ficticios da ensaio-semente.sql. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.recusa(_sql text, _estado text, _msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE _sql; RAISE EXCEPTION 'FALHOU: % (passou)', _msg USING ERRCODE = 'P0099';
     EXCEPTION WHEN SQLSTATE 'P0099' THEN RAISE; WHEN OTHERS THEN
       IF SQLSTATE <> _estado THEN RAISE EXCEPTION 'FALHOU: % (% %)', _msg, SQLSTATE, SQLERRM; END IF; RETURN 'ok: ' || _msg; END $$;

SET LOCAL session_replication_role = replica;
UPDATE colaboradores SET supervisor_id = pg_temp.u('c3') WHERE id = pg_temp.u('c4');
UPDATE colaboradores SET supervisor_id = NULL WHERE id = pg_temp.u('c9');
-- outro gestor da mesma empresa, sem ninguem na equipe
INSERT INTO auth.users(id, email) VALUES (pg_temp.u('7'), 'gestor2@teste.invalid');
INSERT INTO user_roles(user_id, role) VALUES (pg_temp.u('7'), 'gestor');
INSERT INTO user_empresas(user_id, empresa_id) VALUES (pg_temp.u('7'), pg_temp.u('a1'));
INSERT INTO periodos_aquisitivos(id, empresa_id, colaborador_id, numero_periodo, data_inicio, data_fim, dias_direito, dias_descontados, status)
VALUES (pg_temp.u('ff'), pg_temp.u('a1'), pg_temp.u('c4'), 1, '2026-01-01', '2026-12-31', 30, 0, 'em_aquisicao'), (pg_temp.u('fe'), pg_temp.u('a1'), pg_temp.u('c9'), 1, '2026-01-01', '2026-12-31', 30, 0, 'em_aquisicao');
INSERT INTO ferias(id, empresa_id, colaborador_id, periodo_aquisitivo_id, data_inicio, data_fim, dias_gozo, dias_abono, salario_base, valor_ferias, valor_terco, valor_total, valor_liquido, status, cancelado, aprovado_gestor)
SELECT pg_temp.u(i), pg_temp.u('a1'), pg_temp.u(p), pg_temp.u(a), d, d + n - 1, n, 0, 98765.43, 98765.43, 1, 1, 1, s, c, g
  FROM (VALUES ('701', 'c4', 'ff', '2027-03-01'::date, 14, 'solicitada', false, false), ('702', 'c4', 'ff', '2027-06-01', 6, 'solicitada', false, false),
               ('703', 'c4', 'ff', '2027-08-02', 10, 'solicitada', true, false), ('704', 'c4', 'ff', '2027-09-01', 10, 'rejeitada', false, false),
               ('705', 'c9', 'fe', '2027-03-01', 20, 'solicitada', false, false)) x(i, p, a, d, n, s, c, g);
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor da pessoa';
SELECT pg_temp.espera((SELECT array_agg(nome_completo || ' ' || data_inicio || ' ' || dias || ' ' || saldo_basta ORDER BY data_inicio)
  = ARRAY['Comum Ficticio 2027-03-01 14 true', 'Comum Ficticio 2027-06-01 6 true'] FROM ferias_para_o_gestor_decidir()), 've os pedidos da equipe e se o saldo cobre');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias_para_o_gestor_decidir() x WHERE x::text ~ '98765'), 'nao ve valor');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias), 'continua sem ler a tabela');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('705'), true)$q$, '42501', 'nao decide por quem nao responde a ele');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('999'), true)$q$, '42501', 'pedido inexistente da a mesma resposta');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('702'), false)$q$, '22023', 'recusa sem motivo nao passa');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('702'), false, '   curto    ')$q$, '22023', 'motivo curto com espacos nao passa');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('702'), false, repeat('x', 501))$q$, '22023', 'motivo longo demais nao passa');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('702'), null)$q$, '22023', 'decisao vazia nao passa');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('703'), true)$q$, '22023', 'pedido cancelado nao se decide');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('704'), true)$q$, '22023', 'pedido rejeitado nao se decide');
SELECT decidir_ferias_da_equipe(pg_temp.u('701'), true);
SELECT decidir_ferias_da_equipe(pg_temp.u('702'), false, 'Semana do inventario da loja');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('701'), false, 'mudei de ideia agora')$q$, '22023', 'nao decide duas vezes');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias_para_o_gestor_decidir()), 'o que foi decidido sai da lista');
SELECT pg_temp.recusa($q$INSERT INTO ferias_aprovacoes_log(ferias_id, nivel, status) VALUES (pg_temp.u('701'), 'rh', 'aprovado')$q$, '42501', 'nao escreve direto no historico');
SELECT pg_temp.espera((SELECT count(*) = 2 AND bool_and(aprovador_id = auth.uid()) FROM ferias_aprovacoes_log), 'le no historico so o que ele decidiu');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000007","role":"authenticated"}';
SELECT 'papel: gestor de outra equipe';
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias_para_o_gestor_decidir()), 'nao ve pedido da outra equipe');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('705'), true)$q$, '42501', 'nao decide');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias_aprovacoes_log), 'nao le o motivo que o outro gestor escreveu');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: a propria pessoa';
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('701'), true)$q$, '42501', 'nao decide as proprias ferias');
SELECT pg_temp.espera((SELECT count(*) = 1 AND bool_and(mensagem LIKE '%Semana do inventario da loja%') FROM notificacoes WHERE entidade_id = pg_temp.u('702')), 'recebe o motivo da recusa');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.espera((SELECT count(*) = 1 FROM notificacoes WHERE entidade_id = pg_temp.u('701') AND titulo = 'Férias esperando o RH'), 'e avisado do que o gestor aprovou');
SELECT pg_temp.espera((SELECT aprovado_gestor AND aprovado_gestor_por = pg_temp.u('3') AND status = 'solicitada' AND NOT COALESCE(aprovado_rh, false) FROM ferias WHERE id = pg_temp.u('701')), 'aprovacao fica no nome do gestor e a segunda etapa segue aberta');
SELECT pg_temp.espera((SELECT status = 'rejeitada' AND NOT aprovado_gestor AND status_aprovacao_gestor = 'rejeitado' FROM ferias WHERE id = pg_temp.u('702')), 'recusa encerra o pedido');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias_para_o_gestor_decidir()), 'a lista do gestor nao abre para o RH');
UPDATE ferias SET aprovado_gestor = true, aprovado_gestor_por = pg_temp.u('2'), aprovado_gestor_em = now(), status_aprovacao_gestor = 'aprovado' WHERE id = pg_temp.u('705');
UPDATE ferias SET aprovado_rh = true, aprovado_rh_por = pg_temp.u('2'), aprovado_rh_em = now(), status_aprovacao_rh = 'aprovado' WHERE id = pg_temp.u('705');
UPDATE ferias SET observacoes = 'nada a ver com decisao' WHERE id = pg_temp.u('705');
SELECT pg_temp.espera((SELECT array_agg(nivel || ' ' || status || ' ' || COALESCE(observacao, '-') ORDER BY nivel) = ARRAY['gestor aprovado Primeira etapa feita pelo RH, no lugar do gestor.', 'rh aprovado -']
  FROM ferias_aprovacoes_log WHERE ferias_id = pg_temp.u('705') AND aprovador_id = pg_temp.u('2')), 'sem gestor, o RH faz as duas e o historico diz que foi o RH');
SELECT pg_temp.espera((SELECT array_agg(nivel || ' ' || status || ' ' || COALESCE(observacao, '-') ORDER BY status) = ARRAY['gestor aprovado -', 'gestor rejeitado Semana do inventario da loja']
  FROM ferias_aprovacoes_log WHERE ferias_id IN (pg_temp.u('701'), pg_temp.u('702'))), 'a decisao do gestor entra uma vez so');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias_para_o_gestor_decidir()) AND (SELECT count(*) = 0 FROM ferias_aprovacoes_log), 'nada desta empresa, nem o historico');
SELECT pg_temp.recusa($q$SELECT decidir_ferias_da_equipe(pg_temp.u('705'), true)$q$, '42501', 'nao decide');

RESET ROLE;
SET LOCAL session_replication_role = replica;
UPDATE ferias SET cancelado = true WHERE id IN (pg_temp.u('701'), pg_temp.u('702'));
INSERT INTO ferias(id, empresa_id, colaborador_id, periodo_aquisitivo_id, data_inicio, data_fim, dias_gozo, dias_abono, salario_base, valor_ferias, valor_terco, valor_total, valor_liquido, status)
VALUES (pg_temp.u('706'), pg_temp.u('a1'), pg_temp.u('c4'), pg_temp.u('ff'), '2027-10-01', '2027-10-20', 20, 10, 1, 1, 1, 1, 1, 'solicitada');
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor da pessoa, pedido com venda de 10 dias';
SELECT pg_temp.espera((SELECT count(*) = 1 AND bool_and(saldo_basta AND dias = 20) FROM ferias_para_o_gestor_decidir()), 'saldo cobre, sem numero que denuncie a venda');
RESET ROLE;
UPDATE periodos_aquisitivos SET dias_direito = 29 WHERE id = pg_temp.u('ff');
SET LOCAL ROLE authenticated;
SELECT pg_temp.espera((SELECT NOT saldo_basta FROM ferias_para_o_gestor_decidir()), 'saldo nao cobre');
RESET ROLE;
UPDATE ferias SET cancelado = false, aprovado_gestor = false WHERE id = pg_temp.u('701');
UPDATE colaboradores SET status = 'desligado' WHERE id = pg_temp.u('c3');
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor desligado';
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias_para_o_gestor_decidir()), 'gestor desligado nao ve nem decide');
RESET ROLE; SET LOCAL ROLE anon;
SELECT pg_temp.recusa($q$SELECT * FROM public.ferias_para_o_gestor_decidir()$q$, '42501', 'visitante nao chama a lista');
SELECT pg_temp.recusa($q$SELECT public.decidir_ferias_da_equipe(null, true)$q$, '42501', 'visitante nao decide');
RESET ROLE;
