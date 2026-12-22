-- ============================================================================
-- Ferias: um unico vocabulario de status, do default ao trigger de transicao.
-- ----------------------------------------------------------------------------
-- O ciclo de vida de `public.ferias` e declarado em UM lugar: o mapa de
-- transicoes de `trg_ferias_status_transition`
-- (20260713124342_3f4be33a-2603-45eb-8719-65aa18ec19cc.sql:47-55), cujo estado
-- inicial e `solicitada`:
--   solicitada -> em_analise | pendente_aprovacao | aprovada | rejeitada | cancelada
--   pendente_aprovacao -> em_analise | aprovada | rejeitada | cancelada
--   em_analise -> aprovada | rejeitada | cancelada | pendente_aprovacao
--   aprovada -> agendada | em_gozo | cancelada
--   agendada -> em_gozo | cancelada
--   em_gozo -> concluida
--   vencida -> cancelada
--
-- Tres pontos do sistema contradizem esse mapa e e isso que esta migration
-- reconcilia:
--
--   1) `programacao_ferias_converter` grava `status = 'pendente'`
--      (20260723104000_77b7944b-a241-45df-86b6-823ac17eb5cf.sql:266).
--      `pendente` NAO existe no mapa de transicoes: toda ferias criada pela
--      conversao de programacao nasce num estado do qual nenhuma transicao e
--      permitida. Na pratica, programacao aprovada pelo RH virava ferias
--      travada -- nao da para analisar, aprovar nem cancelar.
--
--   2) o default da coluna `status` e um dos dois valores historicos
--      (`pendente` em 003_folha_ferias_ponto.sql:65, `programada` registrado
--      como estado de producao em 20261019000000_qa3_db_fixes.sql:12-13).
--      A tela de ferias nao envia `status` (src/hooks/useFerias.ts:24 repassa o
--      payload do formulario), portanto toda ferias criada pela interface nasce
--      com o default -- tambem fora do mapa.
--
--   3) a tabela carrega DOIS CHECKs de status (`ferias_status_check`, estreito:
--      programada|aprovada|em_gozo|concluida|cancelada; e `chk_ferias_status`,
--      largo: as 10 grafias acima). Dois CHECKs se combinam por E, entao o que
--      o banco aceita e a INTERSECAO: {aprovada, em_gozo, concluida, cancelada}.
--      Ficam de fora justamente o estado inicial (`solicitada`), `em_analise`,
--      `pendente_aprovacao`, `rejeitada`, `agendada` e `vencida` -- metade do
--      mapa de transicoes nao cabe nas constraints vigentes. Nenhuma ferias
--      consegue nascer, ser agendada, rejeitada ou vencer.
--
-- Correcao: um unico CHECK com o vocabulario do mapa, o default dentro dele e a
-- funcao gravando o estado inicial correto. Nao apaga linha, nao remove coluna,
-- nao altera policy nem grant. Idempotente.
-- ============================================================================

DO $mig$
DECLARE
  v_invalidos bigint;
  v_ciclo text[] := ARRAY[
    'solicitada','em_analise','pendente_aprovacao','aprovada','rejeitada',
    'cancelada','agendada','em_gozo','concluida','vencida'
  ];
BEGIN
  IF to_regclass('public.ferias') IS NULL THEN
    RAISE NOTICE 'public.ferias inexistente neste banco: migration inerte';
    RETURN;
  END IF;

  -- (1) O CHECK estreito sai: e ele que recusa 'cancelada' na intersecao.
  ALTER TABLE public.ferias DROP CONSTRAINT IF EXISTS ferias_status_check;

  -- (2) Um unico CHECK, com o vocabulario do mapa de transicoes.
  ALTER TABLE public.ferias DROP CONSTRAINT IF EXISTS chk_ferias_status;
  ALTER TABLE public.ferias
    ADD CONSTRAINT chk_ferias_status CHECK (
      status IS NULL OR status::text = ANY (ARRAY[
        'solicitada','em_analise','pendente_aprovacao','aprovada','rejeitada',
        'cancelada','agendada','em_gozo','concluida','vencida'
      ]::text[])
    ) NOT VALID;

  -- (3) Linhas legadas: o NOT VALID aceita o historico. Mede antes de validar;
  -- com legado fora do ciclo, avisa e deixa NOT VALID em vez de abortar o lote
  -- (a restricao ja passa a valer para toda escrita nova de qualquer forma).
  SELECT count(*) INTO v_invalidos
    FROM public.ferias
   WHERE status IS NOT NULL
     AND status::text <> ALL (v_ciclo);

  IF v_invalidos = 0 THEN
    ALTER TABLE public.ferias VALIDATE CONSTRAINT chk_ferias_status;
    RAISE NOTICE 'chk_ferias_status validada (0 linhas fora do ciclo de vida)';
  ELSE
    RAISE WARNING
      'chk_ferias_status ficou NOT VALID: % linha(s) de public.ferias usam status fora do ciclo de vida; regularizar antes do VALIDATE',
      v_invalidos;
  END IF;

  -- (4) O default passa a ser o estado inicial do mapa. Sem isso, todo INSERT
  -- sem status explicito (a tela de ferias) violaria o CHECK acima.
  ALTER TABLE public.ferias ALTER COLUMN status SET DEFAULT 'solicitada';
END
$mig$;

-- (5) A conversao de programacao em ferias passa a gravar o estado inicial do
-- mapa. Corpo re-assertado a partir de
-- 20260723104000_77b7944b-a241-45df-86b6-823ac17eb5cf.sql (unica definicao no
-- repositorio), com 'pendente' -> 'solicitada' na linha do INSERT; o resto e
-- identico, incluindo o FOR UPDATE, os tres gates de autorizacao, a exigencia
-- de `aprovado_rh`, a guarda de reconversao e o registro em audit_log_unified.
CREATE OR REPLACE FUNCTION public.programacao_ferias_converter(_id UUID)
RETURNS public.ferias
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  r public.ferias_programacao;
  v_ferias public.ferias;
  v_inicio DATE;
  v_fim DATE;
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas RH/Admin pode converter' USING ERRCODE='42501';
  END IF;
  IF r.status <> 'aprovado_rh' THEN
    RAISE EXCEPTION 'Só é possível converter após aprovação do RH (status atual: %)', r.status USING ERRCODE='22023';
  END IF;
  IF r.ferias_id IS NOT NULL THEN
    RAISE EXCEPTION 'Programação já convertida' USING ERRCODE='22023';
  END IF;

  v_inicio := COALESCE(r.data_inicio_prevista, make_date(r.ano, r.mes_previsto, 1));
  v_fim    := COALESCE(r.data_fim_prevista, (v_inicio + (r.dias_previstos - 1) * INTERVAL '1 day')::date);

  INSERT INTO public.ferias (empresa_id, colaborador_id, periodo_aquisitivo_id, data_inicio, data_fim, dias_abono, status)
  VALUES (r.empresa_id, r.colaborador_id, r.periodo_aquisitivo_id, v_inicio, v_fim, 0, 'solicitada')
  RETURNING * INTO v_ferias;

  UPDATE public.ferias_programacao
     SET status = 'convertido', ferias_id = v_ferias.id
   WHERE id = _id;

  INSERT INTO public.audit_log_unified(entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', _id, 'CONVERTER', auth.uid(), r.empresa_id,
          jsonb_build_object('ferias_id', v_ferias.id));

  RETURN v_ferias;
END $$;

-- Mesmos grants da definicao original: a funcao nao fica aberta a anon.
REVOKE ALL ON FUNCTION public.programacao_ferias_converter(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.programacao_ferias_converter(UUID) TO authenticated;
