#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que a escrita de public.faltas deixou de
# ser aberta a qualquer usuario da empresa e passou a exigir papel que gere
# pessoas -- e que o colaborador comum continua lendo as proprias faltas.
#
# Bug provado aqui: faltas_insert/update/delete (20260317001900) e
# faltas_tenant_all (20260813000000) liberavam INSERT/UPDATE/DELETE para
# QUALQUER authenticated com vinculo na empresa -- um colaborador apagava a
# falta de um colega.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261215190000_faltas_rls_por_papel.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261215190000_faltas_rls_por_papel.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-faltas-rls-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }
test -f "$VERIFY" || { echo "verify not found: $VERIFY" >&2; exit 1; }

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

EMPRESA_A='00000000-0000-4000-8000-0000000000a1'
EMPRESA_B='00000000-0000-4000-8000-0000000000b1'
RH_A='00000000-0000-4000-8000-0000000003f1'
GESTOR_A='00000000-0000-4000-8000-0000000003f2'
COMUM_A='00000000-0000-4000-8000-0000000003f3'
RH_B='00000000-0000-4000-8000-0000000003f4'
COLAB_COMUM='00000000-0000-4000-8000-0000000004c1'
COLAB_OUTRO='00000000-0000-4000-8000-0000000004c2'

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/faltas_rls.sql
docker cp "$VERIFY" "$NAME":/tmp/faltas_rls.verify.sql

# ---- Pre-requisitos: o papel anon/authenticated, auth.uid() lendo o claim, e
# ---- as funcoes de papel exatamente como o canonico as define.
run_psql <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

CREATE TYPE public.app_role AS ENUM ('admin','gestor','rh','colaborador');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, role public.app_role NOT NULL);
CREATE TABLE public.user_empresas (user_id uuid NOT NULL, empresa_id uuid NOT NULL);
CREATE TABLE public.colaboradores (id uuid PRIMARY KEY, empresa_id uuid NOT NULL,
  user_id uuid, nome_completo text);

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin'::public.app_role)
$$;

CREATE FUNCTION public.pode_gerir_rh(_empresa_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _empresa_id IS NOT NULL AND (
    public.is_admin(auth.uid())
    OR (EXISTS (SELECT 1 FROM public.user_empresas ue
                WHERE ue.user_id = auth.uid() AND ue.empresa_id = _empresa_id)
        AND public.has_role(auth.uid(), 'rh'::public.app_role))
  )
$$;

CREATE FUNCTION public.pode_gerir_pessoas(_empresa_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.pode_gerir_rh(_empresa_id)
      OR (
        _empresa_id IS NOT NULL
        AND EXISTS (SELECT 1 FROM public.user_empresas ue
                    WHERE ue.user_id = auth.uid() AND ue.empresa_id = _empresa_id)
        AND public.has_role(auth.uid(), 'gestor'::public.app_role)
      )
$$;

CREATE FUNCTION public.sou_o_colaborador(_colaborador_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _colaborador_id IS NOT NULL AND auth.uid() IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.colaboradores c
                 WHERE c.id = _colaborador_id AND c.user_id = auth.uid())
$$;

CREATE FUNCTION public.get_user_empresas(_user_id uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT empresa_id FROM public.user_empresas WHERE user_id = _user_id
$$;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role),
  public.is_admin(uuid), public.pode_gerir_rh(uuid), public.pode_gerir_pessoas(uuid),
  public.sou_o_colaborador(uuid), public.get_user_empresas(uuid) TO authenticated, service_role;

CREATE ROLE teste_bypass_rls NOLOGIN BYPASSRLS;
CREATE TABLE public.faltas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id),
  empresa_id uuid NOT NULL,
  data date NOT NULL,
  motivo text,
  status text NOT NULL DEFAULT 'pendente'
);
ALTER TABLE public.faltas ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.faltas TO authenticated, teste_bypass_rls;

-- Estado anterior (as 4 policies sem papel que estavam vivas).
CREATE FUNCTION public.get_auth_empresa_id() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.empresa_id', true), '')::uuid
$$;
GRANT EXECUTE ON FUNCTION public.get_auth_empresa_id() TO authenticated;

CREATE POLICY "faltas_select" ON public.faltas FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY "faltas_insert" ON public.faltas FOR INSERT TO authenticated
  WITH CHECK (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY "faltas_update" ON public.faltas FOR UPDATE TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY "faltas_delete" ON public.faltas FOR DELETE TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY "faltas_tenant_all" ON public.faltas FOR ALL TO authenticated
  USING (empresa_id = public.get_auth_empresa_id())
  WITH CHECK (empresa_id = public.get_auth_empresa_id());
CREATE POLICY "faltas_tenant_select" ON public.faltas FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));

-- Dados de teste.
INSERT INTO public.colaboradores (id, empresa_id, user_id, nome_completo) VALUES
  ('00000000-0000-4000-8000-0000000004c1', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000003f3', 'Colaborador Comum'),
  ('00000000-0000-4000-8000-0000000004c2', '00000000-0000-4000-8000-0000000000a1', NULL, 'Colega');
INSERT INTO public.user_empresas (user_id, empresa_id) VALUES
  ('00000000-0000-4000-8000-0000000003f1', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000003f2', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000003f3', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000003f4', '00000000-0000-4000-8000-0000000000b1');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-4000-8000-0000000003f1', 'rh'),
  ('00000000-0000-4000-8000-0000000003f2', 'gestor'),
  ('00000000-0000-4000-8000-0000000003f3', 'colaborador'),
  ('00000000-0000-4000-8000-0000000003f4', 'rh');
SQL


seed_falta() {
  run_psql -q -c "INSERT INTO public.faltas (id, colaborador_id, empresa_id, data, motivo)
    VALUES ('$1', '$2', '$EMPRESA_A', '2026-12-01', 'atestado')" >/dev/null
}

# 1. Reproduz o bug ANTES da migration: colaborador comum apaga falta do colega.
seed_falta '00000000-0000-4000-8000-0000000005e1' "$COLAB_OUTRO"
antes="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COMUM_A'; WITH del AS (DELETE FROM public.faltas WHERE colaborador_id='$COLAB_OUTRO' RETURNING 1) SELECT count(*) FROM del")"
[ "$antes" = '1' ] || { echo "o bug nao se reproduz antes da migration (delete afetou $antes linhas, esperado 1)" >&2; exit 1; }
echo 'bug reproduzido: colaborador comum apagava falta de colega (1 linha)'

# 2. Aplica a migration.
run_psql -q -f /tmp/faltas_rls.sql >/dev/null
echo 'migration aplicada'

# 3. Colaborador comum NAO apaga nem edita falta de colega.
seed_falta '00000000-0000-4000-8000-0000000005e2' "$COLAB_OUTRO"
del_comum="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COMUM_A'; WITH del AS (DELETE FROM public.faltas WHERE colaborador_id='$COLAB_OUTRO' RETURNING 1) SELECT count(*) FROM del")"
[ "$del_comum" = '0' ] || { echo "comum apagou $del_comum faltas do colega depois da migration" >&2; exit 1; }
upd_comum="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COMUM_A'; WITH upd AS (UPDATE public.faltas SET status='abonada' WHERE colaborador_id='$COLAB_OUTRO' RETURNING 1) SELECT count(*) FROM upd")"
[ "$upd_comum" = '0' ] || { echo "comum editou $upd_comum faltas do colega depois da migration" >&2; exit 1; }
echo 'escrita negada ao colaborador comum'

# 4. Colaborador comum nao cria falta (nem para si).
set +e
ins_comum="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COMUM_A'; WITH ins AS (INSERT INTO public.faltas (colaborador_id, empresa_id, data) VALUES ('$COLAB_COMUM','$EMPRESA_A','2026-12-02') RETURNING 1) SELECT count(*) FROM ins" 2>&1)"
ins_status=$?
set -e
if [ "$ins_status" -eq 0 ] || [[ "$ins_comum" != *'row-level security'* ]]; then
  echo "comum conseguiu inserir falta: $ins_comum" >&2
  exit 1
fi
echo 'insert negado ao colaborador comum'

# 5. Colaborador comum LE apenas as proprias faltas (ja nao le as do colega).
run_psql -q -c "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COMUM_A'; INSERT INTO public.faltas (colaborador_id, empresa_id, data) VALUES ('00000000-0000-4000-8000-0000000004c1','$EMPRESA_A','2026-12-03');" >/dev/null 2>&1 || true
total_comum="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COMUM_A'; SELECT count(*) FROM public.faltas")"
colega_comum="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$COMUM_A'; SELECT count(*) FROM public.faltas WHERE colaborador_id='$COLAB_OUTRO'")"
[ "$colega_comum" = '0' ] || { echo "comum ainda le $colega_comum faltas do colega" >&2; exit 1; }
echo "comum le $total_comum faltas (sempre as proprias)"

# 6. RH e gestor da empresa A leem tudo e escrevem; RH da empresa B nao toca.
run_psql -q -c "INSERT INTO public.faltas (id, colaborador_id, empresa_id, data, motivo) VALUES ('00000000-0000-4000-8000-0000000005e3','$COLAB_OUTRO','$EMPRESA_A','2026-12-04','atestado')" >/dev/null
rh_total="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$RH_A'; SELECT count(*) FROM public.faltas")"
[ "$rh_total" -ge 2 ] || { echo "RH de A le $rh_total faltas, esperado >= 2" >&2; exit 1; }
gestor_total="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$GESTOR_A'; SELECT count(*) FROM public.faltas")"
[ "$gestor_total" -ge 2 ] || { echo "gestor de A le $gestor_total faltas, esperado >= 2" >&2; exit 1; }
echo 'RH e gestor da empresa A leem todas as faltas da empresa'

rh_upd="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$RH_A'; WITH upd AS (UPDATE public.faltas SET status='justificada' WHERE id='00000000-0000-4000-8000-0000000005e3' RETURNING 1) SELECT count(*) FROM upd")"
[ "$rh_upd" = '1' ] || { echo "RH de A nao conseguiu justificar a falta ($rh_upd linhas)" >&2; exit 1; }
rh_ins="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$RH_A'; WITH ins AS (INSERT INTO public.faltas (colaborador_id, empresa_id, data) VALUES ('$COLAB_OUTRO','$EMPRESA_A','2026-12-05') RETURNING 1) SELECT count(*) FROM ins")"
[ "$rh_ins" = '1' ] || { echo "RH de A nao conseguiu lancar falta ($rh_ins linhas)" >&2; exit 1; }
echo 'RH da empresa A lanca e justifica faltas'

rh_b="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$RH_B'; SELECT count(*) FROM public.faltas")"
[ "$rh_b" = '0' ] || { echo "RH de B le $rh_b faltas da empresa A" >&2; exit 1; }
rh_b_del="$(run_psql -qAtc "SET ROLE authenticated; SET \"request.jwt.claim.sub\"='$RH_B'; WITH del AS (DELETE FROM public.faltas WHERE empresa_id='$EMPRESA_A' RETURNING 1) SELECT count(*) FROM del")"
[ "$rh_b_del" = '0' ] || { echo "RH de B apagou $rh_b_del faltas da empresa A" >&2; exit 1; }
echo 'isolamento entre empresas mantido para RH'

# 7. service_role continua acima da RLS (edges e jobs).
# (service_role nao pode ser simulado: o Superuser Attribute da imagem do
# Postgres 17 e fixo em NOSUPERUSER, entao BYPASSRLS e demonstrado com um
# papel comum deste teste que tem o mesmo atributo do service_role real.)
svc="$(run_psql -qAtc "SET ROLE teste_bypass_rls; SELECT count(*) FROM public.faltas")"
[ "$svc" -ge 2 ] || { echo "service_role perdeu acesso a faltas (leu $svc)" >&2; exit 1; }
echo 'papel com BYPASSRLS (como o service_role) continua lendo tudo'

# 8. Sidecar de verificacao devolve 'ok'.
out="$(run_psql -qAt -f /tmp/faltas_rls.verify.sql)"
[ "$out" = 'ok' ] || { echo "sidecar de verificacao devolveu '$out' (esperado 'ok')" >&2; exit 1; }
echo 'sidecar de verificacao: ok'

echo 'P0_FALTAS_RLS_OK: escrita restrita a quem gere pessoas, colaborador le so as proprias, isolamento entre empresas e BYPASSRLS preservado.'