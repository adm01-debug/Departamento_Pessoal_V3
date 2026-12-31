-- Desfaz 20261228100000_estrutura_por_cargo.sql: a estrutura por cargo volta ao que era antes
-- (substituto era campo livre no cargo, sem lista, sem comissao e sem de/para de departamento).
--
-- O QUE PERDE: a lista de substitutos por cargo (cargos_substitutos), os destinos de comissao por
-- vendedor (comissao_destinos), o de/para de departamento da carga (departamentos_de_para), a
-- escolha do chefe responsavel pelo cargo e o "representante nao e CLT". Telas dessas funcoes
-- passam a falhar com "function does not exist".
--
-- O QUE NAO TOCA: AS TRES TABELAS NOVAS FICAM, COM AS LINHAS QUE O RH JA GRAVOU:
-- cargos_substitutos, comissao_destinos e departamentos_de_para. Nenhuma linha e apagada. Elas
-- so deixam de ser lidas pelo sistema. As colunas novas (colaboradores.empregador_id,
-- cargos.tipo_contrato_padrao/substituicao, departamentos.cargo_chefe_id/uf/cidade/expediente_*)
-- tambem FICAM, com o que ja foi preenchido; so deixam de ser escritas.
--
-- fn_colaborador_conclui_cadastro volta ao corpo da main, byte a byte (20261227090000).
CREATE OR REPLACE FUNCTION public.fn_colaborador_conclui_cadastro()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
  -- Registro de exemplo arquivado nunca volta a ficar completo.
  IF NEW.cadastro_incompleto AND NOT COALESCE(NEW.metadata, '{}'::jsonb) ? 'arquivado'
     AND NEW.cpf IS NOT NULL AND NEW.nome_mae IS NOT NULL
     AND NEW.data_admissao IS NOT NULL AND NEW.tipo_contrato IS NOT NULL AND NEW.salario_base > 0 THEN
    NEW.cadastro_incompleto := false;
    -- Quem veio da carga ja trabalha: completo e ainda pendente, assume a situacao informada nela.
    IF NEW.status = 'pendente' AND OLD.status = 'pendente'
       AND NEW.metadata ->> 'situacao_na_carga' IN ('ativo', 'ferias', 'afastado') THEN
      NEW.status := (NEW.metadata ->> 'situacao_na_carga')::public.status_colaborador;
    END IF;
  END IF;
  RETURN NEW;
END
$fn$;
-- O gatilho e instalado nas 7 tabelas que guardam salario; todas precisam sair antes da funcao.
DO $fora_clt$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['colaboradores', 'batidas_ponto', 'solicitacoes_ajuste_ponto', 'ferias',
                           'ferias_programacao', 'ferias_solicitacoes', 'eventos_variaveis', 'banco_horas'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_representante_fora_da_clt ON public.%I', t);
  END LOOP;
END $fora_clt$;
DROP TRIGGER IF EXISTS trg_chefia_acompanha_cargo ON public.departamentos;
DROP TRIGGER IF EXISTS trg_chefia_acompanha_cargo ON public.colaboradores;
DROP TRIGGER IF EXISTS trg_comissao_destinos_autor ON public.comissao_destinos;
DROP TRIGGER IF EXISTS trg_cargos_substitutos_mesma_empresa ON public.cargos_substitutos;
DROP FUNCTION IF EXISTS public.estrutura_carregar(uuid, jsonb, boolean);
DROP FUNCTION IF EXISTS public.fn_responsavel_pelo_cargo(uuid[]);
DROP FUNCTION IF EXISTS public.fn_chefia_acompanha_cargo();
DROP FUNCTION IF EXISTS public.definir_substitutos_do_cargo(uuid, uuid[], boolean);
DROP FUNCTION IF EXISTS public.quem_substitui(uuid, date);
DROP FUNCTION IF EXISTS public.fn_comissao_destinos_autor();
DROP FUNCTION IF EXISTS public.fn_cargos_substitutos_mesma_empresa();
DROP FUNCTION IF EXISTS public.fn_representante_fora_da_clt();
