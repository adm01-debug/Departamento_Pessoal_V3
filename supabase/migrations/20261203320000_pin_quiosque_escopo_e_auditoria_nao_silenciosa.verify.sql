-- QA-051: prova o estado final depois da migration.
DO $verify$
DECLARE
  v_def text;
  v_priv boolean;
BEGIN
  -- (a) verificar_pin_quiosque tem de citar o escopo por empresa.
  SELECT pg_get_functiondef('public.verificar_pin_quiosque(uuid,text)'::regprocedure) INTO v_def;
  IF position('get_user_empresas' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-051: verificar_pin_quiosque nao consulta get_user_empresas';
  END IF;
  IF position('SEM_ACESSO_AO_COLABORADOR' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-051: verificar_pin_quiosque nao recusa colaborador fora do escopo';
  END IF;
  IF position('colaboradores_pin_origem' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-051: verificar_pin_quiosque nao usa o lockout por origem';
  END IF;

  -- A RPC continua executavel por quem usa o quiosque, e nao por anon.
  v_priv := has_function_privilege('authenticated',
    'public.verificar_pin_quiosque(uuid,text)'::regprocedure, 'EXECUTE');
  IF NOT v_priv THEN
    RAISE EXCEPTION 'QA-051: authenticated perdeu EXECUTE em verificar_pin_quiosque';
  END IF;
  v_priv := has_function_privilege('anon',
    'public.verificar_pin_quiosque(uuid,text)'::regprocedure, 'EXECUTE');
  IF v_priv THEN
    RAISE EXCEPTION 'QA-051: anon consegue executar verificar_pin_quiosque';
  END IF;

  -- A tabela nova guarda hash de PIN? Nao pode: so origem (texto) e contadores.
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'colaboradores_pin_origem'
       AND column_name ILIKE '%pin%'
  ) THEN
    RAISE EXCEPTION 'QA-051: colaboradores_pin_origem expoe coluna de PIN';
  END IF;
  IF has_table_privilege('authenticated', 'public.colaboradores_pin_origem', 'SELECT') THEN
    RAISE EXCEPTION 'QA-051: authenticated consegue ler colaboradores_pin_origem';
  END IF;

  -- (b) o encaminhamento nao pode mais engolir a falha sem avisar.
  SELECT pg_get_functiondef('public.fwd_to_audit_unified()'::regprocedure) INTO v_def;
  IF position('FWD_AUDIT_UNIFIED_FALHOU' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-051: fwd_to_audit_unified continua silencioso na falha';
  END IF;
  IF position('audit_log_unified_falhas' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-051: fwd_to_audit_unified nao registra a falha';
  END IF;

  IF NOT has_table_privilege('service_role', 'public.audit_log_unified_falhas', 'SELECT') THEN
    RAISE EXCEPTION 'QA-051: service_role sem acesso ao registro de falhas';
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
