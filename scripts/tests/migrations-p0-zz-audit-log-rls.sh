#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que o admin de uma empresa deixou de ler a
# trilha de auditoria de outra.
#
# Bug provado aqui: as duas policies de leitura de audit_log_unified e
# audit_log_unified_archive (20260712222818:25-29 e 20260712232544:14-18)
# eram `has_role(auth.uid(), 'admin')` -- sem empresa_id nenhum.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261215200000_audit_log_unified_rls_por_empresa.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261215200000_audit_log_unified_rls_por_empresa.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-audit-log-rls-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }
test -f "$VERIFY" || { echo "verify not found: $VERIFY" >&2; exit 1; }

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

ADMIN_A='00000000-0000-4000-8000-0000000003a1'
ADMIN_B='00000000-0000-4000-8000-0000000003b1'
ADMIN_SEM_VINCULO='00000000-0000-4000-8000-0000000003c1'
COLAB_A='00000000-0000-4000-8000-0000000003d1'

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/audit_rls.sql
docker cp "$VERIFY" "$NAME":/tmp/audit_rls.verify.sql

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

CREATE TYPE public.app_role AS ENUM ('admin','gestor','rh','colaborador');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, role public.app_role NOT NULL);
CREATE TABLE public.user_empresas (user_id uuid NOT NULL, empresa_id uuid NOT NULL);

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin'::public.app_role)
$$;

CREATE FUNCTION public.get_user_empresas(_user_id uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT empresa_id FROM public.user_empresas WHERE user_id = _user_id
$$;

CREATE FUNCTION public.get_auth_empresa_id() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.empresa_id', true), '')::uuid
$$;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role), public.is_admin(uuid),
  public.get_user_empresas(uuid), public.get_auth_empresa_id() TO authenticated, service_role;

CREATE TABLE public.audit_log_unified (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  acao text
);
CREATE TABLE public.audit_log_unified_archive (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  acao text
);
ALTER TABLE public.audit_log_unified ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log_unified_archive ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.audit_log_unified, public.audit_log_unified_archive TO authenticated;

-- Estado anterior: leitura liberada para admin de qualquer empresa.
CREATE POLICY "Admins can view unified audit log" ON public.audit_log_unified
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins podem ler audit archive" ON public.audit_log_unified_archive
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-4000-8000-0000000003a1', 'admin'),
  ('00000000-0000-4000-8000-0000000003b1', 'admin'),
  ('00000000-0000-4000-8000-0000000003c1', 'admin'),
  ('00000000-0000-4000-8000-0000000003d1', 'colaborador');
INSERT INTO public.user_empresas (user_id, empresa_id) VALUES
  ('00000000-0000-4000-8000-0000000003a1', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000003b1', '00000000-0000-4000-8000-0000000000b1'),
  ('00000000-0000-4000-8000-0000000003d1', '00000000-0000-4000-8000-0000000000a1');
INSERT INTO public.audit_log_unified (empresa_id, acao) VALUES
  ('00000000-0000-4000-8000-0000000000a1', 'a'),
  ('00000000-0000-4000-8000-0000000000b1', 'b'),
  (NULL, 'plataforma');
INSERT INTO public.audit_log_unified_archive (empresa_id, acao) VALUES
  ('00000000-0000-4000-8000-0000000000a1', 'a'),
  ('00000000-0000-4000-8000-0000000000b1', 'b');
SQL

# 1. Reproduz o bug antes da migration: admin de A le 3 registros (inclusive os de B).
antes="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$ADMIN_A'; SET \"request.jwt.claim.empresa_id\"='00000000-0000-4000-8000-0000000000a1'; SELECT count(*) FROM public.audit_log_unified")"
[ "$antes" = '3' ] || { echo "o bug nao se reproduz antes da migration (admin de A le $antes, esperado 3)" >&2; exit 1; }
echo "bug reproduzido: admin de A lia $antes registros, incluindo a trilha da empresa B"

run_psql -q -f /tmp/audit_rls.sql >/dev/null
echo 'migration aplicada'

# 2. Admin de A passa a ler so os registros das empresas dele.
a_total="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$ADMIN_A'; SET \"request.jwt.claim.empresa_id\"='00000000-0000-4000-8000-0000000000a1'; SELECT count(*) FROM public.audit_log_unified")"
[ "$a_total" = '1' ] || { echo "admin de A le $a_total registros (esperado 1)" >&2; exit 1; }
vaza="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$ADMIN_A'; SET \"request.jwt.claim.empresa_id\"='00000000-0000-4000-8000-0000000000a1'; SELECT count(*) FROM public.audit_log_unified WHERE empresa_id='00000000-0000-4000-8000-0000000000b1'")"
[ "$vaza" = '0' ] || { echo "admin de A ainda le $vaza registros da empresa B" >&2; exit 1; }
nulo="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$ADMIN_A'; SET \"request.jwt.claim.empresa_id\"='00000000-0000-4000-8000-0000000000a1'; SELECT count(*) FROM public.audit_log_unified WHERE empresa_id IS NULL")"
[ "$nulo" = '0' ] || { echo "registro de plataforma (empresa nula) vazou para admin de A" >&2; exit 1; }
echo 'admin de A le so a propria empresa; registro de plataforma fica fora'

# 3. Admin de B continua lendo a propria empresa (o vinculo vale nos dois sentidos).
b_total="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$ADMIN_B'; SELECT count(*) FROM public.audit_log_unified WHERE empresa_id='00000000-0000-4000-8000-0000000000b1'")"
[ "$b_total" = '1' ] || { echo "admin de B le $b_total registros da propria empresa (esperado 1)" >&2; exit 1; }
echo 'admin de B continua lendo a trilha da propria empresa'

# 4. Admin sem vinculo nenhum continua sem enxergar trilha de empresa.
orfa="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$ADMIN_SEM_VINCULO'; SET \"request.jwt.claim.empresa_id\"='00000000-0000-4000-8000-0000000000a1'; SELECT count(*) FROM public.audit_log_unified")"
if [ "$orfa" != '0' ]; then
  # Aceitavel apenas se a empresa do claim for realmente dele -- nao e o caso.
  echo "admin sem vinculo leu $orfa registros de uma empresa que nao e dele" >&2
  exit 1
fi
echo 'admin sem vinculo nao le trilha de empresa alheia'

# 5. Nao-admin continua fora.
colab="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COLAB_A'; SET \"request.jwt.claim.empresa_id\"='00000000-0000-4000-8000-0000000000a1'; SELECT count(*) FROM public.audit_log_unified")"
[ "$colab" = '0' ] || { echo "colaborador comum le $colab registros de auditoria" >&2; exit 1; }
echo 'colaborador comum continua sem acesso'

# 6. Arquivo morto: mesma regra.
arch="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$ADMIN_A'; SET \"request.jwt.claim.empresa_id\"='00000000-0000-4000-8000-0000000000a1'; SELECT count(*) FROM public.audit_log_unified_archive WHERE empresa_id='00000000-0000-4000-8000-0000000000b1'")"
[ "$arch" = '0' ] || { echo "admin de A le $arch registros arquivados da empresa B" >&2; exit 1; }
echo 'arquivo morto escopado por empresa'

# 7. BYPASSRLS (como o service_role) continua vendo tudo.
run_psql -q -c "CREATE ROLE teste_bypass_rls NOLOGIN BYPASSRLS; GRANT SELECT ON public.audit_log_unified TO teste_bypass_rls;" >/dev/null
svc="$(run_psql -qAtc "SET ROLE teste_bypass_rls; SELECT count(*) FROM public.audit_log_unified")"
[ "$svc" = '3' ] || { echo "papel com BYPASSRLS leu $svc registros (esperado 3)" >&2; exit 1; }
echo 'papel com BYPASSRLS (como o service_role) continua lendo tudo'

# 8. Sidecar.
out="$(run_psql -qAt -f /tmp/audit_rls.verify.sql)"
[ "$out" = 'ok' ] || { echo "sidecar de verificacao devolveu '$out' (esperado 'ok')" >&2; exit 1; }
echo 'sidecar de verificacao: ok'

echo 'P0_AUDIT_LOG_RLS_OK: trilha de auditoria escopada por empresa, admin sem vinculo barrado, service_role preservado.'