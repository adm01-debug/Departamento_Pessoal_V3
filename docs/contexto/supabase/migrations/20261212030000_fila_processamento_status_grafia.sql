-- Etapa 097 do plano de QA (achado IN-17): a tabela public.fila_processamento
-- carrega dois indices parciais que filtram o mesmo estado inicial com grafias
-- diferentes, de duas levas de migration distintas:
--   * idx_fila_processamento_status -> WHERE status = 'pendente'
--   * idx_fila_ready_to_process     -> WHERE status = 'pending' AND dlq = false
-- Um dos dois nunca casa com o valor realmente escrito e quem escrever o
-- worker no futuro escolhe a grafia errada em metade das tentativas.
--
-- Conferido no catalogo de producao antes desta DDL (23/12/2026):
--   SELECT count(*) FROM public.fila_processamento;          -> 0
--   SELECT DISTINCT status FROM public.fila_processamento;   -> nenhuma linha
-- Logo nao existe produtor desconhecido a preservar e a troca e segura.
-- Grafia canonica escolhida: 'pendente' (a que o restante do schema usa e que
-- o indice de status ja utilizava).
--
-- Aditivo e idempotente: nao altera dados, colunas nem policies; apenas troca
-- a condicao de um indice parcial em tabela vazia.
DROP INDEX IF EXISTS public.idx_fila_ready_to_process;

CREATE INDEX IF NOT EXISTS idx_fila_ready_to_process
  ON public.fila_processamento (created_at)
  WHERE status = 'pendente' AND dlq = false;
