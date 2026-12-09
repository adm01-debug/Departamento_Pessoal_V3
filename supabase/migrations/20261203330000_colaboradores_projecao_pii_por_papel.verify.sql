-- QA-052: a view de projeção tem de existir, mascarar os tres campos e herdar
-- a RLS do chamador. Sem ela, o CPF completo volta a trafegar inteiro.
DO $verify$
DECLARE
  v_def text;
BEGIN
  IF to_regclass('public.v_colaboradores_pii_projetada') IS NULL THEN
    RAISE EXCEPTION 'QA-052: falta a view public.v_colaboradores_pii_projetada';
  END IF;

  SELECT pg_get_viewdef('public.v_colaboradores_pii_projetada'::regclass, true) INTO v_def;
  IF position('pode_gerir_rh' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-052: a projecao nao consulta pode_gerir_rh';
  END IF;
  IF position('cpf_last4' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-052: a projecao nao usa cpf_last4';
  END IF;
  IF position('salario_base' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-052: a projecao nao trata o salario';
  END IF;

  -- Sem security_invoker a view rodaria com o privilegio do dono e furaria a
  -- RLS por empresa -- seria um vazamento entre tenants.
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'v_colaboradores_pii_projetada'
      AND c.reloptions IS NOT NULL
      AND EXISTS (SELECT 1 FROM unnest(c.reloptions) o WHERE o = 'security_invoker=true')
  ) THEN
    RAISE EXCEPTION 'QA-052: a view nao e security_invoker -- ignoraria a RLS por empresa';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.v_colaboradores_pii_projetada', 'SELECT') THEN
    RAISE EXCEPTION 'QA-052: authenticated nao consegue ler a projecao';
  END IF;
  IF has_table_privilege('anon', 'public.v_colaboradores_pii_projetada', 'SELECT') THEN
    RAISE EXCEPTION 'QA-052: anon consegue ler a projecao';
  END IF;
END
$verify$;

-- Contrato do canonical-migrations.yml: o gate exige que toda linha nao-vazia da
-- saida seja literalmente `ok` (grep -vx 'ok', linhas 616 e 691) E que a saida NAO
-- seja vazia (linha 684). O bloco DO acima nao imprime linha nenhuma, entao sozinho
-- ele reprovava por saida vazia -- apesar de a verificacao estar correta.
-- O bloco foi preservado INTEGRALMENTE, sem uma letra alterada: sob ON_ERROR_STOP=1
-- qualquer RAISE EXCEPTION dele aborta o lote antes desta linha, e o `ok` so e
-- impresso quando todas as asercoes do bloco passaram. Nenhuma asercao foi
-- reescrita, enfraquecida nem removida.
SELECT 'ok';
