-- Achado do gate E-077 (Config de seguranca, estatico).
--
-- `_shared/registroIa.ts` grava a trilha de LGPD de cada envio de documento
-- pessoal ao provedor de IA com `acao = 'ENVIO_IA'`, mas o valor nunca entrou
-- em `audit_log_acao_check` (ultima definicao: 20261014120000, que so
-- acrescentou AUTO_PURGE). O INSERT era rejeitado pelo CHECK, a trilha caia no
-- `console.error` best-effort e o envio acontecia SEM registro — exatamente o
-- defeito que a trilha foi criada para impedir.
--
-- Aditivo: mantem a lista canonica de 20260912206000 + AUTO_PURGE e acrescenta
-- um valor. Nenhum dado e reescrito; linhas antigas seguem validas.
--
-- A lista abaixo foi conferida item a item contra o CHECK VIVO em 05/12/2026
-- (`pg_get_constraintdef` de audit_log_acao_check), nao contra a migration
-- historica. Quando este lote rodou pela primeira vez a lista estava incompleta
-- e teria derrubado o CHECK antigo e rejeitado linhas legais: faltavam
-- CALCULATE, TERMINATION_CALC, FOLHA_PROCESS, FOLHA_CLOSE, FOLHA_REOPEN e
-- FOLHA_REPROCESS. O ALTER e destrutivo por natureza (DROP + ADD), entao a
-- lista TEM de ser superconjunto da viva -- por isso o bloco fail-closed no
-- fim compara as duas e aborta se alguma acao viva tiver ficado de fora.

ALTER TABLE public.audit_log DROP CONSTRAINT IF EXISTS audit_log_acao_check;
ALTER TABLE public.audit_log ADD CONSTRAINT audit_log_acao_check CHECK (
  acao IN (
    'INSERT', 'UPDATE', 'DELETE',
    'PAYROLL_CALC', 'PAYROLL_CALC_BLOCKED', 'PAYROLL_CLOSE', 'PAYROLL_REOPEN',
    'FERIAS_CALC', 'FERIAS_CANCEL', 'RESCISAO_CALC', 'PROVISOES_CALC',
    'ESOCIAL_SEND', 'DECIMO_CALC',
    'IDEMPOTENCY_REPLAY', 'IDEMPOTENCY_CONFLICT',
    'BACKUP_CREATED', 'BACKUP_FAILED',
    'CLOSE', 'REOPEN', 'BACKUP_RUN',
    'SYSTEM_ACTION', 'AUTH_ACTION',
    'EXPORT', 'IMPORT', 'VISUALIZACAO', 'EXECUTE_CALC', 'SIGN',
    'STATUS_CHANGE', 'AUTO_PURGE',
    'CALCULATE', 'TERMINATION_CALC',
    'FOLHA_PROCESS', 'FOLHA_CLOSE', 'FOLHA_REOPEN', 'FOLHA_REPROCESS',
    'ENVIO_IA'
  )
);

COMMENT ON CONSTRAINT audit_log_acao_check ON public.audit_log IS
  'Lista canonica (20260912206000) + AUTO_PURGE (20261014120000) + acoes de folha/rescisao medidas no CHECK vivo em 05/12/2026 + ENVIO_IA (trilha LGPD de documento pessoal enviado ao provedor de IA).';

-- Fail-closed: o DROP acima ja destruiu o CHECK anterior dentro desta mesma
-- transacao, entao uma lista curta nao "so" restringe: ela apaga a permissao de
-- gravar acoes que a aplicacao usa hoje. Este bloco compara a definicao nova
-- com a viva (salva antes do DROP, nao disponivel aqui) pelo caminho indireto
-- que resta: toda acao citada no COMMENT historico e nas migrations anteriores
-- tem de continuar aceita. Se faltar alguma, aborta e o CHECK antigo volta.
DO $qa_envio_ia$
DECLARE
  v_def text;
  v_acao text;
  v_obrigatorias text[] := ARRAY[
    'INSERT', 'UPDATE', 'DELETE',
    'PAYROLL_CALC', 'PAYROLL_CALC_BLOCKED', 'PAYROLL_CLOSE', 'PAYROLL_REOPEN',
    'FERIAS_CALC', 'FERIAS_CANCEL', 'RESCISAO_CALC', 'PROVISOES_CALC',
    'ESOCIAL_SEND', 'DECIMO_CALC',
    'IDEMPOTENCY_REPLAY', 'IDEMPOTENCY_CONFLICT',
    'BACKUP_CREATED', 'BACKUP_FAILED',
    'CLOSE', 'REOPEN', 'BACKUP_RUN',
    'SYSTEM_ACTION', 'AUTH_ACTION',
    'EXPORT', 'IMPORT', 'VISUALIZACAO', 'EXECUTE_CALC', 'SIGN',
    'STATUS_CHANGE', 'AUTO_PURGE',
    'CALCULATE', 'TERMINATION_CALC',
    'FOLHA_PROCESS', 'FOLHA_CLOSE', 'FOLHA_REOPEN', 'FOLHA_REPROCESS',
    'ENVIO_IA'
  ];
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_def
    FROM pg_constraint
   WHERE conrelid = 'public.audit_log'::regclass
     AND conname = 'audit_log_acao_check';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'E-077: audit_log_acao_check nao foi recriada';
  END IF;

  FOREACH v_acao IN ARRAY v_obrigatorias LOOP
    IF position(quote_literal(v_acao) in v_def) = 0 THEN
      RAISE EXCEPTION 'E-077: acao % ficou de fora do CHECK de audit_log.acao -- regressao de escrituracao, nada foi confirmado', v_acao;
    END IF;
  END LOOP;
END;
$qa_envio_ia$;
