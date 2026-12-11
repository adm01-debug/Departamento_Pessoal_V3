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
-- ============================================================================

DO $mig$
DECLARE
  v_check_invalido boolean;
  v_tem_trigger boolean;
  v_regularizadas integer;
BEGIN
  IF to_regclass('public.ferias') IS NULL THEN
    RAISE NOTICE 'public.ferias inexistente neste banco: migration inerte';
    RETURN;
  END IF;

  -- O trigger `ferias_status_transition`
  -- (20260713124342_3f4be33a-2603-45eb-8719-65aa18ec19cc.sql:59-60) valida a
  -- transicao pelo mapa do ciclo de vida, e o mapa nao tem saida de
  -- 'pendente' -- e exatamente por isso que estas linhas estao travadas. Sem
  -- desligar o trigger, esta propria migration morre com
  -- "Transicao de status invalida em ferias: pendente -> solicitada
  -- (permitidas: [])" e derruba o lote inteiro (medido no dry-run do
  -- canonical-migrations, run 48775720906, 11/12/2026).
  --
  -- O mapa NAO muda: ele e a declaracao unica do ciclo de vida
  -- (20261201143000, cabecalho). A excecao vale so para esta correcao de dado
  -- legado: DISABLE, UPDATE e ENABLE acontecem dentro do mesmo DO, que e um
  -- unico statement -- se qualquer passo falhar, o rollback religa o trigger.
  SELECT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.ferias'::regclass
       AND tgname = 'ferias_status_transition'
       AND NOT tgisinternal
  ) INTO v_tem_trigger;

  IF v_tem_trigger THEN
    EXECUTE 'ALTER TABLE public.ferias DISABLE TRIGGER ferias_status_transition';
  END IF;

  UPDATE public.ferias
     SET status = 'solicitada'
   WHERE status = 'pendente';

  GET DIAGNOSTICS v_regularizadas = ROW_COUNT;

  IF v_tem_trigger THEN
    EXECUTE 'ALTER TABLE public.ferias ENABLE TRIGGER ferias_status_transition';
  END IF;

  RAISE NOTICE 'ferias: % linha(s) com status legado pendente regularizadas para solicitada', v_regularizadas;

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
