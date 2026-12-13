-- QA-133 (etapa 133): as rubricas de ferias que o motor emite passam a existir
-- no catalogo canonico.
--
-- Defeito medido por leitura estatica (2026-12-13):
--
-- `public.gerar_rubricas_ferias` (versao viva:
-- 20260723121506_bc06ea32-c30c-4221-9de0-aaa4ba915e8a.sql, linha 13) emite os
-- codigos 1050..1056 e resolve cada um por
--   SELECT id FROM rubricas_folha WHERE codigo = ... AND (empresa_id = ... OR empresa_id IS NULL)
-- Nenhuma migration do repositorio insere 1050..1055 em `rubricas_folha`
-- (`grep "'1051'\|'1052'\|'1053'\|'1054'\|'1055'" supabase/migrations` so
-- encontra as buscas dentro dessa funcao). Logo `v_rid` fica NULL e o evento de
-- ferias e gravado sem rubrica: sem natureza de eSocial, sem os flags de
-- incidencia que a etapa 129 passou a respeitar -- e, como o indice unico
-- `uq_eventos_variaveis_ferias_rubrica` e parcial sobre (origem_ferias_id,
-- rubrica_id), NULL nunca conflita: rodar a geracao duas vezes duplica as
-- verbas de ferias em vez de atualiza-las.
--
-- `20261209140000_rubricas_catalogo_canonico.sql` criou 1050 como
-- 'Adicionais Diversos'. Esse rotulo nao existe em lugar nenhum do codigo: o
-- unico emissor de 1050 e `gerar_rubricas_ferias`, com descricao 'Ferias'.
-- Aqui o rotulo e corrigido, com guarda para nao sobrescrever linha curada por
-- humano (so muda quando a descricao ainda e exatamente a inventada).
--
-- Nao altera dado historico: `eventos_variaveis` e `itens_folha` nao sao
-- tocados. Nao renomeia codigo nenhum. Idempotente.

INSERT INTO public.rubricas_folha
  (codigo, descricao, tipo, incide_inss, incide_irrf, incide_fgts, automatico, ativo, empresa_id, natureza_rubrica)
VALUES
  ('1050', 'Férias',                                  'provento', true,  true,  true,  true,  true, NULL, NULL),
  ('1051', '1/3 Constitucional Férias',               'provento', true,  true,  true,  true,  true, NULL, NULL),
  ('1052', 'Abono Pecuniário',                        'provento', false, false, false, false, true, NULL, NULL),
  ('1053', '1/3 sobre Abono',                         'provento', false, false, false, false, true, NULL, NULL),
  ('1054', 'INSS Férias',                             'desconto', false, false, false, true,  true, NULL, NULL),
  ('1055', 'IRRF Férias',                             'desconto', false, false, false, true,  true, NULL, NULL),
  ('1056', 'Adiantamento 13º nas Férias (Lei 4.749/65)', 'provento', false, false, false, false, true, NULL, NULL)
ON CONFLICT (codigo) WHERE empresa_id IS NULL DO NOTHING;

UPDATE public.rubricas_folha
   SET descricao = 'Férias'
 WHERE empresa_id IS NULL
   AND codigo = '1050'
   AND descricao = 'Adicionais Diversos';
