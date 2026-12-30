-- A matriz de acesso por papel (20261225200000) poe em afdt_divergencias,
-- afdt_importacoes e afdt_registros_raw uma policy RESTRICTIVE de leitura para
-- admin e RH. Mas a policy de inquilino que veio antes (afdt_*_tenant_all) e
-- PERMISSIVE, e sozinha ela ja libera a leitura para qualquer pessoa vinculada
-- a empresa. Isso inclui a coluna cpf que a 20261228110000 passou a gravar em
-- afdt_divergencias.
--
-- Aqui a leitura passa a exigir as duas coisas juntas: admin/RH (pelo papel) e
-- a empresa (pelo vinculo). A policy de inquilino continua PERMISSIVE, porque
-- ela tambem cobre INSERT/UPDATE/DELETE e transforma-la em RESTRICTIVE faria o
-- WITH CHECK dela barrar o RH na propria leitura. Em vez disso a leitura ganha
-- uma restritiva propria; com permissiva e restritiva juntas o Postgres exige
-- as duas. Nada e apagado: a permissiva de inquilino e a restritiva de papel
-- continuam como estao.
SET lock_timeout = '10s';

DO $migration$
DECLARE
  v_item record;
  v_regra text;
BEGIN
  FOR v_item IN
    SELECT * FROM (VALUES
      ('afdt_divergencias', 'acesso_por_papel_select'),
      ('afdt_importacoes', 'acesso_por_papel_select'),
      ('afdt_registros_raw', 'acesso_por_papel_select')
    ) AS t(tabela, policy_)
  LOOP
    CONTINUE WHEN to_regclass(format('public.%I', v_item.tabela)) IS NULL;

    -- A regra vem de dentro da restritiva que a matriz ja gravou: nada de
    -- copiar aqui o nome das funcoes de papel, que podem mudar depois.
    SELECT pg_get_expr(p.polqual, p.polrelid) INTO v_regra
      FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
     WHERE c.relname = v_item.tabela AND p.polname = v_item.policy_ AND NOT p.polpermissive;
    CONTINUE WHEN v_regra IS NULL;

    EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (%s)',
                   v_item.policy_ || '_lida_so_por_rh', v_item.tabela, v_regra);
  END LOOP;
END
$migration$;

COMMENT ON POLICY "afdt_div_tenant_all" ON public.afdt_divergencias IS
  'Limite de empresa para leitura e escrita. A leitura tambem exige admin/RH por acesso_por_papel_select_lida_so_por_rh (20261231190000): a coluna cpf so fica visivel para quem gere RH.';
