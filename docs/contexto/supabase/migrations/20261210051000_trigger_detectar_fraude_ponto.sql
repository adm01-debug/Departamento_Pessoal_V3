-- Liga a deteccao de fraude de ponto que ja existe e nunca foi acionada.
--
-- O DEFEITO, medido no schema canonico (supabase/baseline/20260831_canonical):
-- a funcao `public.detectar_fraude_ponto(_batida_id, _colaborador_id,
-- _lat_nova, _lng_nova, _time_nova)` existe desde antes de 31/08/2026, compara
-- a batida nova com a ultima do mesmo colaborador nas 12h anteriores e, se a
-- velocidade implicita passar de 1000 km/h, grava um `security_alerts`
-- ('PONTO_VELOCIDADE_IMPOSSIVEL') e marca `batidas_ponto.anomalia_detectada`.
-- Nenhum trigger, Edge Function, cron ou chamada de RPC a aciona -- o unico
-- `detectar_fraude_ponto(` fora do proprio `CREATE FUNCTION` era o `ALTER
-- FUNCTION ... OWNER`. A tabela `security_alerts` ja tem tela viva
-- (`src/pages/SegurancaPage.tsx`, `src/services/securityService.ts`): o alerta
-- so nunca chega la porque nunca e gerado.
--
-- O QUE ENTRA. So a trigger -- nenhuma regra de negocio nova, nenhuma mudanca
-- de RLS. O limiar de 1000 km/h e a logica de distancia continuam exatamente
-- os da funcao original, que nao e tocada.
--
-- CORRECAO CRITICA em relacao ao rascunho original (PR #1365), medida ao vivo
-- em producao: `authenticated` tem INSERT em `public.batidas_ponto` (policy
-- `bp_ins_role_gate`) e o ponto e registrado pelo cliente Supabase
-- (`src/services/batidasPontoService.ts`), mas `authenticated`/`anon` NAO tem
-- EXECUTE em `public.detectar_fraude_ponto` (acl = postgres, service_role,
-- dp_mcp_role). Uma trigger que chamasse a funcao com o privilegio do usuario
-- corrente derrubaria TODO registro de ponto com
-- `permission denied for function detectar_fraude_ponto` (42501). Por isso o
-- wrapper abaixo e SECURITY DEFINER com `search_path` fixado: trigger function
-- nao passa por checagem de EXECUTE quando e disparada pelo sistema, e o
-- EXECUTE direto fica revogado de PUBLIC/anon/authenticated.
--
-- Rollback (este repo nao usa supabase/rollbacks):
--   DROP TRIGGER trigger_detectar_fraude_ponto ON public.batidas_ponto;
--   DROP FUNCTION public.trg_detectar_fraude_ponto();
-- Nenhum dado existente e alterado: a trigger so roda em INSERT novo.

DO $migration$
BEGIN
  IF to_regprocedure('public.detectar_fraude_ponto(uuid,uuid,numeric,numeric,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'public.detectar_fraude_ponto(...) ausente -- estado vivo diverge do esperado.';
  END IF;

  IF to_regclass('public.batidas_ponto') IS NULL OR to_regclass('public.security_alerts') IS NULL THEN
    RAISE EXCEPTION 'public.batidas_ponto ou public.security_alerts ausente -- estado vivo diverge do esperado.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'batidas_ponto'
       AND column_name = 'anomalia_detectada'
  ) THEN
    RAISE EXCEPTION 'public.batidas_ponto.anomalia_detectada ausente -- a funcao original falharia dentro da trigger.';
  END IF;
END
$migration$;

CREATE OR REPLACE FUNCTION public.trg_detectar_fraude_ponto() RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM public.detectar_fraude_ponto(NEW.id, NEW.colaborador_id, NEW.latitude, NEW.longitude, NEW.created_at);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_detectar_fraude_ponto() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.trg_detectar_fraude_ponto() IS
  'Aciona public.detectar_fraude_ponto() a cada INSERT em batidas_ponto. SECURITY DEFINER porque a funcao de deteccao nao e executavel por authenticated/anon (que registram ponto).';

DROP TRIGGER IF EXISTS trigger_detectar_fraude_ponto ON public.batidas_ponto;
CREATE TRIGGER trigger_detectar_fraude_ponto
  AFTER INSERT ON public.batidas_ponto
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_detectar_fraude_ponto();
