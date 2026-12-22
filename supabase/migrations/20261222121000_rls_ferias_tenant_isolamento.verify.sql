-- Prova de que ferias esta isolada por empresa.
DO $$
DECLARE
  permissiva int;
  isolada int;
BEGIN
  SELECT count(*) INTO isolada FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'ferias' AND policyname = 'ferias_tenant_isol';
  IF isolada <> 1 THEN
    RAISE EXCEPTION 'ferias_tenant_isol ausente/duplicada (achou %)', isolada;
  END IF;

  -- Nenhuma policy de ferias pode liberar sem predicado de tenant.
  SELECT count(*) INTO permissiva FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'ferias'
     AND cmd IN ('ALL', 'SELECT', 'INSERT', 'UPDATE', 'DELETE')
     AND (qual IS NULL OR (qual NOT LIKE '%user_belongs_to_empresa%' AND qual <> 'false'))
     AND policyname <> 'ferias_tenant_isol';
  IF permissiva > 0 THEN
    RAISE EXCEPTION 'ainda ha % policy(s) de ferias sem predicado de empresa', permissiva;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ferias'
                 AND policyname='ferias_tenant_isol' AND with_check LIKE '%user_belongs_to_empresa%') THEN
    RAISE EXCEPTION 'ferias_tenant_isol sem WITH CHECK de empresa';
  END IF;
END $$;

-- Linha 'ok' no stdout, no mesmo contrato dos demais sidecars: o teste em
-- PostgreSQL descartavel compara a saida com 'ok'.
SELECT 'ok';
