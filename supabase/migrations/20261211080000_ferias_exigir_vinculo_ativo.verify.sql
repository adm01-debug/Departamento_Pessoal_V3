-- Sidecar de 20261211080000_ferias_exigir_vinculo_ativo.sql
-- So leitura. Uma linha 'ok' quando certo, zero linhas quando errado.
--
-- Prova:
--   1. o trigger existe em public.ferias como BEFORE INSERT OR UPDATE FOR
--      EACH ROW (tgtype bits 1|2|4|16 ligados, 8=DELETE desligado) apontando
--      para a funcao da guarda;
--   2. a funcao tem search_path fixo e NAO e executavel por PUBLIC/anon/
--      authenticated;
--   3. o corpo cobre a excecao de cancelamento (NEW.cancelado / status
--      'cancelada') e a checagem de colaboradores.status = 'desligado' --
--      se alguem reescrever a funcao removendo a excecao de cancelamento ou
--      a checagem, reprova.
SELECT 'ok'
WHERE EXISTS (
  SELECT 1
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_proc p ON p.oid = t.tgfoid
  WHERE n.nspname = 'public'
    AND c.relname = 'ferias'
    AND t.tgname = 'trg_ferias_exigir_vinculo_ativo'
    AND NOT t.tgisinternal
    AND p.proname = 'ferias_exigir_vinculo_ativo'
    AND (t.tgtype & 1) = 1
    AND (t.tgtype & 2) = 2
    AND (t.tgtype & 4) = 4
    AND (t.tgtype & 16) = 16
    AND (t.tgtype & 8) = 0
)
AND EXISTS (
  SELECT 1
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'ferias_exigir_vinculo_ativo'
    AND p.prorettype = 'trigger'::regtype
    AND EXISTS (
      SELECT 1
      FROM unnest(COALESCE(p.proconfig, '{}'::text[])) AS cfg
      WHERE cfg LIKE 'search_path=%'
        AND ARRAY['pg_catalog', 'public', 'pg_temp'] <@ (
          SELECT array_agg(btrim(btrim(item), '"'))
          FROM unnest(string_to_array(substr(cfg, length('search_path=') + 1), ',')) AS item
        )
    )
    AND NOT EXISTS (
      SELECT 1 FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) AS a
      WHERE a.privilege_type = 'EXECUTE'
        AND (
          a.grantee = 0
          OR a.grantee IN (SELECT r.oid FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated'))
        )
    )
    AND position('desligado' IN pg_get_functiondef(p.oid)) > 0
    AND position('cancelado' IN pg_get_functiondef(p.oid)) > 0
    AND position('cancelada' IN pg_get_functiondef(p.oid)) > 0
);