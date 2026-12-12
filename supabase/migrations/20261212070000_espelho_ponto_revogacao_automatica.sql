-- Etapa 308 / CEN-24 e CEN-25 — o espelho de ponto assinado não vale como prova
-- porque nada acontece quando uma batida da competência muda depois da
-- assinatura. Medido ao vivo em 13/12/2026 (somente leitura):
--
--   SELECT count(*) FROM public.ponto_espelhos_assinados;         -- 0 linhas
--   SELECT tgname ... FROM pg_trigger WHERE relname='batidas_ponto';
--   -> 12 gatilhos, nenhum ligado à assinatura do espelho
--   SELECT prosrc FROM pg_proc WHERE proname='verificar_espelho_ponto';
--   -> só recalcula o hash quando alguém chama
--
-- Ou seja: a assinatura é um instantâneo verificável sob demanda, sem
-- acoplamento com a tabela que ela sela. A tela já sabe exibir o estado
-- "Revogado" e já tem o botão de revogar com motivo
-- (src/components/ponto/EspelhosAssinadosPanel.tsx:236-345) — o que faltava era
-- a reação automática à alteração.
--
-- Escolha: revogar, não bloquear. Ajuste de ponto é fluxo legítimo e existe na
-- modelagem (`batidas_ponto.ajustado/ajustado_por/motivo_ajuste`); um
-- RAISE EXCEPTION aqui travaria a correção de erro de marcação. Revogar
-- preserva o ajuste e retira o valor de prova do espelho, registrando o motivo.
--
-- `revogado_por_user_id` é NOT NULL e não tem FK (conferido em
-- pg_constraint: só a PK e a FK de espelho_id). A revogação automática pode
-- acontecer sem usuário autenticado — sincronização offline e coletor REP
-- gravam batida com service_role, onde auth.uid() é NULL. Sem o DROP NOT
-- NULL abaixo, o INSERT em ponto_espelhos_revogacoes falharia dentro do
-- gatilho e derrubaria a gravação da batida. NULL passa a significar
-- "revogação automática, sem usuário" e o motivo registra o fato.
--
-- O gatilho só consulta quando existe espelho assinado e ainda válido para o
-- colaborador + competência da linha, e essa busca usa o índice parcial
-- já existente `uq_espelho_colab_competencia` (colaborador_id, competencia)
-- WHERE revogado_em IS NULL — nenhum índice novo. Batida de competência sem
-- espelho (o caso normal) custa uma busca indexada que volta vazia.
--
-- Falha fechada: aborta se as tabelas ou a função de role não existirem.
-- Rollback:
--   DROP TRIGGER IF EXISTS trg_revogar_espelho_ao_alterar_batida ON public.batidas_ponto;
--   DROP FUNCTION IF EXISTS public.fn_revogar_espelho_ao_alterar_batida();
--   ALTER TABLE public.ponto_espelhos_revogacoes ALTER COLUMN revogado_por_user_id SET NOT NULL;
--   (o SET NOT NULL de volta só roda depois de limpar as revogações automáticas
--    que ficaram com usuário NULL)


DO $$
BEGIN
  IF to_regclass('public.batidas_ponto') IS NULL THEN
    RAISE EXCEPTION 'batidas_ponto ausente: migration 20261212070000 nao pode ser aplicada';
  END IF;
  IF to_regclass('public.ponto_espelhos_assinados') IS NULL THEN
    RAISE EXCEPTION 'ponto_espelhos_assinados ausente: migration 20261212070000 nao pode ser aplicada';
  END IF;
  IF to_regclass('public.ponto_espelhos_revogacoes') IS NULL THEN
    RAISE EXCEPTION 'ponto_espelhos_revogacoes ausente: migration 20261212070000 nao pode ser aplicada';
  END IF;
  IF to_regprocedure('public.verificar_espelho_ponto(uuid)') IS NULL THEN
    RAISE EXCEPTION 'verificar_espelho_ponto(uuid) ausente: premissa da etapa 308 nao vale, confirmar antes de reaplicar';
  END IF;
END $$;

ALTER TABLE public.ponto_espelhos_revogacoes
  ALTER COLUMN revogado_por_user_id DROP NOT NULL;

COMMENT ON COLUMN public.ponto_espelhos_revogacoes.revogado_por_user_id IS
  'Usuario que revogou. NULL = revogacao automatica sem usuario autenticado (gatilho trg_revogar_espelho_ao_alterar_batida, etapa 308); o motivo registra a causa.';

CREATE OR REPLACE FUNCTION public.fn_revogar_espelho_ao_alterar_batida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_colaborador uuid;
  v_data        date;
  v_espelho     public.ponto_espelhos_assinados%ROWTYPE;
  v_autor       uuid;
BEGIN
  v_colaborador := COALESCE(NEW.colaborador_id, OLD.colaborador_id);
  v_data        := COALESCE(NEW.data, OLD.data);

  -- Sem colaborador ou sem data nao ha competencia derivavel: nada a revogar.
  IF v_colaborador IS NULL OR v_data IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_espelho
    FROM public.ponto_espelhos_assinados e
   WHERE e.colaborador_id = v_colaborador
     AND e.revogado_em IS NULL
     AND (
           e.competencia = to_char(v_data, 'YYYY-MM')
           OR (e.competencia IS NULL AND v_data BETWEEN e.periodo_inicio AND e.periodo_fim)
         )
   ORDER BY e.created_at DESC NULLS LAST, e.id
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_autor := COALESCE(auth.uid(), v_espelho.assinado_por_user_id);

  INSERT INTO public.ponto_espelhos_revogacoes (
    espelho_id, revogado_por_user_id, motivo
  ) VALUES (
    v_espelho.id, v_autor, 'Revogacao automatica: batida da competencia alterada'
  );

  UPDATE public.ponto_espelhos_assinados
     SET revogado_em = now()
   WHERE id = v_espelho.id
     AND revogado_em IS NULL;

  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_revogar_espelho_ao_alterar_batida() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_revogar_espelho_ao_alterar_batida ON public.batidas_ponto;

-- A batida do relogio nao pode ser apagada nem alterada (proteger_batida_relogio)
-- e nenhuma batida pode ser apagada (proibir_delete_ponto, Portaria 671), entao
-- DELETE e UPDATE-de-relogio nunca chegam aqui. Os tres verbos ficam no gatilho
-- porque essas guardas sao decisoes de produto que podem mudar; se mudarem, a
-- revogacao continua valendo sem precisar de migration nova.
CREATE TRIGGER trg_revogar_espelho_ao_alterar_batida
  AFTER INSERT OR UPDATE OR DELETE ON public.batidas_ponto
  FOR EACH ROW EXECUTE FUNCTION public.fn_revogar_espelho_ao_alterar_batida();
