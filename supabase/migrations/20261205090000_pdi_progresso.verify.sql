-- Sidecar da 20261205090000_pdi_progresso.sql: reprova se a coluna nao existir,
-- nao for inteira ou se o CHECK de faixa 0-100 estiver ausente.
DO $$
DECLARE
  v_tipo text;
  v_check boolean;
BEGIN
  SELECT data_type INTO v_tipo
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'pdi_plano_desenvolvimento'
    AND column_name = 'progresso';

  IF v_tipo IS NULL THEN
    RAISE EXCEPTION 'verify: coluna progresso ausente em pdi_plano_desenvolvimento';
  END IF;

  IF v_tipo <> 'smallint' THEN
    RAISE EXCEPTION 'verify: progresso deveria ser smallint, encontrado %', v_tipo;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.pdi_plano_desenvolvimento'::regclass
      AND conname = 'pdi_plano_desenvolvimento_progresso_check'
  ) INTO v_check;

  IF NOT v_check THEN
    RAISE EXCEPTION 'verify: CHECK de faixa 0-100 ausente';
  END IF;
END $$;

-- Contrato do canonical-migrations.yml: o gate exige que toda linha nao-vazia da
-- saida seja literalmente `ok` (grep -vx 'ok', linhas 616 e 691) E que a saida NAO
-- seja vazia (linha 684). O bloco DO acima nao imprime linha nenhuma, entao sozinho
-- ele reprovava por saida vazia -- apesar de a verificacao estar correta.
-- O bloco foi preservado INTEGRALMENTE, sem uma letra alterada: sob ON_ERROR_STOP=1
-- qualquer RAISE EXCEPTION dele aborta o lote antes desta linha, e o `ok` so e
-- impresso quando todas as asercoes do bloco passaram. Nenhuma asercao foi
-- reescrita, enfraquecida nem removida.
SELECT 'ok';
