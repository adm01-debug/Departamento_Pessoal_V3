-- Etapa 138 (RN-21, docs/qa/04-PLANO.md:3251): exigir vinculo ativo para
-- aprovar, agendar ou calcular ferias.
--
-- Problema: uma solicitacao de ferias criada ANTES do desligamento continua
-- aprovavel, agendavel e calculavel depois que o colaborador saiu, sem
-- bloqueio em banco. src/services/feriasService.ts ja tem a trava de
-- servico (exigirVinculoAtivo / exigirVinculoAtivoDaSolicitacao, chamada em
-- aprovar/aprovarGestor/aprovarRH) -- esta migration fecha a mesma regra em
-- nivel de banco, que vale para qualquer caminho de escrita (inclusive a
-- edge calcular-ferias, que roda como service_role e grava valor_ferias/
-- valor_terco direto na linha).
--
-- Padrao copiado de registrar_batida_ponto
-- (20260728220146_f687c8e6-2691-473e-ab7e-d2a2fd9aafb9.sql:68-71): checa
-- colaboradores.status = 'desligado' e levanta excecao, sem exceção para
-- service_role -- e deliberado, porque a edge calcular-ferias e justamente
-- um dos caminhos que esta etapa precisa fechar.
--
-- Cancelamento e sempre permitido (mesmo com o colaborador desligado): sem
-- essa valvula o RH nao consegue limpar a pendencia de quem ja saiu.
--
-- Fora de escopo, de proposito (ver "Nao tocar" da etapa no plano):
--   - ferias proporcionais da rescisao (src/utils/rescisaoCalc.ts) nao
--     escrevem na tabela public.ferias, entao este gatilho nao as alcanca;
--   - fn_update_ferias_status_by_date (auto-transicao de status por data)
--     hoje esta quebrada em producao (achado H-AGD-03,
--     docs/auditoria/LEVANTAMENTO_PENDENCIAS_2026-10-12/anexo-H...md:164 --
--     chamada via SELECT numa funcao de trigger, falha 7/7) e por isso nao
--     interage com este gatilho agora. Se aquele job for corrigido depois,
--     ele vai precisar gravar status de ferias ja aprovadas antes do
--     desligamento (ex.: a-gozar -> em_gozo -> concluida) e ESTE gatilho vai
--     bloquear, porque nao e cancelamento -- registrar como pendencia a
--     tratar junto da correcao do H-AGD-03, nao aqui.

CREATE OR REPLACE FUNCTION public.ferias_exigir_vinculo_ativo()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_status text;
BEGIN
  -- Cancelamento sempre permitido, mesmo com o colaborador desligado.
  IF NEW.cancelado IS TRUE OR NEW.status = 'cancelada' THEN
    RETURN NEW;
  END IF;

  SELECT c.status::text INTO v_status
    FROM public.colaboradores c
   WHERE c.id = NEW.colaborador_id;

  IF v_status = 'desligado' THEN
    RAISE EXCEPTION 'Colaborador desligado nao pode ter ferias criadas, aprovadas, agendadas ou calculadas'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.ferias_exigir_vinculo_ativo() IS
  'Etapa 138 (RN-21): trava de ultima linha em public.ferias -- bloqueia INSERT/UPDATE para colaborador desligado, exceto cancelamento. Reforca em nivel de banco o que feriasService.exigirVinculoAtivo ja garante no servico.';

REVOKE ALL ON FUNCTION public.ferias_exigir_vinculo_ativo() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_ferias_exigir_vinculo_ativo ON public.ferias;
CREATE TRIGGER trg_ferias_exigir_vinculo_ativo
  BEFORE INSERT OR UPDATE ON public.ferias
  FOR EACH ROW
  EXECUTE FUNCTION public.ferias_exigir_vinculo_ativo();

-- Pos-condicao: trigger no formato certo (BEFORE INSERT OR UPDATE FOR EACH ROW).
DO $pos$
DECLARE
  v_bits int;
BEGIN
  SELECT t.tgtype INTO v_bits
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'ferias'
    AND t.tgname = 'trg_ferias_exigir_vinculo_ativo'
    AND NOT t.tgisinternal;

  IF v_bits IS NULL THEN
    RAISE EXCEPTION 'pos-condicao: trigger trg_ferias_exigir_vinculo_ativo nao existe';
  END IF;
  -- 1 = FOR EACH ROW, 2 = BEFORE, 4 = INSERT, 16 = UPDATE
  IF (v_bits & 1) = 0 OR (v_bits & 2) = 0 OR (v_bits & 4) = 0 OR (v_bits & 16) = 0 THEN
    RAISE EXCEPTION 'pos-condicao: trigger nao e BEFORE INSERT OR UPDATE FOR EACH ROW (tgtype %)', v_bits;
  END IF;
END
$pos$;
