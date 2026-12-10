-- P5-077 (follow-up) — liga o refresh das materialized views de passivo
-- trabalhista, que ficou pronto mas nunca foi ativado.
--
-- Achado pela auditoria de funções órfãs: public.refresh_passivo_trabalhista()
-- (20260725130000_p5_077_passivo_trabalhista.sql:190) faz REFRESH MATERIALIZED
-- VIEW CONCURRENTLY de mv_saldo_ferias/mv_provisao_13/mv_fgts_passivo/
-- mv_passivo_trabalhista — as 4 MVs que alimentam public.v_passivo_summary.
-- Todas as 4 foram criadas com `WITH NO DATA` (mesma migration) e a própria
-- migration já deixou o cron pronto, só COMENTADO como placeholder
-- ("-- ATIVAR APÓS validação em staging"). Sem isso, as MVs nunca saem de
-- WITH NO DATA e qualquer leitura delas falha ou retorna vazio para sempre —
-- não é órfã por acidente, é um ponto de extensão deliberado e esquecido.
--
-- Fuso: o comentário original pedia "23h BRT". BRT = UTC-3, então 23h BRT é
-- 02h UTC do dia seguinte — '0 2 * * *', não '0 23 * * *' como estava no
-- placeholder (que seria 20h BRT). Corrigido aqui.
--
-- CORREÇÃO (achada só depois de escrever esta migration, registrada aqui
-- para não enganar quem ler depois): a tela /passivo-trabalhista
-- (src/pages/PassivoTrabalhistaPage.tsx) JÁ EXISTE, está roteada e no ar
-- desde 23/05/2026 — ANTES desta migration (25/07). Ela calcula o passivo
-- no cliente (ferias + provisoes_mensais + v_colaboradores_pii_projetada),
-- com mais detalhe por colaborador (dias em atraso, projeção, divergências)
-- do que v_passivo_summary oferece (só agregado por empresa). Esta migration
-- NÃO fecha lacuna de UI nenhuma — as 4 MVs continuam sem consumidor real.
-- Ligar o cron aqui é só higiene de infra dormente (mantém o que já existe
-- coerente, sem custo relevante); decidir se a camada de MV deve ganhar um
-- consumidor (relatório/export diferente) ou ser removida é do dono —
-- registrado como pendência separada, não decidido nesta migration.
--
-- pg_cron já habilitado desde 20260619153616; não recria a extensão.
--
-- Fail-closed: se o bloco DO não puder aplicar, a migration aborta.

BEGIN;

DO $passivo_cron$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    RAISE EXCEPTION 'pg_cron nao habilitado — refresh_passivo_trabalhista nao pode ser agendado.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'refresh_passivo_trabalhista'
  ) THEN
    RAISE EXCEPTION 'public.refresh_passivo_trabalhista() nao existe — aplique 20260725130000 primeiro.';
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-passivo-23h') THEN
    PERFORM cron.unschedule('refresh-passivo-23h');
  END IF;

  PERFORM cron.schedule(
    'refresh-passivo-23h',
    '0 2 * * *',
    $job$ SELECT public.refresh_passivo_trabalhista(); $job$
  );
END;
$passivo_cron$;

COMMIT;
