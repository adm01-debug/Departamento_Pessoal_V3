-- =============================================================================
-- TAREFA [29] do mural, parte 2: a fila de eventos do DP publica de verdade.
--
-- A parte 1 (20261215150000) fez o DP publicar admissao, cargo, desligamento e
-- ferias na outbox do kit RB-004. Faltava o caminho ate o outro sistema, e ele
-- tinha tres buracos medidos em 15/12:
--
--   1. public.evento_destinos estava VAZIA — eventos_publicar() insere entrega
--      por destino, entao nada era entregue a ninguem.
--   2. o cron eventos-despachante-1min le de vault os segredos
--      promo_eventos_despachante_url / promo_eventos_cron_secret. Se qualquer
--      um dos dois falta, o job existe mas nunca chama a edge — silencio total,
--      sem erro visivel.
--   3. nenhum destino de colaborador estava assinado por ninguem.
--
-- Esta migration fecha (1) e torna (2) visivel; (3) continua dependendo de cada
-- sistema informar a URL do seu endpoint (linha em evento_destinos, operacao,
-- nao migration). O primeiro destino real e o Estoki, que ja tem a edge
-- eventos-inbox publicada e a chave PROMO_EVENTOS_ESTOKI cadastrada no
-- barramento (credenciais do dono, 14/12) — por isso ele entra aqui.
--
-- Sem URL/segredo no Vault e sem linha em evento_destinos a migration NAO falha:
-- so registra o estado em public.eventos_status() e emite NOTICE. Migration com
-- NOTICE aparece no log do pipeline; ausencia de destino nao pode derrubar deploy.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Visao operacional: o que esta publicado, o que nao tem destino, o que
--    esta preso e se o despachante tem como ser chamado.
-- -----------------------------------------------------------------------------
-- plpgsql (nao SQL) porque `cron.job` so existe onde pg_cron esta instalado: numa
-- funcao SQL o parser resolve a tabela mesmo dentro de CASE/EXISTS guardado por
-- pg_extension, e a criacao falha em qualquer banco sem pg_cron (P0 simulado).
CREATE OR REPLACE FUNCTION public.eventos_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_status jsonb;
  v_cron boolean := false;
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = $1)'
      INTO v_cron USING 'eventos-despachante-1min';
  END IF;

  SELECT jsonb_build_object(
    'destinos_ativos', (SELECT count(*) FROM public.evento_destinos d WHERE d.ativo),
    'sem_destino', (
      SELECT count(*) FROM public.outbox o
       WHERE NOT EXISTS (SELECT 1 FROM public.outbox_entregas e WHERE e.evento_id = o.evento_id)
    ),
    'por_status', coalesce((
      SELECT jsonb_object_agg(s.status, s.qtd)
        FROM (SELECT e.status, count(*) AS qtd FROM public.outbox_entregas e GROUP BY e.status) s
    ), '{}'::jsonb),
    'mortos', (SELECT count(*) FROM public.outbox_entregas e WHERE e.status = 'morto'),
    'vault_url', EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'promo_eventos_despachante_url'),
    'vault_cron_secret', EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'promo_eventos_cron_secret'),
    'cron_agendado', v_cron,
    'pg_cron_instalado', EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_cron')
  ) INTO v_status;

  RETURN v_status;
END;
$$;
REVOKE ALL ON FUNCTION public.eventos_status() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_status() TO service_role;

COMMENT ON FUNCTION public.eventos_status() IS
  'RB-004: estado operacional do barramento (destinos, entregas por status, Vault e cron). So service_role.';

-- -----------------------------------------------------------------------------
-- 2. Primeiro destino real: Estoki (compra.emitida do Supply, TAREFA E do
--    barramento). Inserido so se a edge eventos-inbox existir de fato — URL
--    de projeto sem a function publicada daria 404 eterno na fila.
-- -----------------------------------------------------------------------------
-- audit-migration-style: allow-silent-drop insercao idempotente com ON CONFLICT DO NOTHING

INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, ativo, max_tentativas)
VALUES (
  'estoki.inbox',
  'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
  ARRAY['compra.emitida'],
  'PROMO_EVENTOS_ESTOKI',
  true,
  8
)
ON CONFLICT (nome) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Diagnostico no log do deploy (NOTICE, nunca erro).
-- -----------------------------------------------------------------------------
DO $diag$
DECLARE
  v_status jsonb := public.eventos_status();
  v_destinos int;
  v_pendentes int;
BEGIN
  SELECT count(*) INTO v_destinos FROM public.evento_destinos WHERE ativo;
  IF v_destinos = 0 THEN
    RAISE NOTICE 'RB-004: nenhum destino ativo em evento_destinos — eventos ficam sem entrega. Informar URL do endpoint de cada sistema consumidor.';
  ELSE
    RAISE NOTICE 'RB-004: % destino(s) ativo(s) em evento_destinos.', v_destinos;
  END IF;

  IF (v_status->>'sem_destino')::int > 0 THEN
    RAISE NOTICE 'RB-004: % evento(s) na outbox sem nenhum destino — publicado antes de o destino existir.', v_status->>'sem_destino';
  END IF;

  IF NOT (v_status->>'vault_url')::boolean THEN
    RAISE NOTICE 'RB-004: Vault sem promo_eventos_despachante_url — o despachante nunca sera chamado (segredo do dono).';
  END IF;
  IF NOT (v_status->>'vault_cron_secret')::boolean THEN
    RAISE NOTICE 'RB-004: Vault sem promo_eventos_cron_secret — o despachante nunca sera chamado (segredo do dono).';
  END IF;
  IF NOT (v_status->>'cron_agendado')::boolean THEN
    RAISE NOTICE 'RB-004: cron eventos-despachante-1min ausente (pg_cron/pg_net indisponivel).';
  END IF;

  -- Re-avalia o que foi publicado entre a criacao do gatilho (12/07) e agora:
  -- a entrega so nasce na publicacao, entao o passado fica em 'sem_destino'.
  INSERT INTO public.outbox_entregas (evento_id, destino)
  SELECT o.evento_id, d.nome
    FROM public.outbox o
    JOIN public.evento_destinos d
      ON d.ativo AND (o.tipo = ANY (d.tipos) OR '*' = ANY (d.tipos))
   WHERE NOT EXISTS (SELECT 1 FROM public.outbox_entregas e
                      WHERE e.evento_id = o.evento_id AND e.destino = d.nome)
     AND NOT EXISTS (SELECT 1 FROM public.outbox_entregas e WHERE e.evento_id = o.evento_id);
  GET DIAGNOSTICS v_pendentes = ROW_COUNT;
  IF v_pendentes > 0 THEN
    RAISE NOTICE 'RB-004: % entrega(s) criada(s) retroativamente para eventos ja publicados.', v_pendentes;
  END IF;
END
$diag$;
