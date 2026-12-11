-- Etapa 233 (DB-08 / TR-28), complemento do lote: a unica equivalencia que as
-- quatro migrations recuperadas de #1048/#1084/#1049/#1085 deixam de pe.
-- Base: catalogo vivo medido em 09/12/2026, depois de simular o lote inteiro.
--
-- registros_ponto declara DUAS constraints UNIQUE sobre exatamente (colaborador_id, data):
--   registros_ponto_colaborador_data_uq      -> 1 dependente normal no catalogo
--   registros_ponto_colaborador_id_data_key  -> 0 dependentes
-- Fica a primeira (nome descritivo, e a que tem dependente); sai a segunda.
-- ON CONFLICT (colaborador_id, data) continua funcionando: quem sustenta o conflito
-- e a constraint que fica, com as mesmas colunas.
--
-- Os outros pares da familia ponto ja foram resolvidos pelas migrations irmaos:
--   (empresa_id, data)  em batidas_ponto    -> sobrou idx_batidas_ponto_empresa_data
--   (colaborador_id, data DESC)             -> sobrou idx_batidas_colab_data_desc
--   (folha_id)          em holerites        -> sobrou idx_holerites_folha_id
-- Nenhum deles e tocado aqui.

-- Fail-closed: sem a constraint que fica, remover a outra abriria a tabela para
-- registros duplicados por colaborador/data. Para aqui em vez de "passar" sem conferir.
DO $guarda$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.registros_ponto'::regclass
      AND conname = 'registros_ponto_colaborador_id_data_key'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.registros_ponto'::regclass
      AND conname = 'registros_ponto_colaborador_data_uq'
  ) THEN
    RAISE EXCEPTION
      'Etapa 233: registros_ponto_colaborador_data_uq sumiu do catalogo -- abortar';
  END IF;
END
$guarda$;

ALTER TABLE public.registros_ponto
  DROP CONSTRAINT IF EXISTS registros_ponto_colaborador_id_data_key;
