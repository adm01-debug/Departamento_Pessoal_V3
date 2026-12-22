#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que ferias esta isolada por empresa.
#
# Bug provado aqui: a unica policy que concedia acesso a `authenticated` em
# public.ferias era "Authenticated users can manage ferias"
# (20251216170845, FOR ALL USING true) -- qualquer usuario autenticado lia e
# gravava ferias de QUALQUER empresa. Resgate 0e8ae4418ef3 (policy
# ferias_tenant_isol encontrada em banco Docker orfao) virou a migration
# 20261222121000_rls_ferias_tenant_isolamento.sql.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261222121000_rls_ferias_tenant_isolamento.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261222121000_rls_ferias_tenant_isolamento.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-ferias-tenant-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }
test -f "$VERIFY" || { echo "verify not found: $VERIFY" >&2; exit 1; }

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

USER_A='00000000-0000-4000-8000-0000000004a1'
USER_B='00000000-0000-4000-8000-0000000004b1'
USER_SEM_VINCULO='00000000-0000-4000-8000-0000000004c1'
EMPRESA_A='00000000-0000-4000-8000-0000000000a2'
EMPRESA_B='00000000-0000-4000-8000-0000000000b2'

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/ferias_rls.sql
docker cp "$VERIFY" "$NAME":/tmp/ferias_rls.verify.sql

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

CREATE TABLE public.user_empresas (user_id uuid NOT NULL, empresa_id uuid NOT NULL);
CREATE FUNCTION public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_empresas
     WHERE user_id = _user_id AND empresa_id = _empresa_id
  )
$$;
GRANT EXECUTE ON FUNCTION public.user_belongs_to_empresa(uuid, uuid) TO authenticated, service_role;

CREATE TABLE public.ferias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL,
  colaborador_id uuid,
  status text NOT NULL DEFAULT 'pendente'
);
ALTER TABLE public.ferias ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ferias TO authenticated;

-- Estado anterior (20251216170845): qualquer autenticado gerencia tudo.
CREATE POLICY "Authenticated users can manage ferias" ON public.ferias
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

INSERT INTO public.user_empresas (user_id, empresa_id) VALUES
  ('00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-0000000004b1', '00000000-0000-4000-8000-0000000000b2');
INSERT INTO public.ferias (empresa_id, status) VALUES
  ('00000000-0000-4000-8000-0000000000a2', 'aprovada'),
  ('00000000-0000-4000-8000-0000000000b2', 'pendente');
SQL

# 1. Reproduz o bug: usuario de A le as duas empresas.
antes="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_A'; SELECT count(*) FROM public.ferias")"
[ "$antes" = '2' ] || { echo "o bug nao se reproduz antes da migration (usuario de A le $antes, esperado 2)" >&2; exit 1; }
echo "bug reproduzido: usuario de A lia $antes registros de ferias, incluindo a empresa B"

run_psql -q -f /tmp/ferias_rls.sql >/dev/null
echo 'migration aplicada'

# 2. Depois da migration, so a propria empresa.
a_total="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_A'; SELECT count(*) FROM public.ferias")"
[ "$a_total" = '1' ] || { echo "usuario de A le $a_total registros (esperado 1)" >&2; exit 1; }
vaza="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_A'; SELECT count(*) FROM public.ferias WHERE empresa_id='$EMPRESA_B'")"
[ "$vaza" = '0' ] || { echo "usuario de A ainda le $vaza registros da empresa B" >&2; exit 1; }
echo 'usuario de A le apenas a propria empresa'

# 3. Escrita em empresa alheia nao alcanca linha nenhuma (WITH CHECK no insert,
#    USING no update/delete). A prova e o efeito no dado, nao o erro do psql:
#    com 0 linhas afetadas o comando termina com sucesso e sem tocar a empresa B.
run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_A'; INSERT INTO public.ferias (empresa_id) VALUES ('$EMPRESA_B')" >/dev/null 2>&1 \
  && { echo "usuario de A conseguiu inserir ferias na empresa B" >&2; exit 1; }
inseridas_b="$(run_psql -qAtc "SELECT count(*) FROM public.ferias WHERE empresa_id='$EMPRESA_B'")"
[ "$inseridas_b" = '1' ] || { echo "linhas da empresa B mudaram (achou $inseridas_b, esperado 1)" >&2; exit 1; }
afetadas="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_A'; WITH u AS (UPDATE public.ferias SET status='cancelada' RETURNING 1) SELECT count(*) FROM u")"
[ "$afetadas" = '1' ] || { echo "update do usuario de A afetou $afetadas linhas (esperado 1, so a propria)" >&2; exit 1; }
status_b="$(run_psql -qAtc "SELECT status FROM public.ferias WHERE empresa_id='$EMPRESA_B'")"
[ "$status_b" = 'pendente' ] || { echo "ferias da empresa B virou '$status_b' pela mao do usuario de A" >&2; exit 1; }
afetadas="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_A'; WITH d AS (DELETE FROM public.ferias RETURNING 1) SELECT count(*) FROM d")"
[ "$afetadas" = '1' ] || { echo "delete do usuario de A afetou $afetadas linhas (esperado 1, so a propria)" >&2; exit 1; }
restantes_b="$(run_psql -qAtc "SELECT count(*) FROM public.ferias WHERE empresa_id='$EMPRESA_B'")"
[ "$restantes_b" = '1' ] || { echo "usuario de A apagou ferias da empresa B (restaram $restantes_b)" >&2; exit 1; }
echo 'insert, update e delete em empresa alheia barrados; empresa B intacta'

# 4. Escrita na propria empresa continua funcionando. A prova de A ja foi feita
#    no passo 3 (update e delete afetaram a propria linha); aqui so o insert novo.
run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_A'; INSERT INTO public.ferias (empresa_id, status) VALUES ('$EMPRESA_A', 'pendente')" >/dev/null
proprias="$(run_psql -qAtc "SELECT count(*) FROM public.ferias WHERE empresa_id='$EMPRESA_A'")"
[ "$proprias" -ge 1 ] || { echo "usuario de A nao consegue mais inserir ferias na propria empresa" >&2; exit 1; }
echo 'escrita na propria empresa preservada'

# 5. Usuario sem vinculo nenhum nao ve nada.
orfa="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$USER_SEM_VINCULO'; SELECT count(*) FROM public.ferias")"
[ "$orfa" = '0' ] || { echo "usuario sem vinculo leu $orfa registros de ferias" >&2; exit 1; }
echo 'usuario sem vinculo nao le nenhuma ferias'

# 6. BYPASSRLS (como o service_role) continua vendo tudo: as 2 linhas originais
#    mais a que o usuario de A inseriu na propria empresa no passo 4.
run_psql -q -c "CREATE ROLE teste_bypass_rls NOLOGIN BYPASSRLS; GRANT SELECT ON public.ferias TO teste_bypass_rls;" >/dev/null
esperado="$(run_psql -qAtc "SELECT count(*) FROM public.ferias")"
svc="$(run_psql -qAtc "SET ROLE teste_bypass_rls; SELECT count(*) FROM public.ferias")"
[ "$svc" = "$esperado" ] || { echo "papel com BYPASSRLS leu $svc registros (esperado $esperado)" >&2; exit 1; }
echo "papel com BYPASSRLS (como o service_role) continua lendo tudo ($svc linhas)"

# 7. Idempotencia: rodar de novo nao duplica nem quebra.
run_psql -q -f /tmp/ferias_rls.sql >/dev/null
echo 'migration idempotente na segunda execucao'

# 8. Sidecar.
out="$(run_psql -qAt -f /tmp/ferias_rls.verify.sql)"
[ "$out" = 'ok' ] || { echo "sidecar de verificacao devolveu '$out' (esperado 'ok')" >&2; exit 1; }
echo 'sidecar de verificacao: ok'

echo 'P1_FERIAS_TENANT_ISOLAMENTO_OK: ferias escopada por empresa, escrita alheia barrada, service_role preservado.'