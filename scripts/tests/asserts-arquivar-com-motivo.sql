-- Provas do arquivamento com motivo, com dados ficticios da ensaio-semente.sql. Roda em BEGIN..ROLLBACK.
-- Pede a 20261226230000 (trilha) e a 20261229110000 (motivo).
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.recusa(cmd text, trecho text, msg text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE cmd; RAISE EXCEPTION 'nao recusou'; EXCEPTION WHEN OTHERS THEN
  IF strpos(SQLERRM, trecho) > 0 THEN RETURN 'ok: ' || msg; END IF; RAISE EXCEPTION 'FALHOU: % (%)', msg, SQLERRM; END $$;
SET LOCAL session_replication_role = replica;
INSERT INTO competencias_config(id, empresa_id, nome) VALUES (pg_temp.u('501'), pg_temp.u('a1'), 'Competencia 1'), (pg_temp.u('502'), pg_temp.u('a1'), 'Competencia 2');
INSERT INTO clinicas_partners(id, empresa_id, razao_social, cnpj) VALUES (pg_temp.u('503'), pg_temp.u('a1'), 'Clinica', 'x');
INSERT INTO clinicas_partners_servicos(id, clinica_id, tipo_exame) VALUES (pg_temp.u('504'), pg_temp.u('503'), 'x'), (pg_temp.u('505'), pg_temp.u('503'), 'y');
INSERT INTO clinicas_partners_horarios(id, clinica_id, dia_semana, hora_abertura, hora_fechamento) VALUES (pg_temp.u('506'), pg_temp.u('503'), 1, '08:00', '12:00');
INSERT INTO periodos_aquisitivos(id, empresa_id, colaborador_id, data_inicio, data_fim, dias_direito, numero_periodo) VALUES (pg_temp.u('507'), pg_temp.u('a1'), pg_temp.u('c4'), '2025-12-01', '2026-11-30', 30, 1);
INSERT INTO documentos(id, empresa_id, colaborador_id, nome, tipo, validado) VALUES (pg_temp.u('508'), pg_temp.u('a1'), pg_temp.u('c4'), 'Documento', 'x', true);
INSERT INTO premiacoes_campanhas(id, empresa_id, nome, data_inicio, data_fim, status) VALUES (pg_temp.u('509'), pg_temp.u('a1'), 'Rascunho', '2026-12-01', '2026-12-31', 'rascunho'), (pg_temp.u('510'), pg_temp.u('a1'), 'Ativa', '2026-12-01', '2026-12-31', 'ativa');
INSERT INTO premiacoes_regras(id, campanha_id, titulo, tipo_calculo) VALUES (pg_temp.u('511'), pg_temp.u('509'), 'Regra', 'fixo');
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.recusa(format('SELECT arquivar_registro(%L, %L, ''motivo valido'')', t, pg_temp.u(i)), 'sem permissão', 'nao arquiva ' || t)
  FROM (VALUES ('competencias_config', '501'), ('clinicas_partners_servicos', '504'), ('clinicas_partners_horarios', '506'), ('periodos_aquisitivos', '507'), ('documentos', '508')) x(t, i);

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.recusa(format('SELECT arquivar_registro(%L, %L, ''motivo valido'')', t, pg_temp.u(i)), 'sem permissão', 'nao arquiva ' || t || ' desta empresa')
  FROM (VALUES ('competencias_config', '501'), ('periodos_aquisitivos', '507'), ('documentos', '508')) x(t, i);

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.recusa($$SELECT arquivar_registro('periodos_aquisitivos', pg_temp.u('507'), 'motivo valido')$$, 'sem permissão', 'nao arquiva periodo de ferias');
SELECT arquivar_registro('competencias_config', pg_temp.u('502'), 'repetida no catalogo');
SELECT pg_temp.espera((SELECT count(*) = 1 FROM competencias_config), 'arquiva competencia');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.recusa(format('DELETE FROM %I WHERE id = %L', t, pg_temp.u(i)), 'Informe o motivo', 'sem motivo nao sai: ' || t)
  FROM (VALUES ('competencias_config', '501'), ('clinicas_partners_servicos', '504'), ('clinicas_partners_horarios', '506'), ('periodos_aquisitivos', '507'), ('documentos', '508')) x(t, i);
SELECT pg_temp.recusa($$SELECT arquivar_registro('competencias_config', pg_temp.u('501'), '  abc ')$$, 'Informe o motivo', 'motivo curto nao serve');
SELECT pg_temp.recusa($$SELECT arquivar_registro('colaboradores', pg_temp.u('c4'), 'motivo valido')$$, 'não é arquivado por aqui', 'colaborador nao sai por aqui');
SELECT pg_temp.recusa($$SELECT arquivar_registro('premiacoes_campanhas', pg_temp.u('510'), 'motivo valido')$$, 'rascunho', 'campanha ativa nao sai');
SELECT arquivar_registro(t, pg_temp.u(i), 'motivo de ' || t)
  FROM (VALUES ('competencias_config', '501'), ('clinicas_partners_servicos', '504'), ('clinicas_partners_horarios', '506'), ('periodos_aquisitivos', '507'), ('documentos', '508'), ('premiacoes_campanhas', '509')) x(t, i);
SELECT pg_temp.espera(NOT EXISTS (SELECT 1 FROM competencias_config) AND NOT EXISTS (SELECT 1 FROM clinicas_partners_horarios) AND NOT EXISTS (SELECT 1 FROM periodos_aquisitivos)
  AND NOT EXISTS (SELECT 1 FROM documentos) AND (SELECT count(*) = 1 FROM premiacoes_campanhas), 'arquiva os seis cadastros');
SELECT pg_temp.espera((SELECT count(*) = 6 AND bool_and(motivo = 'motivo de ' || tabela) FROM listar_registros_excluidos(pg_temp.u('a1')) WHERE registro_id <> pg_temp.u('502')::text AND NOT em_cascata), 'a lista mostra cada um com o motivo');
SELECT pg_temp.recusa($$DELETE FROM clinicas_partners_servicos WHERE id = pg_temp.u('505')$$, 'Informe o motivo', 'o motivo de um nao vale para o seguinte');
SELECT pg_temp.espera(restaurar_registro_excluido((SELECT id FROM listar_registros_excluidos(pg_temp.u('a1')) WHERE registro_id = pg_temp.u('507')::text)) = 1, 'restaura o periodo');
SELECT pg_temp.espera((SELECT dias_direito = 30 AND colaborador_id = pg_temp.u('c4') FROM periodos_aquisitivos WHERE id = pg_temp.u('507')), 'o periodo volta como estava');
SELECT pg_temp.espera(NOT EXISTS (SELECT 1 FROM premiacoes_regras), 'a regra saiu com a campanha');
SELECT pg_temp.espera(restaurar_registro_excluido((SELECT id FROM listar_registros_excluidos(pg_temp.u('a1')) WHERE registro_id = pg_temp.u('509')::text)) = 2, 'RH restaura a campanha com a regra');
SELECT pg_temp.espera((SELECT campanha_id = pg_temp.u('509') AND titulo = 'Regra' FROM premiacoes_regras WHERE id = pg_temp.u('511')), 'a regra volta como estava');
SELECT restaurar_registro_excluido(id) FROM listar_registros_excluidos(pg_temp.u('a1')) WHERE registro_id IN (pg_temp.u('504')::text, pg_temp.u('506')::text);
DELETE FROM clinicas_partners WHERE id = pg_temp.u('503');
SELECT pg_temp.espera(NOT EXISTS (SELECT 1 FROM clinicas_partners_servicos), 'excluir a clinica leva os servicos, sem pedir motivo de cada um');
SELECT pg_temp.espera(restaurar_registro_excluido((SELECT id FROM listar_registros_excluidos(pg_temp.u('a1')) WHERE registro_id = pg_temp.u('503')::text)) = 4, 'RH restaura a clinica com dois servicos e um horario');
SELECT pg_temp.espera((SELECT count(*) = 2 FROM clinicas_partners_servicos) AND (SELECT count(*) = 1 FROM clinicas_partners_horarios), 'servicos e horario voltam');
RESET ROLE;
SELECT pg_temp.espera((SELECT excluido_por = pg_temp.u('2') AND motivo = 'motivo de documentos' AND dados ->> 'nome' = 'Documento' FROM registros_excluidos WHERE registro_id = pg_temp.u('508')::text)
  AND (SELECT motivo IS NULL FROM registros_excluidos WHERE registro_id = pg_temp.u('505')::text), 'a trilha guarda quem, o motivo e a linha');
