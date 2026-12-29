-- Fecha o criterio unico: candidatos por setor, assinatura do regimento so em nome proprio, e dependente que sai fica arquivado.
DO $antes$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'folha_auditoria' AND policyname = 'porta_da_equipe_le') THEN
    RAISE EXCEPTION 'aplique antes a 20261229123000';
  END IF;
  IF to_regprocedure('public.quem_substitui(uuid,date)') IS NULL THEN
    RAISE EXCEPTION 'aplique antes a 20261228100000';
  END IF;
END
$antes$;

-- 1. CANDIDATOS: o gestor, so os das vagas do setor dele ou que ele pediu; RH e administrador, todos ------------------------
ALTER TABLE public.vagas ADD COLUMN IF NOT EXISTS solicitada_por uuid DEFAULT auth.uid();
COMMENT ON COLUMN public.vagas.solicitada_por IS 'Conta que pediu a vaga. Vazio nas vagas anteriores a esta coluna.';

CREATE OR REPLACE FUNCTION public.vejo_candidatos_da_vaga(_vaga_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.vagas v
     WHERE v.id = _vaga_id
       AND (public.is_admin(auth.uid()) OR COALESCE(public.pode_gerir_rh(v.empresa_id), false)
            OR (public.has_role(auth.uid(), 'gestor'::public.app_role) AND v.empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
                AND (v.solicitada_por = auth.uid()
                     OR EXISTS (SELECT 1 FROM public.colaboradores g
                                 WHERE g.user_id = auth.uid() AND g.empresa_id = v.empresa_id AND g.status::text <> 'desligado'
                                   AND NULLIF(lower(btrim(g.departamento)), '') = lower(btrim(v.departamento)))))))
$$;
COMMENT ON FUNCTION public.vejo_candidatos_da_vaga(uuid) IS
  'Quem ve os candidatos de uma vaga: RH e administrador; o gestor, se a vaga e do setor do cadastro dele ou foi pedida por ele.';
REVOKE ALL ON FUNCTION public.vejo_candidatos_da_vaga(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vejo_candidatos_da_vaga(uuid) TO authenticated, service_role;

-- quem pediu a vaga nao se escolhe: so o RH muda
CREATE OR REPLACE FUNCTION public.fn_vaga_quem_pediu()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT COALESCE(public.pode_gerir_rh(NEW.empresa_id), false) THEN
    NEW.solicitada_por := CASE WHEN TG_OP = 'INSERT' THEN auth.uid() ELSE OLD.solicitada_por END;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.fn_vaga_quem_pediu() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_vaga_quem_pediu ON public.vagas;
CREATE TRIGGER trg_vaga_quem_pediu BEFORE INSERT OR UPDATE ON public.vagas FOR EACH ROW EXECUTE FUNCTION public.fn_vaga_quem_pediu();

-- a lista de vagas continua aberta aos gestores; mudar ou excluir a vaga segue quem ve os candidatos dela
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS vaga_do_setor_altera ON public.vagas;
CREATE POLICY vaga_do_setor_altera ON public.vagas AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.vejo_candidatos_da_vaga(id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS vaga_do_setor_exclui ON public.vagas;
CREATE POLICY vaga_do_setor_exclui ON public.vagas AS RESTRICTIVE FOR DELETE TO authenticated USING (public.vejo_candidatos_da_vaga(id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS candidatos_do_setor ON public.candidaturas;
CREATE POLICY candidatos_do_setor ON public.candidaturas AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.vejo_candidatos_da_vaga(vaga_id)) WITH CHECK (public.vejo_candidatos_da_vaga(vaga_id));

DO $filhas$
DECLARE
  v_tabela text;
  c_rh constant text := '(SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), ''rh''::public.app_role), false))';
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY['recrutamento_agendamentos', 'recrutamento_anotacoes', 'recrutamento_entrevistas', 'recrutamento_testes', 'triagem_notas', 'vaga_entrevistas'] LOOP
    -- audit-migration-style: allow-silent-drop policy criada nesta migration, para reaplicar
    EXECUTE format('DROP POLICY IF EXISTS candidatos_do_setor ON public.%I', v_tabela);
    -- a leitura de candidaturas ja passa pela regra acima
    EXECUTE format('CREATE POLICY candidatos_do_setor ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (%s OR EXISTS (SELECT 1 FROM public.candidaturas c WHERE c.id = candidatura_id)) WITH CHECK (%s OR EXISTS (SELECT 1 FROM public.candidaturas c WHERE c.id = candidatura_id))',
                   v_tabela, c_rh, c_rh);
  END LOOP;
END
$filhas$;

-- o gestor avalia e muda de etapa; quem inscreve, e em que vaga, e o RH. Sem isto, bastaria inscrever alguem na vaga dele para ver o nome.
CREATE OR REPLACE FUNCTION public.fn_candidatura_quem_inscreve()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  IF current_user <> 'authenticated' OR COALESCE(public.is_admin(auth.uid()), false)
     OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' OR (NEW.vaga_id, NEW.candidato_id, NEW.empresa_id) IS DISTINCT FROM (OLD.vaga_id, OLD.candidato_id, OLD.empresa_id) THEN
    RAISE EXCEPTION 'Quem inscreve candidato em vaga é o RH.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.fn_candidatura_quem_inscreve() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_candidatura_quem_inscreve ON public.candidaturas;
CREATE TRIGGER trg_candidatura_quem_inscreve BEFORE INSERT OR UPDATE ON public.candidaturas FOR EACH ROW EXECUTE FUNCTION public.fn_candidatura_quem_inscreve();

-- a tabela de candidatos continua so do RH. O gestor recebe o nome e o resumo que o RH escreve; o curriculo so o RH e o administrador abrem
ALTER TABLE public.candidatos ADD COLUMN IF NOT EXISTS resumo_para_gestor text;
COMMENT ON COLUMN public.candidatos.resumo_para_gestor IS 'Escrito pelo RH para o gestor da vaga ler. Sem CPF, telefone nem e-mail.';
ALTER TABLE public.candidatos DROP CONSTRAINT IF EXISTS candidatos_resumo_sem_contato;
ALTER TABLE public.candidatos ADD CONSTRAINT candidatos_resumo_sem_contato CHECK (
  resumo_para_gestor IS NULL OR (length(resumo_para_gestor) <= 2000 AND resumo_para_gestor !~ '@'
    AND resumo_para_gestor !~ '\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}'
    AND resumo_para_gestor !~ '\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}'));
CREATE OR REPLACE FUNCTION public.candidatos_das_minhas_vagas(_empresa_id uuid)
RETURNS TABLE (candidato_id uuid, nome text, resumo text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT DISTINCT c.id, c.nome, c.resumo_para_gestor
    FROM public.vagas v
    JOIN public.candidaturas k ON k.vaga_id = v.id
    JOIN public.candidatos c ON c.id = k.candidato_id
   WHERE v.empresa_id = _empresa_id AND public.vejo_candidatos_da_vaga(v.id)
$$;
REVOKE ALL ON FUNCTION public.candidatos_das_minhas_vagas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.candidatos_das_minhas_vagas(uuid) TO authenticated, service_role;

-- 2. REGIMENTO INTERNO: so a propria pessoa assina, nem o RH assina por ela. Leem ela, o RH e o administrador (20261229102000) ------
-- audit-migration-style: allow-silent-drop regra da 20261229101000, recriada logo abaixo mais fechada
DROP POLICY IF EXISTS assina_em_nome_proprio ON public.sst_regimento_assinaturas;
CREATE POLICY assina_em_nome_proprio ON public.sst_regimento_assinaturas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.sou_o_colaborador(colaborador_id));

-- assinado em papel: registro do RH, com quem registrou e o anexo. Nao e a assinatura da pessoa, e ela continua podendo assinar.
-- Nao se altera nem se apaga: anexo errado se corrige com outro registro, e a tela mostra o mais recente.
CREATE TABLE IF NOT EXISTS public.sst_regimento_papel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  documento_id uuid NOT NULL REFERENCES public.sst_regimento_documentos(id) ON DELETE CASCADE,
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id) ON DELETE CASCADE,
  assinado_em date NOT NULL,
  anexo text NOT NULL,
  registrado_por uuid NOT NULL DEFAULT auth.uid(),
  registrado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.sst_regimento_papel IS 'Regimento interno assinado em papel, registrado pelo RH com o anexo. Nao conta como assinatura da pessoa.';
CREATE INDEX IF NOT EXISTS idx_sst_regimento_papel_documento ON public.sst_regimento_papel (documento_id, colaborador_id);
CREATE INDEX IF NOT EXISTS idx_sst_regimento_papel_colaborador ON public.sst_regimento_papel (colaborador_id);
CREATE INDEX IF NOT EXISTS idx_sst_regimento_papel_empresa ON public.sst_regimento_papel (empresa_id);
ALTER TABLE public.sst_regimento_papel ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sst_regimento_papel FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.sst_regimento_papel TO authenticated;
GRANT SELECT, INSERT ON public.sst_regimento_papel TO service_role;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_ou_propria_le ON public.sst_regimento_papel;
CREATE POLICY rh_ou_propria_le ON public.sst_regimento_papel FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.sou_o_colaborador(colaborador_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_registra ON public.sst_regimento_papel;
CREATE POLICY rh_registra ON public.sst_regimento_papel FOR INSERT TO authenticated WITH CHECK (public.pode_gerir_rh(empresa_id));

CREATE OR REPLACE FUNCTION public.fn_regimento_papel_registra()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  -- antes de conferir a pessoa e o documento, para nao dizer a quem nao e do RH o que existe na empresa
  IF auth.uid() IS NOT NULL AND NOT COALESCE(public.pode_gerir_rh(NEW.empresa_id), false) THEN
    RAISE EXCEPTION 'Só o RH registra o regimento assinado em papel.' USING ERRCODE = '42501';
  END IF;
  -- quem registrou e quando saem do banco, nao da tela
  NEW.registrado_por := COALESCE(auth.uid(), NEW.registrado_por);
  NEW.registrado_em := now();
  IF NEW.assinado_em > (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'A data da assinatura em papel não pode ser futura.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = NEW.colaborador_id AND c.empresa_id = NEW.empresa_id)
     OR NOT EXISTS (SELECT 1 FROM public.sst_regimento_documentos d WHERE d.id = NEW.documento_id AND d.empresa_id = NEW.empresa_id AND d.status = 'PUBLICADO') THEN
    RAISE EXCEPTION 'Pessoa ou regimento vigente não encontrado nesta empresa.' USING ERRCODE = '22023';
  END IF;
  -- o anexo fica na pasta da pessoa, onde so ela e o RH abrem
  IF strpos(NEW.anexo, NEW.empresa_id::text || '/' || NEW.colaborador_id::text || '/regimento/') <> 1
     OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'documentos' AND o.name = NEW.anexo) THEN
    RAISE EXCEPTION 'Anexe o regimento assinado em papel.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.fn_regimento_papel_registra() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_regimento_papel_registra ON public.sst_regimento_papel;
CREATE TRIGGER trg_regimento_papel_registra BEFORE INSERT ON public.sst_regimento_papel FOR EACH ROW EXECUTE FUNCTION public.fn_regimento_papel_registra();

-- 3. DEPENDENTE: excluir arquiva. A linha fica no banco, com quem e quando, e some das telas e dos calculos --------------------
-- Antes, excluir falhava sempre: a trilha pedia empresa_id, que esta tabela nao tem.
ALTER TABLE public.dependentes ADD COLUMN IF NOT EXISTS arquivado_em timestamptz, ADD COLUMN IF NOT EXISTS arquivado_por uuid;
COMMENT ON COLUMN public.dependentes.arquivado_em IS 'Quando saiu das telas e dos calculos. Leitura com a conta de servico: filtrar arquivado_em nulo.';

CREATE OR REPLACE FUNCTION public.fn_dependente_arquiva()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  -- em cascata, quando sai o cadastro da pessoa, a linha vai junto e a trilha a guarda inteira
  IF pg_trigger_depth() > 1 THEN RETURN OLD; END IF;
  UPDATE public.dependentes SET arquivado_em = now(), arquivado_por = public.quem_pediu() WHERE id = OLD.id AND arquivado_em IS NULL;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION public.fn_dependente_arquiva() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS aa_dependente_arquiva ON public.dependentes;
CREATE TRIGGER aa_dependente_arquiva BEFORE DELETE ON public.dependentes FOR EACH ROW EXECUTE FUNCTION public.fn_dependente_arquiva();
DROP TRIGGER IF EXISTS audit_dependentes ON public.dependentes;
CREATE TRIGGER audit_dependentes AFTER INSERT OR UPDATE OR DELETE ON public.dependentes FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS dependente_arquivado_nao_aparece ON public.dependentes;
CREATE POLICY dependente_arquivado_nao_aparece ON public.dependentes AS RESTRICTIVE FOR SELECT TO authenticated USING (arquivado_em IS NULL);

-- a trilha da exclusao aceita tabela sem empresa_id. O resto do corpo fica igual.
DO $trilha$
DECLARE
  v_def text := pg_get_functiondef('public.audit_delete_operation()'::regprocedure);
  c_de constant text := '(OLD.empresa_id)';
  c_para constant text := 'NULLIF(to_jsonb(OLD) ->> ''empresa_id'', '''')::uuid';
BEGIN
  -- ja nao le a coluna direto: esta migration ou a 20261228120000 trocou
  IF strpos(v_def, 'OLD.empresa_id') = 0 THEN RETURN; END IF;
  IF strpos(v_def, c_de) = 0 THEN RAISE EXCEPTION 'audit_delete_operation mudou: a empresa esperada nao foi encontrada'; END IF;
  EXECUTE replace(v_def, c_de, c_para);
END
$trilha$;

-- 4. SUBSTITUTO DO CARGO: diz quem esta de ferias ou afastado, entao segue a mesma regra. O resto do corpo fica igual ---------------
DO $substituto$
DECLARE
  v_def text := pg_get_functiondef('public.quem_substitui(uuid,date)'::regprocedure);
  c_de constant text := 'NOT COALESCE(public.pode_gerir_pessoas(v_pessoa.empresa_id), false)';
  c_para constant text := 'NOT (COALESCE(public.pode_gerir_rh(v_pessoa.empresa_id), false) OR COALESCE(public.sou_gestor_direto(v_pessoa.id), false))';
BEGIN
  IF strpos(v_def, c_para) > 0 THEN RETURN; END IF;
  IF strpos(v_def, c_de) = 0 THEN RAISE EXCEPTION 'quem_substitui mudou: a permissao esperada nao foi encontrada'; END IF;
  EXECUTE replace(v_def, c_de, c_para);
END
$substituto$;
