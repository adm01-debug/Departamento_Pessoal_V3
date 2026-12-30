-- Etapa 145 do QA: fechar a corrida de adiantamento salarial.
--
-- A edge `adiantamento-salarial` procurava adiantamento ativo da competencia
-- por SELECT e so depois inseria. Duplo clique, duas requisicoes concorrentes
-- ou retry de rede viravam dois adiantamentos no mesmo mes, cada um descontado
-- na folha. A tabela so tinha indices comuns (colaborador_id, empresa_id).
--
-- Este indice e a rede definitiva: o banco recusa o segundo ativo da mesma
-- competencia, independente de quantas leituras a edge fez antes. Status
-- terminais (rejeitado, pago, cancelado) ficam fora do predicado — rejeitar e
-- pedir de novo e legitimo, e pago nao volta a ser pago.
--
-- A edge passou a tratar 23505 como 409 DUPLICATE_ADVANCE (mesmo caminho de
-- mensagem do SELECT, para o cliente nao perceber a diferenca).
--
-- Reverter: DROP INDEX IF EXISTS public.ux_adiantamentos_ativos_competencia;

-- Duplicatas existentes: o CREATE UNIQUE INDEX aborta se houver, e o lote
-- inteiro reprova. Rejeitamos de forma explicita, com a contagem, para a
-- resposta dizer o que resolver em vez de "could not create unique index".
DO $dupes$
DECLARE
  _dupes int;
BEGIN
  SELECT count(*) INTO _dupes
    FROM (
      SELECT empresa_id, colaborador_id, competencia_desconto
        FROM public.adiantamentos_salariais
       WHERE status IN ('pendente', 'aprovado', 'pago')
       GROUP BY 1, 2, 3
      HAVING count(*) > 1
    ) g;

  IF _dupes > 0 THEN
    RAISE EXCEPTION
      'QA-145: % combinacao(oes) (empresa, colaborador, competencia) com mais de um adiantamento ativo — encerrar as sobras antes de criar o indice unico',
      _dupes;
  END IF;
END
$dupes$;

CREATE UNIQUE INDEX IF NOT EXISTS ux_adiantamentos_ativos_competencia
  ON public.adiantamentos_salariais (empresa_id, colaborador_id, competencia_desconto)
  WHERE status IN ('pendente', 'aprovado', 'pago');
