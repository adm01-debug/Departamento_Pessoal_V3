#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que a policy de leitura de
# public.query_telemetry deixou de decidir pelo `role` do JWT (que nunca e
# 'admin') e passou a usar is_admin + pertence_a_empresa.
#
# Bug provado aqui: 20260522142107:9-11 criou
#   USING (auth.jwt() ->> 'role' = 'admin')
# o claim `role` do Supabase e o papel do Postgres ('authenticated'), nunca o
# papel de aplicacao -- e a regra nao filtrava empresa_id.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261216091000_query_telemetry_rls_admin_da_empresa.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261216091000_query_telemetry_rls_admin_da_empresa.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-telemetry-rls-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }
test -f "$VERIFY" || { echo "verify not found: $VERIFY" >&2; exit 1; }

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }
as_user() { docker exec -i "$NAME" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 -c "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$1'; SET \"request.jwt.claims\"='$2'; $3"; }

ADMIN_A='00000000-0000-4000-8000-0000000005a1'
ADMIN_B='00000000-0000-4000-8000-0000000005b1'
COLAB_A='00000000-0000-4000-8000-0000000005a2'
EMP_A='00000000-0000-4000-8000-0000000000a1'
EMP_B='00000000-0000-4000-8000-0000000000b1'

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/telemetry_rls.sql
docker cp "$VERIFY" "$NAME":/tmp/telemetry_rls.verify.sql

run_psql <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
-- Claim `role` como o Supabase emite: o papel do Postgres na conexao.
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.jwt() TO authenticated;

CREATE TYPE public.app_role AS ENUM ('admin','gestor','rh','user');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, role public.app_role NOT NULL);
CREATE TABLE public.user_empresas (user_id uuid NOT NULL, empresa_id uuid NOT NULL);

CREATE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (_user_id = auth.uid() OR auth.uid() IS NULL)
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin')
$$;

CREATE FUNCTION public.pertence_a_empresa(_empresa_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _empresa_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.user_empresas ue
                 WHERE ue.user_id = auth.uid() AND ue.empresa_id = _empresa_id)
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(uuid), public.pertence_a_empresa(uuid)
  TO authenticated, service_role;

CREATE TABLE public.query_telemetry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation text NOT NULL,
  table_name text,
  severity text NOT NULL DEFAULT 'normal',
  user_id uuid,
  empresa_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.query_telemetry ENABLE ROW LEVEL SECURITY;
-- Como no canonico: o grant a authenticated foi revogado de proposito.
GRANT SELECT ON public.query_telemetry TO service_role;

CREATE POLICY "Telemetria vis?vel apenas para admins" ON public.query_telemetry
  FOR SELECT USING (auth.jwt() ->> 'role' = 'admin');

INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-4000-8000-0000000005a1', 'admin'),
  ('00000000-0000-4000-8000-0000000005b1', 'admin'),
  ('00000000-0000-4000-8000-0000000005a2', 'user');
INSERT INTO public.user_empresas (user_id, empresa_id) VALUES
  ('00000000-0000-4000-8000-0000000005a1', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000005b1', '00000000-0000-4000-8000-0000000000b1'),
  ('00000000-0000-4000-8000-0000000005a2', '00000000-0000-4000-8000-0000000000a1');
INSERT INTO public.query_telemetry (operation, empresa_id) VALUES
  ('select', '00000000-0000-4000-8000-0000000000a1'),
  ('select', '00000000-0000-4000-8000-0000000000b1'),
  ('insert', NULL);
SQL

ADMIN_A_JWT='{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000005a1"}'

# 1. Bug antes da migration: nem o admin, com o JWT real do Supabase, passa pela
#    policy por JWT. Prova que o predicado era caminho morto.
antes_qual="$(run_psql -qAtc "SELECT COALESCE(qual,'<nulo>') FROM pg_policies WHERE schemaname='public' AND tablename='query_telemetry' AND policyname='Telemetria vis?vel apenas para admins'")"
case "$antes_qual" in
  *"jwt()"*"role"*) echo "bug reproduzido: a leitura decidia por JWT role: $antes_qual" ;;
  *) echo "a policy antiga nao estava decidindo por JWT role ($antes_qual)" >&2; exit 1 ;;
esac
# E, com o grant concedido so para medir a policy (como era antes da 20260912209000),
# o admin com JWT 'authenticated' continua lendo zero linhas.
run_psql -q -c "GRANT SELECT ON public.query_telemetry TO authenticated;" >/dev/null
antes="$(as_user "$ADMIN_A" "$ADMIN_A_JWT" "SELECT count(*) FROM public.query_telemetry")"
[ "$antes" = '0' ] || { echo "esperado 0 linhas do admin sob a policy por JWT, veio $antes" >&2; exit 1; }
echo "bug reproduzido: admin legitimo lia $antes linhas (policy por JWT nunca libera)"
run_psql -q -c "REVOKE SELECT ON public.query_telemetry FROM authenticated;" >/dev/null

run_psql -q -f /tmp/telemetry_rls.sql >/dev/null
echo 'migration aplicada'

# 2. O grant de tabela continua revogado: a politica nao pode ser lida pela tabela.
denied="$(as_user "$ADMIN_A" "$ADMIN_A_JWT" "SELECT count(*) FROM public.query_telemetry" 2>&1 || true)"
case "$denied" in
  *"permission denied"*) echo 'grant de tabela continua revogado (acesso e pela RPC dp_telemetria_listar)' ;;
  *) echo "authenticated ainda tinha privilegio de tabela ($denied)" >&2; exit 1 ;;
esac

# 3. Concedido o SELECT (o que a policy passaria a valer), o admin agora passa e
#    ve apenas linhas da propria empresa; sem empresa, nao ve nada.
run_psql -q -c "GRANT SELECT ON public.query_telemetry TO authenticated;" >/dev/null
a="$(as_user "$ADMIN_A" "$ADMIN_A_JWT" "SELECT count(*) FROM public.query_telemetry")"
[ "$a" = '1' ] || { echo "admin de A le $a linhas (esperado 1)" >&2; exit 1; }
vaza="$(as_user "$ADMIN_A" "$ADMIN_A_JWT" "SELECT count(*) FROM public.query_telemetry WHERE empresa_id='$EMP_B'")"
[ "$vaza" = '0' ] || { echo "admin de A le $vaza linhas da empresa B" >&2; exit 1; }
nulo="$(as_user "$ADMIN_A" "$ADMIN_A_JWT" "SELECT count(*) FROM public.query_telemetry WHERE empresa_id IS NULL")"
[ "$nulo" = '0' ] || { echo "linha sem empresa vazou para o admin de A" >&2; exit 1; }
echo 'admin le apenas a telemetria da propria empresa; linha sem empresa fica fora'

# 4. Admin de outra empresa nao ve a empresa A.
b="$(as_user "$ADMIN_B" '{"role":"authenticated"}' "SELECT count(*) FROM public.query_telemetry WHERE empresa_id='$EMP_A'")"
[ "$b" = '0' ] || { echo "admin de B le $b linhas da empresa A" >&2; exit 1; }
echo 'admin de outra empresa nao le a telemetria'

# 5. Nao-admin continua fora, mesmo com grant de tabela.
c="$(as_user "$COLAB_A" '{"role":"authenticated"}' "SELECT count(*) FROM public.query_telemetry")"
[ "$c" = '0' ] || { echo "colaborador comum le $c linhas de telemetria" >&2; exit 1; }
echo 'colaborador comum continua sem acesso'

run_psql -q -c "REVOKE SELECT ON public.query_telemetry FROM authenticated;" >/dev/null

# 6. BYPASSRLS (como o service_role) continua vendo tudo.
run_psql -q -c "CREATE ROLE teste_bypass_rls NOLOGIN BYPASSRLS; GRANT SELECT ON public.query_telemetry TO teste_bypass_rls;" >/dev/null
svc="$(docker exec -i "$NAME" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 -c "SET ROLE teste_bypass_rls; SELECT count(*) FROM public.query_telemetry")"
[ "$svc" = '3' ] || { echo "papel com BYPASSRLS leu $svc linhas (esperado 3)" >&2; exit 1; }
echo 'papel com BYPASSRLS (como o service_role) continua lendo tudo'

# 7. Sidecar.
out="$(run_psql -qAt -f /tmp/telemetry_rls.verify.sql)"
[ "$out" = 'ok' ] || { echo "sidecar devolveu '$out' (esperado 'ok')" >&2; exit 1; }
echo 'sidecar de verificacao: ok'

echo 'P0_TELEMETRY_RLS_OK: policy deixou de decidir por JWT, escopada por empresa, grant de tabela preservado.'