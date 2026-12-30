-- A matriz de acesso por papel (20261225200000) poe em afdt_divergencias,
-- afdt_importacoes e afdt_registros_raw uma policy RESTRICTIVE de leitura para
-- admin e RH. Mas a policy de inquilino que veio antes (afdt_*_tenant_all) e
-- PERMISSIVE, e o Postgres soma PERMISSIVE com OR: qualquer pessoa vinculada a
-- empresa lia as tres tabelas, inclusive a coluna cpf que a 20261228110000
-- passou a gravar em afdt_divergencias. Aqui a policy de inquilino passa a ser
-- RESTRICTIVE: admin/RH continua lendo pelo papel e a empresa continua sendo o
-- limite de baixo. Nao apaga policy nenhuma; so muda a forma da que existe.
SET lock_timeout = '10s';

DO $migration$
DECLARE
  v_item record;
  v_usando text;
  v_checagem text;
BEGIN
  FOR v_item IN
    SELECT * FROM (VALUES
      ('afdt_divergencias', 'afdt_div_tenant_all'),
      ('afdt_importacoes', 'afdt_imp_tenant_all'),
      ('afdt_registros_raw', 'afdt_raw_tenant_all')
    ) AS t(tabela, policy_)
  LOOP
    CONTINUE WHEN to_regclass(format('public.%I', v_item.tabela)) IS NULL;

    SELECT pg_get_expr(p.polqual, p.polrelid), pg_get_expr(p.polwithcheck, p.polrelid)
      INTO v_usando, v_checagem
      FROM pg_policy p
      JOIN pg_class c ON c.oid = p.polrelid
     WHERE c.relname = v_item.tabela AND p.polname = v_item.policy_;
    CONTINUE WHEN v_usando IS NULL;

    -- Ja esta restritiva: reaplicar nao muda nada.
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
       WHERE c.relname = v_item.tabela AND p.polname = v_item.policy_ AND NOT p.polpermissive
    );

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_item.policy_, v_item.tabela);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated'
      || ' USING (%s) WITH CHECK (%s)',
      v_item.policy_, v_item.tabela, v_usando, COALESCE(v_checagem, v_usando));

    RAISE NOTICE 'public.%: % agora e RESTRICTIVE', v_item.tabela, v_item.policy_;
  END LOOP;
END
$migration$;

COMMENT ON POLICY "afdt_div_tenant_all" ON public.afdt_divergencias IS
  'Limite de empresa. RESTRICTIVE de proposito: somada com OR a permissiva, qualquer pessoa da empresa lia o cpf da divergencia.';
