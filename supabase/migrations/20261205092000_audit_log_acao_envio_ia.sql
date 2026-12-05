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
    'ENVIO_IA'
  )
);

COMMENT ON CONSTRAINT audit_log_acao_check ON public.audit_log IS
  'Lista canonica (20260912206000) + AUTO_PURGE (20261014120000) + ENVIO_IA (trilha LGPD de documento pessoal enviado ao provedor de IA).';
