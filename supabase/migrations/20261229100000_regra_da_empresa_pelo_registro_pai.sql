-- Tabelas sem empresa propria: a empresa vem do registro a que a linha pertence.
--
-- As regras existentes conferem o papel e ficam como estao. Entram regras RESTRICTIVE, que o Postgres
-- soma com AND. Nenhum dado muda. As Edge Functions (service_role) nao passam por estas regras.

-- Anexo da medida disciplinar: RH da empresa da medida.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS empresa_da_medida ON public.medidas_disciplinares_anexos;
CREATE POLICY empresa_da_medida ON public.medidas_disciplinares_anexos AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.medidas_disciplinares m WHERE m.id = medida_id AND public.pode_gerir_rh(m.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.medidas_disciplinares m WHERE m.id = medida_id AND public.pode_gerir_rh(m.empresa_id)));

-- Documento da admissao: RH da empresa da admissao.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS empresa_da_admissao ON public.documentos_admissao;
CREATE POLICY empresa_da_admissao ON public.documentos_admissao AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admissoes a WHERE a.id = admissao_id AND public.pode_gerir_rh(a.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admissoes a WHERE a.id = admissao_id AND public.pode_gerir_rh(a.empresa_id)));

-- Historico de aprovacao das ferias: quem le as ferias le o historico delas.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ferias_que_a_pessoa_le ON public.ferias_aprovacoes_log;
CREATE POLICY ferias_que_a_pessoa_le ON public.ferias_aprovacoes_log AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ferias f WHERE f.id = ferias_id));

-- Premiacao: empresa da campanha.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS empresa_da_campanha ON public.premiacoes_pagamentos;
CREATE POLICY empresa_da_campanha ON public.premiacoes_pagamentos AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.premiacoes_campanhas c WHERE c.id = campanha_id AND public.pertence_a_empresa(c.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.premiacoes_campanhas c WHERE c.id = campanha_id AND public.pertence_a_empresa(c.empresa_id)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS empresa_da_campanha ON public.premiacoes_regras;
CREATE POLICY empresa_da_campanha ON public.premiacoes_regras AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.premiacoes_campanhas c WHERE c.id = campanha_id AND public.pertence_a_empresa(c.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.premiacoes_campanhas c WHERE c.id = campanha_id AND public.pertence_a_empresa(c.empresa_id)));

-- Registro tecnico das automacoes, sem empresa na linha: administrador.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS so_administrador ON public.automacao_logs;
CREATE POLICY so_administrador ON public.automacao_logs AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));
