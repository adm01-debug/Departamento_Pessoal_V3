-- Sidecar da 20261207120000_calendario_dias_e_horas_uteis.sql (RB-005):
-- reprova se alguma das 4 funções faltar, não tiver search_path fixado, for
-- SECURITY DEFINER, estiver executável por anon, ou se o prazo de referência
-- do cartão (sexta 17h + 8 h úteis, sem feriado no meio) não bater.
DO $$
DECLARE
  v_assinatura text;
  v_oid regprocedure;
BEGIN
  FOREACH v_assinatura IN ARRAY ARRAY[
    'public.calendario_feriados(uuid, date, date)',
    'public.calendario_eh_dia_util(uuid, date)',
    'public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text)',
    'public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text)'
  ] LOOP
    v_oid := to_regprocedure(v_assinatura);
    IF v_oid IS NULL THEN
      RAISE EXCEPTION 'verify: função ausente: %', v_assinatura;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_proc
      WHERE oid = v_oid
        AND NOT prosecdef
        AND proconfig IS NOT NULL
        AND EXISTS (SELECT 1 FROM unnest(proconfig) AS c WHERE c LIKE 'search_path=%')
    ) THEN
      RAISE EXCEPTION 'verify: % sem search_path fixado ou SECURITY DEFINER', v_assinatura;
    END IF;
    IF has_function_privilege('anon', v_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'verify: anon pode executar %', v_assinatura;
    END IF;
    IF NOT has_function_privilege('authenticated', v_oid, 'EXECUTE')
       OR NOT has_function_privilege('service_role', v_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'verify: authenticated/service_role sem EXECUTE em %', v_assinatura;
    END IF;
  END LOOP;

  -- Sexta 11/09/2026 17h + 8 h úteis = segunda 14/09 15h (08–18h, sem feriado
  -- de data fixa no meio; empresa nula = só feriados globais e de data fixa).
  IF public.calendario_somar_horas_uteis(NULL, '2026-09-11 17:00-03', 8)
     <> '2026-09-14 15:00-03'::timestamptz THEN
    RAISE EXCEPTION 'verify: prazo de referência (sexta 17h + 8 h úteis) não bateu';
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
