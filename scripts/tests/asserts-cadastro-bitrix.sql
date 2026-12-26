CREATE FUNCTION public.espera(ok boolean, msg text) RETURNS void LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'falhou: %', msg; END IF; END $$;
GRANT EXECUTE ON FUNCTION public.espera(boolean, text) TO authenticated;

SET ROLE authenticated;
SET t.papel = 'comum';
SELECT espera((SELECT count(*) FROM folhas_pagamento) + (SELECT count(*) FROM itens_folha)
  + (SELECT count(*) FROM registros_ponto) + (SELECT count(*) FROM banco_horas) = 0, 'comum nao ve folha nem ponto alheio');
DELETE FROM itens_folha; UPDATE banco_horas SET empresa_id = empresa_id;
SET t.uid = '00000000-0000-0000-0000-0000000000c1';
SELECT espera((SELECT count(*) FROM itens_folha) = 1 AND (SELECT count(*) FROM registros_ponto) = 1, 've o proprio');
SET t.uid = '';
SET t.papel = 'gestor';
SELECT espera((SELECT count(*) FROM registros_ponto) = 1 AND (SELECT count(*) FROM folhas_pagamento) = 0, 'gestor: ponto sim, folha nao');
SET t.papel = 'rh';
SELECT espera((SELECT count(*) FROM folhas_pagamento) = 1 AND (SELECT count(*) FROM itens_folha) = 1, 'rh ve a folha');
RESET ROLE;

CREATE TABLE public.linhas AS SELECT '[
 {"bitrix_id":"1","nome":"Pessoa Um","ativo":true,"email":"um@teste.invalid","celular":"000"},
 {"bitrix_id":"2","nome":"Pessoa Dois","ativo":false,"email":"um@teste.invalid"},
 {"bitrix_id":"3","nome":"ab","ativo":true}]'::jsonb AS j;
SELECT espera(fn_importar_colaboradores_bitrix('00000000-0000-0000-0000-0000000000e1', (SELECT j FROM linhas),
  ARRAY['00000000-0000-0000-0000-0000000000a9']::uuid[]) = '{"novos":2,"atualizados":0,"ignorados":1,"arquivados":1}', 'primeira carga');
SELECT espera(fn_importar_colaboradores_bitrix('00000000-0000-0000-0000-0000000000e1', (SELECT j FROM linhas),
  ARRAY['00000000-0000-0000-0000-0000000000a9']::uuid[]) = '{"novos":0,"atualizados":2,"ignorados":1,"arquivados":0}', 'repetir nao duplica');
SELECT espera((SELECT status = 'pendente' AND cadastro_incompleto FROM colaboradores WHERE bitrix_id = '1'), 'ativo entra pendente');
SELECT espera((SELECT status = 'desligado' AND email IS NULL FROM colaboradores WHERE bitrix_id = '2'), 'inativo entra desligado');
SELECT espera((SELECT (colaborador_contrato(c) ->> 'ativo')::boolean FROM colaboradores c WHERE bitrix_id = '1'), 'pendente incompleto sai ativo no recorte');
SELECT espera((SELECT NOT (colaborador_contrato(c) ->> 'ativo')::boolean FROM colaboradores c WHERE bitrix_id = '2'), 'desligado sai inativo no recorte');

DO $$ BEGIN
  UPDATE colaboradores SET status = 'ativo' WHERE bitrix_id = '1';
  RAISE EXCEPTION 'falhou: ativou cadastro incompleto';
EXCEPTION WHEN check_violation THEN NULL; END $$;
UPDATE colaboradores SET cpf = '11111111111', nome_mae = 'M', data_admissao = '2024-01-01', salario_base = 1, status = 'ativo'
 WHERE bitrix_id = '1';
SELECT espera((SELECT NOT cadastro_incompleto AND status = 'ativo' FROM colaboradores WHERE bitrix_id = '1'), 'completo pode ativar');
