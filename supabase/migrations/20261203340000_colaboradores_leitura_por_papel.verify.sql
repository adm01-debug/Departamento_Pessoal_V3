-- Verificacao da etapa 053. Falha ruidosamente se o cadastro de pessoal voltar
-- a ser legivel por todos da empresa.

DO $ver$
DECLARE
  _abertas text;
  _ok_titular int;
  _ok_rh int;
  _ok_gestor int;
BEGIN
  SELECT string_agg(format('%s (%s)', policyname, array_to_string(roles, ',')), '; ')
    INTO _abertas
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'colaboradores'
     AND cmd = 'SELECT'
     AND 'public' = ANY (roles);
  IF _abertas IS NOT NULL THEN
    RAISE EXCEPTION 'VERIFY_053: policy de SELECT aberta ao PUBLIC: %', _abertas;
  END IF;

  SELECT count(*) INTO _ok_titular FROM pg_policies
   WHERE schemaname='public' AND tablename='colaboradores' AND policyname='colaboradores_self_read';
  SELECT count(*) INTO _ok_rh FROM pg_policies
   WHERE schemaname='public' AND tablename='colaboradores' AND policyname='colaboradores_rh_manage';
  SELECT count(*) INTO _ok_gestor FROM pg_policies
   WHERE schemaname='public' AND tablename='colaboradores'
     AND qual LIKE '%pode_gerir_pessoas%';

  IF _ok_titular = 0 OR _ok_rh = 0 OR _ok_gestor = 0 THEN
    RAISE EXCEPTION 'VERIFY_053: saiu leitura legitima (titular=%, rh=%, gestor=%)', _ok_titular, _ok_rh, _ok_gestor;
  END IF;

  -- A escrita do RH continua de pe (nao regride).
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname='public' AND tablename='colaboradores'
       AND policyname='colaboradores_rh_manage' AND cmd='ALL'
  ) THEN
    RAISE EXCEPTION 'VERIFY_053: colaboradores_rh_manage sumiu — o RH perdeu a escrita';
  END IF;

  -- A matriz nao pode reabrir a area de pessoal para o papel `user`.
  IF EXISTS (
    SELECT 1 FROM public.permissions
     WHERE role = 'user'::public.app_role
       AND resource = 'colaboradores'
       AND action = 'read'
       AND allowed = true
  ) THEN
    RAISE EXCEPTION 'VERIFY_053: matriz ainda concede colaboradores.read ao papel user';
  END IF;

  -- E nao pode ter fechado a area para quem cuida de pessoas.
  IF NOT EXISTS (
    SELECT 1 FROM public.permissions
     WHERE role = 'rh'::public.app_role AND resource = 'colaboradores' AND action = 'read' AND allowed = true
  ) THEN
    RAISE EXCEPTION 'VERIFY_053: papel rh perdeu colaboradores.read';
  END IF;

  RAISE NOTICE 'VERIFY OK 053: leitura de colaboradores restrita a titular, RH e gestor';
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
