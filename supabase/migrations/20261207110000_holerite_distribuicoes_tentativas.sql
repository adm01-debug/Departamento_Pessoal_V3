-- Etapa 240 do QA (TR-21).
--
-- A distribuicao de holerites so reprocessava linhas em `enfileirado`. Quem
-- caia em `falhou` — por rate limit do provedor, timeout, ou por um problema
-- temporario de contato — nunca era tentado de novo: o colaborador ficava sem
-- o holerite e nao havia nada que o sistema fizesse sozinho a respeito.
--
-- Com esta coluna a nova invocacao retoma os `falhou` ate o teto de
-- tentativas (5, na edge). Sem o teto, um erro permanente (e-mail que nao
-- existe) seria tentado para sempre e queimaria a cota do provedor.
--
-- Cada tentativa real incrementa; `enfileirado` e `enviado` nao mexem no
-- contador. O default 1 conta a primeira tentativa ja feita pelas linhas
-- existentes, que hoje estao em `enviado`/`falhou`/`enfileirado`.

ALTER TABLE public.holerite_distribuicoes
  ADD COLUMN IF NOT EXISTS tentativas INTEGER NOT NULL DEFAULT 1;

COMMENT ON COLUMN public.holerite_distribuicoes.tentativas IS
  'Quantas vezes o envio foi tentado. A edge distribuir-holerites tenta de novo quem esta em falhou enquanto tentativas < 5.';

-- Consulta do dreno (status = falhou e tentativas < teto) passa a ter indice.
CREATE INDEX IF NOT EXISTS idx_holerite_dist_tentativas
  ON public.holerite_distribuicoes(folha_id, status, tentativas)
  WHERE status <> 'enviado';
