#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que a fila de processamento deixou de ser
# lida por quem nao tem vinculo com a empresa da linha.
#
# Bug provado aqui: a unica policy de leitura de public.fila_processamento
# (20260522150310:20-25) era `auth.uid() = usuario_id` -- sem empresa_id --,
# entao o autor lia a fila da propria conta em qualquer empresa, e nenhum
# gestor/rh/admin da empresa enxergava a fila.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261216090000_fila_processamento_rls_por_empresa.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261216090000_fila_processamento_rls_por_empresa.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-fila-rls-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }
test -f "$VERIFY" || { echo "verify not found: $VERIFY" >&2; exit 1; }

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

AUTOR_A='00000000-0000-4000-8000-0000000004a1'
GESTOR_A='00000000-0000-4000-8000-0000000004a2'
ADMIN_B='00000000-0000-4000-8000-0000000004b1'
COLAB_A='00000000-0000-4000-8000-0000000004a3'
EMP_A='00000000-0000-4000-8000-0000000000a1'
EMP_B='00000000-0000-4000-8000-0000000000b1'

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/fila_rls.sql
docker cp "$VERIFY" "$NAME":/tmp/fila_rls.verify.sql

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
CREATE TABLE public.user_empresas (user_id uuid NOT NULL, empresa_id uuid NOT NULL);

CREATE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (_user_id = auth.uid() OR auth.uid() IS NULL)
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin')
$$;

CREATE FUNCTION public.get_user_empresas(_user_id uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT empresa_id FROM public.user_empresas WHERE user_id = _user_id
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(uuid), public.get_user_empresas(uuid)
  TO authenticated, service_role;

CREATE TABLE public.fila_processamento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_tarefa text NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  usuario_id uuid,
  empresa_id uuid
);
ALTER TABLE public.fila_processamento ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.fila_processamento TO authenticated;

-- Estado anterior: autor le a propria conta, sem empresa.
CREATE POLICY "Usu?rios podem ver suas pr?prias tarefas" ON public.fila_processamento
  FOR SELECT TO authenticated
  USING (auth.uid() = usuario_id);

INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-4000-8000-0000000004a2', 'gestor'),
  ('00000000-0000-4000-8000-0000000004a2', 'user'),
  ('00000000-0000-4000-8000-0000000004b1', 'admin'),
  ('00000000-0000-4000-8000-0000000004a3', 'user');
INSERT INTO public.user_empresas (user_id, empresa_id) VALUES
  ('00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000004a2', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000004b1', '00000000-0000-4000-8000-0000000000b1'),
  ('00000000-0000-4000-8000-0000000004a3', '00000000-0000-4000-8000-0000000000a1');
-- O autor dispara uma tarefa na empresa A e outra na empresa B.
INSERT INTO public.fila_processamento (tipo_tarefa, usuario_id, empresa_id) VALUES
  ('importacao', '00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000000a1'),
  ('importacao', '00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000000b1'),
  ('relatorio', NULL, '00000000-0000-4000-8000-0000000000a1');
SQL

as_user() { docker exec -i "$NAME" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 -c "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$1'; $2"; }

# 1. Bug antes da migration: o autor le a fila da propria conta inclusive da empresa B.
antes="$(as_user "$AUTOR_A" "SELECT count(*) FROM public.fila_processamento")"
[ "$antes" = '2' ] || { echo "o bug nao se reproduz antes da migration (autor le $antes, esperado 2)" >&2; exit 1; }
echo "bug reproduzido: autor lia $antes tarefas, incluindo a da empresa B em que nao tem vinculo"

run_psql -q -f /tmp/fila_rls.sql >/dev/null
echo 'migration aplicada'

# 2. Autor so ve a propria tarefa dentro das empresas dele.
a="$(as_user "$AUTOR_A" "SELECT count(*) FROM public.fila_processamento")"
[ "$a" = '1' ] || { echo "autor le $a tarefas (esperado 1)" >&2; exit 1; }
b="$(as_user "$AUTOR_A" "SELECT count(*) FROM public.fila_processamento WHERE empresa_id='$EMP_B'")"
[ "$b" = '0' ] || { echo "autor ainda le $b tarefas da empresa sem vinculo" >&2; exit 1; }
echo 'autor le so a propria tarefa, dentro da empresa vinculada'

# 3. Gestor da empresa A ve a fila da empresa A, inclusive a tarefa sem autor.
g="$(as_user "$GESTOR_A" "SELECT count(*) FROM public.fila_processamento WHERE empresa_id='$EMP_A'")"
[ "$g" = '2' ] || { echo "gestor le $g tarefas da propria empresa (esperado 2)" >&2; exit 1; }
echo 'gestor/rh le a fila da propria empresa, inclusive tarefa sem autor'

# 4. Admin da empresa B nao ve a fila da empresa A.
ab="$(as_user "$ADMIN_B" "SELECT count(*) FROM public.fila_processamento WHERE empresa_id='$EMP_A'")"
[ "$ab" = '0' ] || { echo "admin de B le $ab tarefas da empresa A" >&2; exit 1; }
echo 'admin de outra empresa nao le a fila'

# 5. Colaborador comum ve apenas a propria (nenhuma).
c="$(as_user "$COLAB_A" "SELECT count(*) FROM public.fila_processamento")"
[ "$c" = '0' ] || { echo "colaborador comum le $c tarefas da fila" >&2; exit 1; }
echo 'colaborador comum continua sem acesso'

# 6. Nenhuma permissao de escrita foi aberta para authenticated.
run_psql -q <<'SQL' >/dev/null
DO $$
BEGIN
  BEGIN
    EXECUTE 'SET ROLE authenticated';
    EXECUTE 'SET "request.jwt.claim.sub" = ''00000000-0000-4000-8000-0000000004b1''';
    INSERT INTO public.fila_processamento (tipo_tarefa, empresa_id)
      VALUES ('forjada', '00000000-0000-4000-8000-0000000000a1');
    RAISE EXCEPTION 'authenticated conseguiu inserir na fila';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- esperado: sem GRANT de INSERT para authenticated
  END;
END
$$;
SQL
echo 'authenticated continua sem escrita na fila'

# 7. BYPASSRLS (como o service_role) continua vendo tudo.
run_psql -q -c "CREATE ROLE teste_bypass_rls NOLOGIN BYPASSRLS; GRANT SELECT ON public.fila_processamento TO teste_bypass_rls;" >/dev/null
svc="$(docker exec -i "$NAME" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 -c "SET ROLE teste_bypass_rls; SELECT count(*) FROM public.fila_processamento")"
[ "$svc" = '3' ] || { echo "papel com BYPASSRLS leu $svc linhas (esperado 3)" >&2; exit 1; }
echo 'papel com BYPASSRLS (como o service_role) continua lendo tudo'

# 8. Sidecar.
out="$(run_psql -qAt -f /tmp/fila_rls.verify.sql)"
[ "$out" = 'ok' ] || { echo "sidecar devolveu '$out' (esperado 'ok')" >&2; exit 1; }
echo 'sidecar de verificacao: ok'

echo 'P0_FILA_RLS_OK: fila escopada por empresa, autor so o proprio, gestor/rh/admin por empresa, escrita fechada.'