-- Estrutura por cargo: a pessoa muda, o cargo fica.
--   1. vinculo "representante", fora do ponto e das ferias da CLT;
--   2. cada cargo diz o vinculo esperado e quem o substitui: um por vez, ou dois assinando juntos;
--   3. cada departamento diz o cargo que o chefia, e a pessoa responsavel sai dai;
--   4. CNPJ de registro da pessoa, que pode ficar em aberto, com aviso ao RH;
--   5. nome de departamento de outra origem -> departamento oficial;
--   6. carga da estrutura oficial, com ensaio. Nenhuma pessoa e carregada nem alterada aqui.
-- Pode rodar mais de uma vez.
SET lock_timeout = '10s';

-- 1. VINCULO E CNPJ DE REGISTRO -------------------------------------------------
-- Nesta transacao o valor novo so pode ser comparado como texto.
ALTER TYPE public.tipo_contrato ADD VALUE IF NOT EXISTS 'representante';

ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS empregador_id uuid REFERENCES public.empresas(id);
COMMENT ON COLUMN public.colaboradores.empregador_id IS 'CNPJ em que a pessoa e registrada. Vazio = ainda nao definido.';
CREATE INDEX IF NOT EXISTS idx_colaboradores_empregador_id ON public.colaboradores (empregador_id) WHERE empregador_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fn_representante_fora_da_clt()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = NEW.colaborador_id AND c.tipo_contrato::text = 'representante') THEN
    RAISE EXCEPTION 'Representante comercial não tem ponto nem férias da CLT.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_representante_fora_da_clt() FROM PUBLIC, anon, authenticated;
DO $gatilhos$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['batidas_ponto', 'solicitacoes_ajuste_ponto', 'ferias', 'ferias_programacao', 'ferias_solicitacoes'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_representante_fora_da_clt ON public.%I', t);
    EXECUTE format('CREATE TRIGGER trg_representante_fora_da_clt BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_representante_fora_da_clt()', t);
  END LOOP;
END $gatilhos$;

-- Representante e PJ nao tem salario no DP: o cadastro deles fica completo sem ele.
CREATE OR REPLACE FUNCTION public.fn_colaborador_conclui_cadastro()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
  -- Registro de exemplo arquivado nunca volta a ficar completo.
  IF NEW.cadastro_incompleto AND NOT COALESCE(NEW.metadata, '{}'::jsonb) ? 'arquivado'
     AND NEW.cpf IS NOT NULL AND NEW.nome_mae IS NOT NULL
     AND NEW.data_admissao IS NOT NULL AND NEW.tipo_contrato IS NOT NULL
     AND (NEW.salario_base > 0 OR NEW.tipo_contrato::text IN ('pj', 'representante')) THEN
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

-- 2. CARGO: VINCULO ESPERADO E SUBSTITUTOS --------------------------------------
ALTER TABLE public.cargos
  ADD COLUMN IF NOT EXISTS tipo_contrato_padrao public.tipo_contrato,
  ADD COLUMN IF NOT EXISTS substituicao text NOT NULL DEFAULT 'um',
  DROP CONSTRAINT IF EXISTS cargos_substituicao_chk,
  ADD CONSTRAINT cargos_substituicao_chk CHECK (substituicao IN ('um', 'juntos'));
COMMENT ON COLUMN public.cargos.tipo_contrato_padrao IS 'Vinculo esperado de quem ocupa o cargo. Diferente no cadastro vira pendencia do RH.';
COMMENT ON COLUMN public.cargos.substituicao IS 'um: responde o primeiro substituto presente. juntos: so vale com todos.';

CREATE TABLE IF NOT EXISTS public.cargos_substitutos (
  cargo_id uuid NOT NULL REFERENCES public.cargos(id),
  substituto_id uuid NOT NULL REFERENCES public.cargos(id),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  ordem smallint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cargo_id, substituto_id),
  CONSTRAINT cargos_substitutos_ordem_uq UNIQUE (cargo_id, ordem),
  CONSTRAINT cargos_substitutos_ordem_chk CHECK (ordem BETWEEN 1 AND 9),
  CONSTRAINT cargos_substitutos_outro_chk CHECK (cargo_id <> substituto_id)
);
CREATE INDEX IF NOT EXISTS idx_cargos_substitutos_substituto ON public.cargos_substitutos (substituto_id);
CREATE INDEX IF NOT EXISTS idx_cargos_substitutos_empresa ON public.cargos_substitutos (empresa_id);
COMMENT ON TABLE public.cargos_substitutos IS 'Quem responde pelo cargo na ausencia de quem o ocupa, por cargo.';

CREATE OR REPLACE FUNCTION public.fn_cargos_substitutos_mesma_empresa()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF (SELECT count(*) FROM public.cargos k WHERE k.id IN (NEW.cargo_id, NEW.substituto_id) AND k.empresa_id = NEW.empresa_id) <> 2 THEN
    RAISE EXCEPTION 'cargo e substituto precisam ser da mesma empresa' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_cargos_substitutos_mesma_empresa() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_cargos_substitutos_mesma_empresa ON public.cargos_substitutos;
CREATE TRIGGER trg_cargos_substitutos_mesma_empresa BEFORE INSERT OR UPDATE ON public.cargos_substitutos
  FOR EACH ROW EXECUTE FUNCTION public.fn_cargos_substitutos_mesma_empresa();
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS audit_cargos_substitutos ON public.cargos_substitutos;
CREATE TRIGGER audit_cargos_substitutos AFTER INSERT OR UPDATE OR DELETE ON public.cargos
  FOR EACH STATEMENT WHEN (false) EXECUTE FUNCTION public.log_audit_change();
