-- Liga a deteccao de fraude de ponto que ja existe e nunca foi acionada.
--
-- O DEFEITO, medido no schema canonico (supabase/baseline/20260831_canonical).
-- A funcao `public.detectar_fraude_ponto(_batida_id, _colaborador_id,
-- _lat_nova, _lng_nova, _time_nova)` existe desde antes de 31/08/2026, compara
-- a batida nova com a ultima do mesmo colaborador nas 12h anteriores e, se a
-- velocidade implicita passar de 1000 km/h, grava um `security_alerts`
-- ('PONTO_VELOCIDADE_IMPOSSIVEL') e marca `batidas_ponto.anomalia_detectada`.
-- Nenhum trigger, Edge Function, cron ou chamada de RPC a aciona — confirmado
-- por grep em todo `supabase/migrations/*.sql` e `supabase/baseline`: o unico
-- `detectar_fraude_ponto(` fora do proprio `CREATE FUNCTION` e o `ALTER
-- FUNCTION ... OWNER`. A tabela `security_alerts` ja tem tela viva
-- (`src/pages/SegurancaPage.tsx`, `src/pages/AdminSecurityPage.tsx`,
-- `src/services/securityService.ts`): o alerta so nunca chega la porque nunca
-- e gerado.
--
-- O QUE ENTRA. So a trigger — nenhuma regra de negocio nova, nenhuma mudanca
-- de RLS ou de politica de seguranca: o limiar de 1000 km/h e a logica de
-- distancia continuam exatamente os da funcao original, que nao e tocada.
--
-- Verificado ao vivo (PostgreSQL 16 local, schema minimo de
-- `batidas_ponto`/`security_alerts`/`detectar_fraude_ponto` replicado do
-- canonico), quatro cenarios:
--   (a) duas batidas normais, mesmo local, 1h de intervalo -> 0 alertas;
--   (b) Sao Paulo -> Rio de Janeiro (~392km) em 5 minutos (4701 km/h) -> 1
--       alerta PONTO_VELOCIDADE_IMPOSSIVEL, so a segunda batida marcada
--       anomalia_detectada=true;
--   (c) mesmo par de coordenadas do cenario (b), mas com 13h de intervalo ->
--       nenhum alerta novo (janela de 12h respeitada);
--   (d) duas batidas com latitude/longitude NULL (registro manual sem geo) ->
--       sem erro, sem alerta (a funcao original ja guarda com `IS NOT NULL`).
--
-- Rollback (este repo nao usa supabase/rollbacks):
--   DROP TRIGGER trigger_detectar_fraude_ponto ON public.batidas_ponto;
--   DROP FUNCTION public.trg_detectar_fraude_ponto();
-- Nenhum dado existente e alterado: a trigger só roda em INSERT novo.

CREATE OR REPLACE FUNCTION public.trg_detectar_fraude_ponto() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM public.detectar_fraude_ponto(NEW.id, NEW.colaborador_id, NEW.latitude, NEW.longitude, NEW.created_at);
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.trg_detectar_fraude_ponto() IS
  'Aciona public.detectar_fraude_ponto() a cada INSERT em batidas_ponto. A funcao de deteccao existia desde antes de 31/08/2026 sem nenhum chamador.';

DROP TRIGGER IF EXISTS trigger_detectar_fraude_ponto ON public.batidas_ponto;
CREATE TRIGGER trigger_detectar_fraude_ponto
  AFTER INSERT ON public.batidas_ponto
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_detectar_fraude_ponto();
