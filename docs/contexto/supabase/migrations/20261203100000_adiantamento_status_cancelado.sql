-- QA 174 / UI-20: adiantamento aprovado por engano não tinha caminho de volta.
-- O cálculo da folha desconta todo adiantamento com status='aprovado'
-- (src/services/folha/calculoLoteService.ts), então um "aprovado" errado vira
-- desconto no holerite seguinte. A saída correta é inativação lógica, que
-- precisa de um estado que o cálculo não leia: 'cancelado'.
--
-- O CHECK original (20260520120947) aceita só pendente/aprovado/rejeitado/pago.
-- Esta migration o recria com 'cancelado' sem afrouxar os demais valores.

ALTER TABLE public.adiantamentos_salariais
  DROP CONSTRAINT IF EXISTS adiantamentos_salariais_status_check;

ALTER TABLE public.adiantamentos_salariais
  ADD CONSTRAINT adiantamentos_salariais_status_check
  CHECK (status IN ('pendente', 'aprovado', 'rejeitado', 'pago', 'cancelado'));

COMMENT ON COLUMN public.adiantamentos_salariais.status IS
  'pendente | aprovado | rejeitado | pago | cancelado (cancelado = aprovado desfeito antes do pagamento; o cálculo da folha não lê).';
