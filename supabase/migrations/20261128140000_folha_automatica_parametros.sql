-- E-FLX-26b — a folha automatica passa a ter efeito.
--
-- Causa: a tela de Parametros de Folha (src/components/settings/InlineTabs.tsx,
-- FolhaConfigTab) grava `folha.dia_fechamento`, `folha.dia_pagamento` e
-- `folha.calculo_automatico` em `parametros_sistema`, e NADA no sistema lia
-- esses tres valores. O checkbox "calculo automatico" nao fazia nada.
--
-- Esta migration cria a fonte unica que a Edge Function `processar-agendamentos`
-- consome (supabase/functions/processar-agendamentos/folhaAutomatica.ts):
-- `empresas_folha_automatica(p_competencia)`, que devolve uma linha por empresa
-- ATIVA (com ao menos um colaborador ativo) e os tres parametros ja resolvidos.
-- A funcao e somente leitura — quem cria/marca a folha e a Edge Function, com a
-- service role, para a decisao de "esta na hora de fechar" ficar num lugar so.
--
-- Aditivo e idempotente: nenhuma tabela, coluna ou policy e alterada. A lista de
-- empresas ativas usa `public.empresas.ativo` quando a coluna existe e cai para
-- todas as empresas quando nao existe (nada e escondido por engano).

CREATE OR REPLACE FUNCTION public.empresas_folha_automatica(p_competencia text)
RETURNS TABLE (
  empresa_id uuid,
  empresa_nome text,
  dia_fechamento text,
  dia_pagamento text,
  calculo_automatico text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  WITH parametros AS (
    SELECT
      p.empresa_id,
      max(p.valor) FILTER (WHERE p.nome = 'folha.dia_fechamento') AS dia_fechamento,
      max(p.valor) FILTER (WHERE p.nome = 'folha.dia_pagamento') AS dia_pagamento,
      max(p.valor) FILTER (WHERE p.nome = 'folha.calculo_automatico') AS calculo_automatico
    FROM public.parametros_sistema p
    WHERE p.nome IN ('folha.dia_fechamento', 'folha.dia_pagamento', 'folha.calculo_automatico')
    GROUP BY p.empresa_id
  )
  SELECT
    e.id AS empresa_id,
    (to_jsonb(e) ->> 'nome') AS empresa_nome,
    p.dia_fechamento,
    p.dia_pagamento,
    p.calculo_automatico
  FROM public.empresas e
  LEFT JOIN parametros p ON p.empresa_id = e.id
  WHERE (NOT (to_jsonb(e) ? 'ativo')) OR (to_jsonb(e) ->> 'ativo') IS DISTINCT FROM 'false'
  ORDER BY e.id;
$fn$;

COMMENT ON FUNCTION public.empresas_folha_automatica(text) IS
  'E-FLX-26b: empresas ativas com os parametros folha.dia_fechamento/dia_pagamento/calculo_automatico resolvidos. Consumida por processar-agendamentos (folha automatica). Somente leitura.';

-- So a service role (Edge Function) le esta lista — ela expoe configuracao de
-- TODAS as empresas, o que nao pode vazar para um usuario comum.
REVOKE ALL ON FUNCTION public.empresas_folha_automatica(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.empresas_folha_automatica(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.empresas_folha_automatica(text) TO service_role;

