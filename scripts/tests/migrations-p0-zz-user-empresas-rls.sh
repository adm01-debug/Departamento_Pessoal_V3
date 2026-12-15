#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que o vinculo usuario/empresa deixou de ser
# administravel por admin de OUTRA empresa.
#
# Bug provado aqui: a policy "Admins podem gerenciar associacoes"
# (20251220140409:119-123) era `FOR ALL USING (is_admin(auth.uid()))`, sem
# empresa_id -- admin de qualquer tenant lia, criava, alterava e apagava
# vinculo de qualquer outro tenant.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261216092000_user_empresas_rls_por_empresa.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261216092000_user_empresas_rls_por_empresa.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-user-empresas-rls-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }
test -f "$VERIFY" || { echo "verify not found: $VERIFY" >&2; exit 1; }

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

ADMIN_A='00000000-0000-4000-8000-0000000005a1'
ADMIN_B='00000000-0000-4000-8000-0000000005b1'
COLAB_A='00000000-0000-4000-8000-0000000005a2'
COLAB_A2='00000000-0000-4000-8000-0000000005a3'
COLAB_B='00000000-0000-4000-8000-0000000005b2'
EMP_A='00000000-0000-4000-8000-0000000000a1'
EMP_B='00000000-0000-4000-8000-0000000000b1'

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/ue_rls.sql
docker cp "$VERIFY" "$NAME":/tmp/ue_rls.verify.sql

run_psql <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

CREATE TYPE public.app_role AS ENUM ('admin','gestor','rh','user');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, role public.app_role NOT NULL);

CREATE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (_user_id = auth.uid() OR auth.uid() IS NULL)
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin')
$$;

CREATE TABLE public.user_empresas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  empresa_id uuid NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, empresa_id)
);

CREATE FUNCTION public.get_user_empresas(_user_id uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT empresa_id FROM public.user_empresas WHERE user_id = _user_id
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(uuid), public.get_user_empresas(uuid)
  TO authenticated, service_role;

ALTER TABLE public.user_empresas ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_empresas TO authenticated;
GRANT ALL ON public.user_empresas TO service_role;

-- Estado anterior, literal de 20251220140409:112-123.
CREATE POLICY "Usuarios podem ver suas associacoes" ON public.user_empresas
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Admins podem gerenciar associacoes" ON public.user_empresas
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-4000-8000-0000000005a1', 'admin'),
  ('00000000-0000-4000-8000-0000000005b1', 'admin'),
  ('00000000-0000-4000-8000-0000000005a2', 'user'),
  ('00000000-0000-4000-8000-0000000005a3', 'user'),
  ('00000000-0000-4000-8000-0000000005b2', 'user');
INSERT INTO public.user_empresas (user_id, empresa_id) VALUES
  ('00000000-0000-4000-8000-0000000005a1', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000005a2', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000005a3', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000005b1', '00000000-0000-4000-8000-0000000000b1'),
  ('00000000-0000-4000-8000-0000000005b2', '00000000-0000-4000-8000-0000000000b1');
SQL

as_user() { docker exec -i "$NAME" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 -c "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$1'; $2"; }
as_user_expect_error() {
  docker exec -i "$NAME" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 -c "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$1'; $2" 2>&1
}

# 1. Bug antes da migration: admin de B enxerga o vinculo dos usuarios de A.
antes="$(as_user "$ADMIN_B" "SELECT count(*) FROM public.user_empresas WHERE empresa_id='$EMP_A'")"
[ "$antes" = '3' ] || { echo "o bug nao se reproduz antes da migration (admin de B le $antes vinculos de A, esperado 3)" >&2; exit 1; }
echo "bug reproduzido: admin de B lia $antes vinculos da empresa A"

run_psql -q -f /tmp/ue_rls.sql >/dev/null
echo 'migration aplicada'

# 2. Admin de B nao ve mais vinculo de A; continua vendo os da propria empresa.
b_a="$(as_user "$ADMIN_B" "SELECT count(*) FROM public.user_empresas WHERE empresa_id='$EMP_A'")"
[ "$b_a" = '0' ] || { echo "admin de B ainda le $b_a vinculos da empresa A" >&2; exit 1; }
b_b="$(as_user "$ADMIN_B" "SELECT count(*) FROM public.user_empresas WHERE empresa_id='$EMP_B'")"
[ "$b_b" = '2' ] || { echo "admin de B le $b_b vinculos da propria empresa (esperado 2)" >&2; exit 1; }
echo 'admin de B perdeu o acesso a A e mantem o da propria empresa'

# 3. Admin de A administra a propria empresa (SELECT/INSERT/UPDATE/DELETE).
a_a="$(as_user "$ADMIN_A" "SELECT count(*) FROM public.user_empresas WHERE empresa_id='$EMP_A'")"
[ "$a_a" = '3' ] || { echo "admin de A le $a_a vinculos da propria empresa (esperado 3)" >&2; exit 1; }
ins="$(as_user "$ADMIN_A" "INSERT INTO public.user_empresas (user_id, empresa_id) VALUES ('00000000-0000-4000-8000-0000000005a2','00000000-0000-4000-8000-0000000000a1') ON CONFLICT DO NOTHING RETURNING 'ok'")"
upd="$(as_user "$ADMIN_A" "UPDATE public.user_empresas SET is_default = true WHERE user_id='00000000-0000-4000-8000-0000000005a3' AND empresa_id='$EMP_A' RETURNING 'ok'")"
del="$(as_user "$ADMIN_A" "DELETE FROM public.user_empresas WHERE user_id='00000000-0000-4000-8000-0000000005a3' AND empresa_id='$EMP_A' RETURNING 'ok'")"
[ "$ins" = 'ok' ] && [ "$upd" = 'ok' ] && [ "$del" = 'ok' ] || { echo "admin de A nao administra a propria empresa (ins='$ins' upd='$upd' del='$del')" >&2; exit 1; }
echo 'admin de A continua lendo, criando, alterando e apagando na propria empresa'

# 4. Admin de B nao cria vinculo na empresa A.
err="$(as_user_expect_error "$ADMIN_B" "INSERT INTO public.user_empresas (user_id, empresa_id) VALUES ('00000000-0000-4000-8000-0000000005a2','00000000-0000-4000-8000-0000000000a1')")"
case "$err" in
  *"row-level security"*) echo 'admin de B e barrado ao criar vinculo em A' ;;
  *) echo "admin de B nao foi barrado ao inserir em A: $err" >&2; exit 1 ;;
esac

# 5. Admin de B nao altera nem apaga vinculo de A.
upd_b="$(as_user "$ADMIN_B" "UPDATE public.user_empresas SET is_default = true WHERE empresa_id='$EMP_A' RETURNING 'ok'")"
del_b="$(as_user "$ADMIN_B" "DELETE FROM public.user_empresas WHERE empresa_id='$EMP_A' RETURNING 'ok'")"
[ -z "$upd_b" ] && [ -z "$del_b" ] || { echo "admin de B alterou/apagou vinculo de A (upd='$upd_b' del='$del_b')" >&2; exit 1; }
echo 'admin de B nao altera nem apaga vinculo de A'

# 6. Admin de B nao consegue mover vinculo da propria empresa para A.
err_mv="$(as_user_expect_error "$ADMIN_B" "UPDATE public.user_empresas SET empresa_id='$EMP_A' WHERE empresa_id='$EMP_B'")"
case "$err_mv" in
  *"row-level security"*) echo 'movimentacao de vinculo para empresa alheia e barrada pelo WITH CHECK' ;;
  *) echo "admin de B moveu vinculo para A: $err_mv" >&2; exit 1 ;;
esac

# 7. Colaborador comum continua lendo apenas o proprio vinculo.
c="$(as_user "$COLAB_A" "SELECT count(*) FROM public.user_empresas")"
[ "$c" = '1' ] || { echo "colaborador comum le $c vinculos (esperado 1: o proprio)" >&2; exit 1; }
c_emp="$(as_user "$COLAB_A" "SELECT count(*) FROM public.user_empresas WHERE empresa_id='$EMP_A'")"
[ "$c_emp" = '1' ] || { echo "colaborador comum le $c_emp vinculos da propria empresa (esperado 1)" >&2; exit 1; }
echo 'colaborador comum continua vendo apenas o proprio vinculo'

# 8. Colaborador comum nao consegue inserir vinculo (sem escape de auto-vinculo).
err_c="$(as_user_expect_error "$COLAB_A" "INSERT INTO public.user_empresas (user_id, empresa_id) VALUES ('00000000-0000-4000-8000-0000000005a2','00000000-0000-4000-8000-0000000000b1')")"
case "$err_c" in
  *"row-level security"*) echo 'colaborador comum nao se auto-vincula a outra empresa' ;;
  *) echo "colaborador comum inseriu vinculo: $err_c" >&2; exit 1 ;;
esac

# 9. BYPASSRLS (como o service_role) continua vendo tudo -- provisionamento
#    por trigger SECURITY DEFINER nao depende da policy.
run_psql -q -c "CREATE ROLE teste_bypass_rls NOLOGIN BYPASSRLS; GRANT SELECT ON public.user_empresas TO teste_bypass_rls;" >/dev/null
svc="$(docker exec -i "$NAME" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 -c "SET ROLE teste_bypass_rls; SELECT count(*) FROM public.user_empresas")"
[ "$svc" = '5' ] || { echo "papel com BYPASSRLS leu $svc linhas (esperado 5)" >&2; exit 1; }
echo 'papel com BYPASSRLS (como o service_role) continua lendo tudo'

# 10. Sidecar.
out="$(run_psql -qAt -f /tmp/ue_rls.verify.sql)"
[ "$out" = 'ok' ] || { echo "sidecar devolveu '$out' (esperado 'ok')" >&2; exit 1; }
echo 'sidecar de verificacao: ok'

echo 'P0_USER_EMPRESAS_RLS_OK: vinculo escopado por empresa; admin so administra a propria; auto-leitura preservada; BYPASSRLS intacto.'
