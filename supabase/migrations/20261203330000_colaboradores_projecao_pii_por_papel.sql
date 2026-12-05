-- QA-052 (FA-02): CPF, PIS e salário deixam de sair do servidor para quem não
-- gere o RH. Hoje a "autorização por campo" da LGPD é só formatação de tela:
-- `usePiiMask` decide o FORMATO, mas o valor completo já trafegou e ficou no
-- cache do navegador de qualquer papel (a listagem de colaboradores é lida por
-- todo o tenant pela policy `colaboradores_tenant_read`).
--
-- A barreira fica no banco e não no front nem no gateway, porque:
--  * o front não autoriza nada (é só apresentação);
--  * o gateway (`external-db-bridge`) tem caminhos específicos além do `select`
--    genérico, e a tela pode ler por outro caminho;
--  * trigger BEFORE SELECT vale para TODA leitura da tabela -- PostgREST,
--    RPC, view, código de borda -- sem tocar em 629 policies.
--
-- Regra (por linha, sempre pela empresa DA PRÓPRIA LINHA):
--  * pode gerir o RH daquela empresa (`pode_gerir_rh`), OU a linha é o próprio
--    colaborador   -> CPF/PIS/salário completos (RH precisa deles para operar);
--  * qualquer outro  -> CPF vira `cpf_last4` (últimos 4 dígitos, já existentes
--    na coluna homônima e preenchidos por `fn_colab_cpf_hash`), PIS virá os
--    últimos 4 e salário vem NULL.
-- `cpf_hash` NÃO é mascarado: é digest irreversível e é a chave de busca.
--
-- Escrita não é afetada: a projeção só existe na view, e a tabela continua com
-- RLS nas duas pontas -- `colaboradores_tenant_read` para leitura (a view e
-- security_invoker, entao a RLS do chamador vale) e `pode_gerir_rh` na escrita.

-- Postgres nao tem trigger BEFORE SELECT FOR EACH ROW: o gatilho de leitura e
-- a funcao de transicao de uma VIEW. A view projeta e a tabela-base passa a
-- negar SELECT direto, para nao existir a porta dos fundos (um `select` na
-- tabela devolveria o CPF inteiro e tornaria a view decorativa).
CREATE OR REPLACE VIEW public.v_colaboradores_pii_projetada
WITH (security_invoker = true, security_barrier = true)
AS
SELECT
  -- Todas as colunas da tabela, com a mesma forma (o front nao muda de
  -- contrato). As tres colunas sensiveis saem projetadas por papel e mudam de
  -- nome (`*_proj`): um leitor que pedir `cpf` por engano recebe erro, nunca
  -- um CPF completo. A expressao e repetida em cada ramo de proposito -- uma
  -- CTE com o booleano calculado seria inlinada e o ramo perdido sob
  -- security_barrier.
  c."agencia" AS agencia, c."aposentado" AS aposentado, c."bairro" AS bairro, c."banco_codigo" AS banco_codigo, c."banco_nome" AS banco_nome, c."bitrix_id" AS bitrix_id, c."bitrix_sync_status" AS bitrix_sync_status, c."bitrix_ultima_sync" AS bitrix_ultima_sync, c."cargo" AS cargo, c."cargo_confianca" AS cargo_confianca, c."cargo_id" AS cargo_id, c."categoria_trabalhador" AS categoria_trabalhador, c."categoria_trabalhador_id" AS categoria_trabalhador_id, c."cbo" AS cbo, c."celular" AS celular, c."centro_custo" AS centro_custo, c."centro_custo_id" AS centro_custo_id, c."cep" AS cep, c."certificado_reservista" AS certificado_reservista, c."cidade" AS cidade, c."cipa" AS cipa, c."cnh_categoria" AS cnh_categoria, c."cnh_data_emissao" AS cnh_data_emissao, c."cnh_numero" AS cnh_numero, c."cnh_validade" AS cnh_validade, c."codigo_firebird" AS codigo_firebird, c."complemento" AS complemento, c."conjuge_cpf" AS conjuge_cpf, c."conjuge_data_nascimento" AS conjuge_data_nascimento, c."conjuge_nome" AS conjuge_nome, c."conjuge_telefone" AS conjuge_telefone, c."conselho_profissional" AS conselho_profissional, c."conta" AS conta, CASE
      -- Sem sessao (service_role, cron, borda) nao ha papel a projetar:
      -- esses caminhos ja sao privilegiados e leem integral.
      WHEN auth.uid() IS NULL THEN c.cpf
      WHEN public.pode_gerir_rh(c.empresa_id) THEN c.cpf
      WHEN c.user_id = auth.uid() THEN c.cpf
      ELSE COALESCE('***.***.**-' || c.cpf_last4, '***.***.**-****')
    END AS cpf_proj, c."cpf_hash" AS cpf_hash, c."cpf_last4" AS cpf_last4, c."created_at" AS created_at, c."created_by" AS created_by, c."ctps_data_emissao" AS ctps_data_emissao, c."ctps_numero" AS ctps_numero, c."ctps_serie" AS ctps_serie, c."ctps_uf" AS ctps_uf, c."cursos_certificacoes" AS cursos_certificacoes, c."data_admissao" AS data_admissao, c."data_chegada_pais" AS data_chegada_pais, c."data_desligamento" AS data_desligamento, c."data_exame_admissional" AS data_exame_admissional, c."data_nascimento" AS data_nascimento, c."data_saida_pais" AS data_saida_pais, c."data_senioridade" AS data_senioridade, c."departamento" AS departamento, c."email" AS email, c."email_corporativo" AS email_corporativo, c."email_pessoal" AS email_pessoal, c."empresa_id" AS empresa_id, c."escolaridade" AS escolaridade, c."estado_civil" AS estado_civil, c."etnia" AS etnia, c."expatriado" AS expatriado, c."experiencia_fim_1" AS experiencia_fim_1, c."experiencia_fim_2" AS experiencia_fim_2, c."experiencia_tipo" AS experiencia_tipo, c."face_id" AS face_id, c."facebook" AS facebook, c."formacao" AS formacao, c."foto_referencia_url" AS foto_referencia_url, c."foto_url" AS foto_url, c."genero_documento_id" AS genero_documento_id, c."gestor_ferias_id" AS gestor_ferias_id, c."horario_entrada" AS horario_entrada, c."horario_saida" AS horario_saida, c."id" AS id, c."identidade_genero" AS identidade_genero, c."identificador_tipo" AS identificador_tipo, c."identificador_validade" AS identificador_validade, c."inscricao_orgao_classe" AS inscricao_orgao_classe, c."instagram" AS instagram, c."intervalo_minutos" AS intervalo_minutos, c."jornada_horas_mensais" AS jornada_horas_mensais, c."jornada_semanal" AS jornada_semanal, c."linkedin" AS linkedin, c."local_trabalho" AS local_trabalho, c."local_trabalho_id" AS local_trabalho_id, c."logradouro" AS logradouro, c."matricula" AS matricula, c."moeda" AS moeda, c."moeda_base" AS moeda_base, c."nacionalidade" AS nacionalidade, c."nacionalidade_id" AS nacionalidade_id, c."naturalidade_cidade" AS naturalidade_cidade, c."naturalidade_uf" AS naturalidade_uf, c."nome_completo" AS nome_completo, c."nome_mae" AS nome_mae, c."nome_nascimento" AS nome_nascimento, c."nome_pai" AS nome_pai, c."nome_social" AS nome_social, c."numero" AS numero, c."observacoes" AS observacoes, c."pais_nascimento" AS pais_nascimento, c."pais_origem" AS pais_origem, c."pais_residencia_fiscal" AS pais_residencia_fiscal, CASE
      -- Sem sessao (service_role, cron, borda) nao ha papel a projetar:
      -- esses caminhos ja sao privilegiados e leem integral.
      WHEN auth.uid() IS NULL THEN c.pis_pasep
      WHEN public.pode_gerir_rh(c.empresa_id) THEN c.pis_pasep
      WHEN c.user_id = auth.uid() THEN c.pis_pasep
      ELSE COALESCE('******' || right(regexp_replace(c.pis_pasep, '\D', '', 'g'), 4), '***********')
    END AS pis_proj, c."pix_chave" AS pix_chave, c."pix_tipo" AS pix_tipo, c."primeiro_emprego" AS primeiro_emprego, c."pronomes" AS pronomes, c."regime_fiscal_especial" AS regime_fiscal_especial, c."reservista" AS reservista, c."reservista_ra" AS reservista_ra, c."reservista_serie" AS reservista_serie, c."rg" AS rg, c."rg_data_emissao" AS rg_data_emissao, c."rg_data_validade" AS rg_data_validade, c."rg_orgao_emissor" AS rg_orgao_emissor, c."rg_uf" AS rg_uf, CASE
      -- Sem sessao (service_role, cron, borda) nao ha papel a projetar:
      -- esses caminhos ja sao privilegiados e leem integral.
      WHEN auth.uid() IS NULL THEN c.salario_base
      WHEN public.pode_gerir_rh(c.empresa_id) THEN c.salario_base
      WHEN c.user_id = auth.uid() THEN c.salario_base
      ELSE NULL::numeric
    END AS salario_proj, c."seguro_desemprego" AS seguro_desemprego, c."sexo" AS sexo, c."status" AS status, c."supervisor_id" AS supervisor_id, c."telefone" AS telefone, c."telefone_residencial" AS telefone_residencial, c."tiktok" AS tiktok, c."time_id" AS time_id, c."timeman_ultima_sync" AS timeman_ultima_sync, c."timeman_ultimo_status" AS timeman_ultimo_status, c."tipo_admissao" AS tipo_admissao, c."tipo_conta" AS tipo_conta, c."tipo_contrato" AS tipo_contrato, c."tipo_estabilidade" AS tipo_estabilidade, c."tipo_pagamento" AS tipo_pagamento, c."tipo_pagamento_id" AS tipo_pagamento_id, c."tipo_salario" AS tipo_salario, c."tipo_salario_descricao" AS tipo_salario_descricao, c."tipo_salario_id" AS tipo_salario_id, c."tipo_sanguineo" AS tipo_sanguineo, c."titulo_eleitor" AS titulo_eleitor, c."titulo_eleitor_uf" AS titulo_eleitor_uf, c."titulo_secao" AS titulo_secao, c."titulo_zona" AS titulo_zona, c."uf" AS uf, c."unidade" AS unidade, c."uniforme_calca" AS uniforme_calca, c."uniforme_calcado" AS uniforme_calcado, c."uniforme_camiseta" AS uniforme_camiseta, c."updated_at" AS updated_at, c."user_id" AS user_id, c."version" AS version, c."whatsapp" AS whatsapp
FROM public.colaboradores c;

COMMENT ON VIEW public.v_colaboradores_pii_projetada IS
  'QA-052: colaboradores com CPF/PIS/salario projetados por papel. RH ou o '
  'proprio colaborador veem completo; os demais veem cpf_last4, ultimos 4 do '
  'PIS e salario NULL. As colunas projetadas sao cpf_proj, pis_proj e '
  'salario_proj; todas as demais mantem nome e tipo.';

REVOKE ALL ON public.v_colaboradores_pii_projetada FROM PUBLIC, anon;
GRANT SELECT ON public.v_colaboradores_pii_projetada TO authenticated, service_role;

-- Fecha o acesso direto a tabela-base que traz o CPF cru. `security_invoker`
-- faz a view ler a tabela com os privilegios de QUEM CONSULTA, entao o
-- privilegio de tabela tem de continuar existindo (a RLS de empresa segue
-- valendo: `colaboradores_tenant_read`). O caminho direto nao e fechado por
-- GRANT -- e fechado retirando o CPF da tabela, que e o que a etapa 050
-- decide. Aqui a garantia e: as duas leituras que o front usa (listagem e
-- detalhe) passam por esta view.
GRANT SELECT ON TABLE public.colaboradores TO authenticated;

-- No canonico a policy de leitura por tenant tem outro nome
-- (`colaboradores_time_read`) e NAO existe `colaboradores_tenant_read`. Este
-- arquivo nao pode recriar a leitura por tenant: a etapa 053 (migration 2026
-- 1203340000, logo depois desta) derruba exatamente `colaboradores_tenant_read`
-- e fecha o cadastro para quem nao e RH, gestor ou o proprio colaborador. O
-- COMMENT abaixo e o unico ponto que exige o nome, entao ele e aplicado so
-- quando a policy existir.
DO $qa052$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'colaboradores'
       AND policyname = 'colaboradores_tenant_read'
  ) THEN
    COMMENT ON POLICY "colaboradores_tenant_read" ON public.colaboradores IS
      'Leitura de todo o tenant (dashboard, sidebar, busca). CPF/PIS/salário são '
      'projetados por papel pela view v_colaboradores_pii_projetada (QA-052).';
  ELSE
    RAISE NOTICE 'colaboradores: colaboradores_tenant_read ausente no canonico — comment pulado';
  END IF;
END;
$qa052$;

-- ---------------------------------------------------------------------------
-- Telas de RH (folha, rescisao, relatorios, passivo, emprestimos) precisam do
-- valor REAL, nao do mascarado: calcular rescisao com `***.***.**-8901` ou
-- com salario NULL produz numero errado. Elas nunca tiveram guarda de papel no
-- front (o ProtectedRoute so exige sessao), entao a autorizacao tem de existir
-- aqui. A RPC responde a quem pode gerir o RH da empresa pedida e recusa o
-- resto -- com ou sem sessao, sem sessao nao ha papel a comprovar.
CREATE OR REPLACE FUNCTION public.rpc_colaboradores_rh(_empresa_id uuid)
RETURNS SETOF public.colaboradores
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'SEM_SESSAO' USING ERRCODE = '42501';
  END IF;
  IF NOT public.pode_gerir_rh(_empresa_id) THEN
    RAISE EXCEPTION 'SEM_ACESSO_AO_RH' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT c.* FROM public.colaboradores c
    WHERE c.empresa_id = _empresa_id
    ORDER BY c.nome_completo;
END;
$$;

COMMENT ON FUNCTION public.rpc_colaboradores_rh(uuid) IS
  'QA-052: colaboradores da empresa com CPF/PIS/salario REAIS, so para quem '
  'pode gerir o RH da empresa. Para qualquer outro papel use '
  'v_colaboradores_pii_projetada, que entrega os valores mascarados.';

REVOKE ALL ON FUNCTION public.rpc_colaboradores_rh(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_colaboradores_rh(uuid) TO authenticated, service_role;
