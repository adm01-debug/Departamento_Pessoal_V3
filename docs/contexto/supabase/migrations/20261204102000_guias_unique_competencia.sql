-- QA 141 — rede no banco contra guia FGTS / DCTFWeb duplicada.
--
-- Antes desta migration a única proteção era SELECT seguido de INSERT nas edge
-- functions `fgts-digital` e `dctfweb` (TOCTOU): duplo clique ou retry
-- concorrente criava duas guias com protocolos distintos para a mesma
-- competência, e alguém podia recolher em dobro agindo sobre a segunda.
--
-- Medido no catálogo antes de criar (04/12/2026):
--   • nenhum índice único equivalente em pg_index;
--   • guias_fgts_digital: 0 linhas; dctfweb_declaracoes: 0 linhas
--     (sem duplicata existente, nada a apagar).
--
-- Índices PARCIAIS de propósito: guia cancelada não bloqueia a reemissão da
-- mesma competência. A DCTF já declara os status ativos no código
-- (`dctfweb/index.ts:110` usa `pendente|gerada|transmitida`); no FGTS só existe
-- `calculada` hoje. Status NULO fica fora do índice — a edge sempre grava status.

CREATE UNIQUE INDEX IF NOT EXISTS guias_fgts_digital_competencia_tipo_uidx
  ON public.guias_fgts_digital (empresa_id, competencia, tipo)
  WHERE status IS DISTINCT FROM 'cancelada';

CREATE UNIQUE INDEX IF NOT EXISTS dctfweb_declaracoes_competencia_uidx
  ON public.dctfweb_declaracoes (empresa_id, competencia)
  WHERE status IN ('pendente', 'gerada', 'transmitida');
