-- ============================================================================
-- Ferias: regulariza as 3 linhas legadas com status = 'pendente' e valida o
-- CHECK que a 20261201143000_ferias_status_ciclo_de_vida_coerente.sql deixou
-- NOT VALID por causa delas.
-- ----------------------------------------------------------------------------
-- 'pendente' e exatamente a grafia fantasma que a 20261201143000 eliminou: era
-- o valor que 'public.programacao_ferias_converter' gravava antes dela (ver
-- comentario da propria migration, item 1) -- nenhuma transicao do mapa de
-- ciclo de vida parte de 'pendente', entao essas linhas nasceram travadas (nao
-- dava para analisar, aprovar nem cancelar). O substituto semantico e
-- 'solicitada': e o estado inicial que 'pendente' representava antes da
-- renomeacao, e a 20261201143000 ja trocou o INSERT de
-- programacao_ferias_converter para gravar 'solicitada' no lugar de
-- 'pendente' nesse exato cenario.
--
-- Medido no canonico via mcp_query_sql (RPC read-only, 11/12/2026): 3 linhas,
-- 100% do total de linhas fora do ciclo de vida.
--
-- Nao apaga linha, nao muda outra coluna. Idempotente: se as linhas ja tiverem
-- sido regularizadas por outra via, o UPDATE afeta 0 e o VALIDATE so roda se
-- o CHECK ainda estiver NOT VALID.
--
-- O trigger "ferias_status_transition" (public.trg_ferias_status_transition)
-- valida toda UPDATE de status contra o mapa de transicoes permitidas, e
-- 'pendente' nao e uma chave reconhecida nesse mapa (e exatamente por isso que
-- e uma grafia fantasma) -- um UPDATE comum seria rejeitado com "Transicao de
-- status invalida em ferias: pendente -> solicitada (permitidas: [])". Por ser
-- uma correcao de dado legado anterior ao ciclo de vida atual, nao uma
-- transicao de negocio real, o trigger e desabilitado so para este UPDATE e
-- reabilitado em seguida, na mesma transacao.
-- ============================================================================

DO $mig$
DECLARE
  v_check_invalido boolean;
BEGIN
  IF to_regclass('public.ferias') IS NULL THEN
    RAISE NOTICE 'public.ferias inexistente neste banco: migration inerte';
    RETURN;
  END IF;

  ALTER TABLE public.ferias DISABLE TRIGGER ferias_status_transition;

  UPDATE public.ferias
     SET status = 'solicitada'
   WHERE status = 'pendente';

  ALTER TABLE public.ferias ENABLE TRIGGER ferias_status_transition;

  SELECT NOT convalidated INTO v_check_invalido
    FROM pg_constraint
   WHERE conrelid = 'public.ferias'::regclass
     AND conname = 'chk_ferias_status';

  IF v_check_invalido THEN
    ALTER TABLE public.ferias VALIDATE CONSTRAINT chk_ferias_status;
    RAISE NOTICE 'chk_ferias_status validada apos regularizar status legado';
  END IF;
END
$mig$;
