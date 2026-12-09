-- RB-133 (etapa 133): catálogo canônico de rubricas.
--
-- Dois defeitos reais, ambos medidos em produção antes de escrever este arquivo:
--
-- 1. O índice único de `rubricas_folha` é `(empresa_id, codigo)`. Como o
--    Postgres trata NULLs como distintos, ele NÃO impede duplicata de rubrica
--    global. Resultado: `1000`, `5000` e `5001` estão cadastrados três vezes
--    cada (três migrations antigas inseriam os mesmos códigos esperando um
--    `ON CONFLICT (codigo)` que nunca existiu).
--
-- 2. Os dois motores de folha (`src/utils/folhaCalc.ts` e
--    `supabase/functions/calcular-folha`) emitem códigos que o catálogo não
--    tem: 1004, 1010, 1050, 5010, 5015, 5016, 5017, 5020 e 5099. Rubrica
--    calculada sem cadastro não tem natureza nem código eSocial, então não
--    fecha com o holerite nem com o evento do eSocial.
--
-- Deduplicação é segura: `eventos_variaveis`, `itens_folha`,
-- `lancamentos_folha` e `verbas_rescisorias` estavam com 0 linhas e nenhuma
-- das duplicatas tinha referência. O DELETE ainda checa as quatro FKs antes
-- de remover, para valer igual em qualquer ambiente.
--
-- `codigo_esocial` fica NULL nas rubricas novas de propósito: o mapeamento
-- para a tabela do eSocial (S-1010) é decisão de negócio, não deve ser
-- inventado aqui.

BEGIN;

WITH ranqueadas AS (
  SELECT id,
         row_number() OVER (PARTITION BY codigo ORDER BY created_at, id) AS ordem
  FROM public.rubricas_folha
  WHERE empresa_id IS NULL
)
DELETE FROM public.rubricas_folha r
USING ranqueadas d
WHERE r.id = d.id
  AND d.ordem > 1
  AND NOT EXISTS (SELECT 1 FROM public.eventos_variaveis  x WHERE x.rubrica_id = r.id)
  AND NOT EXISTS (SELECT 1 FROM public.itens_folha        x WHERE x.rubrica_id = r.id)
  AND NOT EXISTS (SELECT 1 FROM public.lancamentos_folha  x WHERE x.rubrica_id = r.id)
  AND NOT EXISTS (SELECT 1 FROM public.verbas_rescisorias x WHERE x.rubrica_id = r.id);

CREATE UNIQUE INDEX IF NOT EXISTS ux_rubricas_folha_codigo_global
  ON public.rubricas_folha (codigo)
  WHERE empresa_id IS NULL;

INSERT INTO public.rubricas_folha
  (codigo, descricao, tipo, incide_inss, incide_irrf, incide_fgts, automatico, ativo, empresa_id, natureza_rubrica)
VALUES
  ('1004', 'Adicional Noturno 20%',        'provento', true,  true,  true,  false, true, NULL, NULL),
  ('1010', 'Salário-Família',              'provento', false, false, false, true,  true, NULL, 'beneficio_previdenciario'),
  ('1050', 'Adicionais Diversos',          'provento', true,  true,  true,  false, true, NULL, NULL),
  ('5010', 'Desconto Vale Transporte',     'desconto', false, false, false, false, true, NULL, NULL),
  ('5015', 'Pensão Alimentícia',           'desconto', false, false, false, false, true, NULL, NULL),
  ('5016', 'Desconto Consignado',          'desconto', false, false, false, false, true, NULL, NULL),
  ('5017', 'Adiantamento Salarial',        'desconto', false, false, false, true,  true, NULL, NULL),
  ('5020', 'Coparticipação de Benefício',  'desconto', false, false, false, false, true, NULL, NULL),
  ('5099', 'Descontos Diversos',           'desconto', false, false, false, false, true, NULL, NULL)
ON CONFLICT (codigo) WHERE empresa_id IS NULL DO NOTHING;

COMMIT;
