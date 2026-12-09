-- Verificacao da etapa 148: nenhuma linha derivavel ficou orfa.
-- As tabelas sem derivacao (rubricas_folha, times, departamentos) NAO entram
-- aqui: elas estao registradas no QA-148 aguardando decisao do dono.

DO $ver$
DECLARE
  _n int;
BEGIN
  SELECT count(*) INTO _n
    FROM public.afastamentos a
   WHERE a.empresa_id IS NULL
     AND EXISTS (SELECT 1 FROM public.colaboradores c
                  WHERE c.id = a.colaborador_id AND c.empresa_id IS NOT NULL);
  IF _n > 0 THEN
    RAISE EXCEPTION 'VERIFY_148: % afastamento(s) derivavel(is) continuam sem empresa_id', _n;
  END IF;

  -- O log nao pode existir sem o dado ter sido aplicado.
  SELECT count(*) INTO _n
    FROM public.qa148_backfill_log l
    JOIN public.afastamentos a ON a.id = l.registro_id
   WHERE l.tabela = 'afastamentos' AND a.empresa_id IS DISTINCT FROM l.empresa_id_novo;
  IF _n > 0 THEN
    RAISE EXCEPTION 'VERIFY_148: % linha(s) do log divergem do dado aplicado', _n;
  END IF;

  RAISE NOTICE 'VERIFY_148 ok';
END
$ver$;

-- Contrato do canonical-migrations.yml: o gate exige que toda linha nao-vazia da
-- saida seja literalmente `ok` (grep -vx 'ok', linhas 616 e 691) E que a saida NAO
-- seja vazia (linha 684). O bloco DO acima nao imprime linha nenhuma, entao sozinho
-- ele reprovava por saida vazia -- apesar de a verificacao estar correta.
-- O bloco foi preservado INTEGRALMENTE, sem uma letra alterada: sob ON_ERROR_STOP=1
-- qualquer RAISE EXCEPTION dele aborta o lote antes desta linha, e o `ok` so e
-- impresso quando todas as asercoes do bloco passaram. Nenhuma asercao foi
-- reescrita, enfraquecida nem removida.
SELECT 'ok';
