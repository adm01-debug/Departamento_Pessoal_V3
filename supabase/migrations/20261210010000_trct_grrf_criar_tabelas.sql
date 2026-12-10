-- TRCT (Termo de Rescisão do Contrato de Trabalho) e GRRF (Guia de
-- Recolhimento Rescisório do FGTS): etapa 316.
--
-- As duas tabelas só existem em migrations de versão com 16 dígitos
-- (2025122813140019_create_trct / 2025122813135918_create_grrf), nunca
-- aplicadas: não constam em src/integrations/supabase/types.ts (gerado do
-- banco vivo). public.pagar_desligamento (20261124090000) sabe disso e grava
-- a obrigação só como jsonb dentro de audit_log — comentário no próprio
-- arquivo: "NÃO grava em trct/grrf: ... Um INSERT nelas abortaria a
-- transação inteira e nenhum pagamento seria registrado."
--
-- As duas migrations legadas também têm a RLS errada para o que esta etapa
-- pede ("RLS por empresa"): `FOR ALL USING (auth.uid() IS NOT NULL)` deixa
-- qualquer autenticado de QUALQUER empresa ler/escrever a linha de qualquer
-- outra. Em vez de aplicar e depois corrigir (janela sem isolamento), esta
-- migration cria as tabelas do zero com a policy certa — aditiva e
-- idempotente, no padrão de 20261122090000 (recibos_ferias).
--
-- RLS: leitura e escrita por quem gere RH na empresa da linha
-- (pode_gerir_rh(empresa_id)) — mesmo padrão de recibos_ferias/sst_programas.
-- A emissão real continua pela RPC pagar_desligamento (SECURITY DEFINER,
-- service_role, não passa por RLS); as policies existem para a tela de RH
-- poder listar/corrigir o registro depois.
--
-- UNIQUE em desligamento_id: defesa em profundidade contra duplicata (a RPC
-- já é fail-closed quanto a chamada repetida — status vira 'pago' na primeira
-- chamada e a segunda aborta no CHECK de status antes de chegar aqui), não a
-- única garantia.

CREATE TABLE IF NOT EXISTS public.trct (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id) ON DELETE CASCADE,
  desligamento_id uuid NOT NULL REFERENCES public.desligamentos(id) ON DELETE CASCADE,
  numero text NOT NULL,
  valor numeric(15,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'emitido',
  data_emissao date NOT NULL DEFAULT CURRENT_DATE,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trct_status_valido CHECK (status IN ('emitido', 'retificado', 'cancelado'))
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'public.trct'::regclass AND conname = 'ux_trct_desligamento'
  ) THEN
    ALTER TABLE public.trct ADD CONSTRAINT ux_trct_desligamento UNIQUE (desligamento_id);
  END IF;
END
$$;
CREATE INDEX IF NOT EXISTS idx_trct_empresa ON public.trct (empresa_id);
CREATE INDEX IF NOT EXISTS idx_trct_colaborador ON public.trct (colaborador_id);

CREATE TABLE IF NOT EXISTS public.grrf (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id) ON DELETE CASCADE,
  desligamento_id uuid NOT NULL REFERENCES public.desligamentos(id) ON DELETE CASCADE,
  valor numeric(15,2) NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  data_emissao date NOT NULL DEFAULT CURRENT_DATE,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grrf_valor_positivo CHECK (valor > 0),
  CONSTRAINT grrf_status_valido CHECK (status IN ('pendente', 'recolhido', 'cancelado'))
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'public.grrf'::regclass AND conname = 'ux_grrf_desligamento'
  ) THEN
    ALTER TABLE public.grrf ADD CONSTRAINT ux_grrf_desligamento UNIQUE (desligamento_id);
  END IF;
END
$$;
CREATE INDEX IF NOT EXISTS idx_grrf_empresa ON public.grrf (empresa_id);
CREATE INDEX IF NOT EXISTS idx_grrf_colaborador ON public.grrf (colaborador_id);

-- Mesma validação de coerência colaborador x empresa x desligamento das
-- demais tabelas documentais (recibos_ferias, 20261122090000); reaproveita
-- public.update_updated_at_column(), já existente no banco.
CREATE OR REPLACE FUNCTION public.trct_grrf_validar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.colaboradores c
     WHERE c.id = NEW.colaborador_id AND c.empresa_id = NEW.empresa_id
  ) THEN
    RAISE EXCEPTION 'colaborador % não pertence à empresa %', NEW.colaborador_id, NEW.empresa_id
      USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.desligamentos d
     WHERE d.id = NEW.desligamento_id
       AND d.empresa_id = NEW.empresa_id
       AND d.colaborador_id = NEW.colaborador_id
  ) THEN
    RAISE EXCEPTION 'desligamento % não corresponde ao colaborador/empresa informados', NEW.desligamento_id
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.trct_grrf_validar() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_trct_validar ON public.trct;
CREATE TRIGGER trg_trct_validar
  BEFORE INSERT OR UPDATE ON public.trct
  FOR EACH ROW EXECUTE FUNCTION public.trct_grrf_validar();

DROP TRIGGER IF EXISTS trg_trct_updated_at ON public.trct;
CREATE TRIGGER trg_trct_updated_at
  BEFORE UPDATE ON public.trct
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_grrf_validar ON public.grrf;
CREATE TRIGGER trg_grrf_validar
  BEFORE INSERT OR UPDATE ON public.grrf
  FOR EACH ROW EXECUTE FUNCTION public.trct_grrf_validar();

DROP TRIGGER IF EXISTS trg_grrf_updated_at ON public.grrf;
CREATE TRIGGER trg_grrf_updated_at
  BEFORE UPDATE ON public.grrf
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.trct ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grrf ENABLE ROW LEVEL SECURITY;

-- Policies guardadas por pg_policies para a migration ser reaplicável; as
-- duas policies abertas das migrations legadas (nunca aplicadas) ficam fora
-- de propósito — "trct_all"/"grrf_all" autorizariam qualquer autenticado,
-- de qualquer empresa, a ler e apagar o documento legal de outra empresa.
DO $$
BEGIN
  DROP POLICY IF EXISTS "trct_all" ON public.trct;
  DROP POLICY IF EXISTS "grrf_all" ON public.grrf;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'trct' AND policyname = 'trct_rh_select'
  ) THEN
    CREATE POLICY trct_rh_select ON public.trct
      FOR SELECT TO authenticated
      USING (public.pode_gerir_rh(empresa_id));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'trct' AND policyname = 'trct_rh_insert'
  ) THEN
    CREATE POLICY trct_rh_insert ON public.trct
      FOR INSERT TO authenticated
      WITH CHECK (public.pode_gerir_rh(empresa_id));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'trct' AND policyname = 'trct_rh_update'
  ) THEN
    CREATE POLICY trct_rh_update ON public.trct
      FOR UPDATE TO authenticated
      USING (public.pode_gerir_rh(empresa_id))
      WITH CHECK (public.pode_gerir_rh(empresa_id));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'trct' AND policyname = 'trct_rh_delete'
  ) THEN
    CREATE POLICY trct_rh_delete ON public.trct
      FOR DELETE TO authenticated
      USING (public.pode_gerir_rh(empresa_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'grrf' AND policyname = 'grrf_rh_select'
  ) THEN
    CREATE POLICY grrf_rh_select ON public.grrf
      FOR SELECT TO authenticated
      USING (public.pode_gerir_rh(empresa_id));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'grrf' AND policyname = 'grrf_rh_insert'
  ) THEN
    CREATE POLICY grrf_rh_insert ON public.grrf
      FOR INSERT TO authenticated
      WITH CHECK (public.pode_gerir_rh(empresa_id));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'grrf' AND policyname = 'grrf_rh_update'
  ) THEN
    CREATE POLICY grrf_rh_update ON public.grrf
      FOR UPDATE TO authenticated
      USING (public.pode_gerir_rh(empresa_id))
      WITH CHECK (public.pode_gerir_rh(empresa_id));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'grrf' AND policyname = 'grrf_rh_delete'
  ) THEN
    CREATE POLICY grrf_rh_delete ON public.grrf
      FOR DELETE TO authenticated
      USING (public.pode_gerir_rh(empresa_id));
  END IF;
END
$$;

REVOKE ALL ON public.trct FROM PUBLIC, anon;
REVOKE ALL ON public.grrf FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trct TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.grrf TO authenticated;
GRANT ALL ON public.trct TO service_role;
GRANT ALL ON public.grrf TO service_role;

COMMENT ON TABLE public.trct IS
  'TRCT (Termo de Rescisão do Contrato de Trabalho). Emitido por public.pagar_desligamento no pagamento da rescisão (etapa 316).';
COMMENT ON TABLE public.grrf IS
  'GRRF (Guia de Recolhimento Rescisório do FGTS). Criado por public.pagar_desligamento só quando há multa de FGTS a recolher (etapa 316).';
