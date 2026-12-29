-- Registro de uma pessoa: le quem cuida dele e a propria pessoa.
--
-- Inclusao, alteracao e exclusao nao mudam. As regras existentes ficam; entram regras RESTRICTIVE de leitura.

-- Ficha de EPI: quem gere pessoas (como as entregas de EPI) e o dono da ficha. Itens acompanham a ficha; a assinatura e do RH e do dono.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestao_ou_propria ON public.epis_fichas;
CREATE POLICY gestao_ou_propria ON public.epis_fichas AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id) OR public.sou_o_colaborador(colaborador_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ficha_que_a_pessoa_le ON public.epis_fichas_itens;
CREATE POLICY ficha_que_a_pessoa_le ON public.epis_fichas_itens AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = ficha_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_ou_propria ON public.epis_fichas_assinaturas;
CREATE POLICY rh_ou_propria ON public.epis_fichas_assinaturas AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = ficha_id
            AND (public.pode_gerir_rh(f.empresa_id) OR public.sou_o_colaborador(f.colaborador_id))));

-- Assinatura do regimento: RH e quem assinou.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_ou_propria ON public.sst_regimento_assinaturas;
CREATE POLICY rh_ou_propria ON public.sst_regimento_assinaturas AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.sou_o_colaborador(colaborador_id));

-- Pendencias do painel: quem gere pessoas.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestao_le ON public.pendencias;
CREATE POLICY gestao_le ON public.pendencias AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id));

-- Andamento de processo: RH, quem abriu e, fora da admissao, o gestor. O historico acompanha o processo.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS processo_por_papel ON public.workflows_execucoes;
CREATE POLICY processo_por_papel ON public.workflows_execucoes AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR solicitante_id = auth.uid()
    OR (entidade_tipo <> 'admissao' AND public.pode_gerir_pessoas(empresa_id)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS processo_que_a_pessoa_le ON public.workflows_historico;
CREATE POLICY processo_que_a_pessoa_le ON public.workflows_historico AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workflows_execucoes e WHERE e.id = execucao_id));

-- Registro das integracoes, com o conteudo enviado: RH.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_le ON public.logs_sincronizacao;
CREATE POLICY rh_le ON public.logs_sincronizacao AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id));
