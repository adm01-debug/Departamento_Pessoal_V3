#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, a comissao por cargo e por pessoa:
# precedencia pessoa > cargo > padrao (4%), vigencia, nada se apaga, so
# admin/RH da empresa grava e parametros comissao.* so mudam pela funcao.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
M="$REPO_ROOT/supabase/migrations"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-comissao-regras-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -q -U postgres -v ON_ERROR_STOP=1 "$@"; }

docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"

run_psql <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
CREATE TABLE public.empresas (id uuid PRIMARY KEY, created_at timestamptz DEFAULT now());
CREATE TABLE public.cargos (id uuid PRIMARY KEY, empresa_id uuid, nome text NOT NULL);
CREATE TABLE public.colaboradores (id uuid PRIMARY KEY, empresa_id uuid NOT NULL, user_id uuid,
  nome_completo text NOT NULL, cargo text NOT NULL, cargo_id uuid, status text NOT NULL DEFAULT 'ativo');
CREATE TABLE public.parametros_sistema (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL, nome text NOT NULL, valor text, tipo_dado text,
  updated_at timestamptz DEFAULT now(), UNIQUE (empresa_id, nome));
CREATE TABLE public.user_roles (user_id uuid, role text);
CREATE TABLE public.user_empresas (user_id uuid, empresa_id uuid);
CREATE FUNCTION public.is_admin(_u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS
  $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _u AND role = 'admin') $$;
CREATE FUNCTION public.pertence_a_empresa(_e uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS
  $$ SELECT EXISTS (SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = _e) $$;
CREATE FUNCTION public.pode_gerir_rh(_e uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS
  $$ SELECT public.is_admin(auth.uid()) OR (public.pertence_a_empresa(_e)
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'rh')) $$;
CREATE FUNCTION public.audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS
  $$ BEGIN RAISE EXCEPTION 'append-only'; END $$;
ALTER TABLE public.parametros_sistema ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parametros_sistema TO authenticated;
CREATE POLICY tenant ON public.parametros_sistema FOR ALL TO authenticated
  USING (public.pertence_a_empresa(empresa_id)) WITH CHECK (public.pertence_a_empresa(empresa_id));

INSERT INTO public.empresas (id) VALUES ('00000000-0000-4000-8000-0000000000a1'), ('00000000-0000-4000-8000-0000000000b1');
INSERT INTO auth.users VALUES
  ('00000000-0000-4000-8000-000000000001', 'rh-a@teste'),
  ('00000000-0000-4000-8000-000000000002', 'comum-a@teste'),
  ('00000000-0000-4000-8000-000000000003', 'rh-b@teste');
INSERT INTO public.user_empresas VALUES
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000b1');
INSERT INTO public.user_roles VALUES
  ('00000000-0000-4000-8000-000000000001', 'rh'), ('00000000-0000-4000-8000-000000000003', 'rh');
INSERT INTO public.cargos VALUES ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'Vendedor');
-- V1 ligado ao cargo so pelo nome (sem cargo_id), como o cadastro atual.
INSERT INTO public.colaboradores (id, empresa_id, user_id, nome_completo, cargo) VALUES
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000002', 'V1', ' vendedor '),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000a1', NULL, 'V2', 'Outro');
SQL

for f in 20261215140000_comissao_percentual_parametro 20261217180000_comissao_vigente_authz \
         20261225110000_comissao_regras_cargo_pessoa 20261225110000_comissao_regras_cargo_pessoa; do
  run_psql <"$M/$f.sql" >/dev/null   # a ultima roda duas vezes: idempotencia
done
verify="$(run_psql -At <"$M/20261225110000_comissao_regras_cargo_pessoa.verify.sql")"
if printf '%s\n' "$verify" | grep -v -x -e ok -e ''; then echo 'sidecar reprovou' >&2; exit 1; fi
echo 'migration aplicada (2x) e sidecar ok'

run_psql <<'SQL'
SET TIME ZONE 'America/Sao_Paulo';
CREATE FUNCTION public.t_falha(_sql text, _trecho text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE _sql; EXCEPTION WHEN OTHERS THEN
    IF position(_trecho in SQLERRM) = 0 THEN RAISE EXCEPTION 'erro inesperado: %', SQLERRM; END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'deveria falhar: %', _sql;
END $$;
CREATE FUNCTION public.t_taxa(_c text, _d date, _pct numeric, _origem text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.comissao_percentual_efetivo('00000000-0000-4000-8000-0000000000a1',
    ('00000000-0000-4000-8000-0000000000' || _c)::uuid, _d);
  IF r.percentual IS DISTINCT FROM _pct OR r.origem IS DISTINCT FROM _origem THEN
    RAISE EXCEPTION '% em %: obtido % %, esperado % %', _c, _d, r.percentual, r.origem, _pct, _origem;
  END IF;
END $$;

SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';  -- RH da empresa A
SELECT public.t_taxa('d1', current_date, 4, 'padrao_empresa');

SELECT public.salvar_comissao_regra('00000000-0000-4000-8000-0000000000a1', 'cargo',
  '00000000-0000-4000-8000-0000000000c1', 6, current_date - 30);
SELECT public.t_taxa('d1', current_date, 6, 'cargo');
SELECT public.t_taxa('d2', current_date, 4, 'padrao_empresa');
SELECT public.salvar_comissao_regra('00000000-0000-4000-8000-0000000000a1', 'colaborador',
  '00000000-0000-4000-8000-0000000000d1', 8, current_date - 10);
SELECT public.t_taxa('d1', current_date, 8, 'pessoa');
SELECT public.t_taxa('d1', current_date - 20, 6, 'cargo');
SELECT public.t_taxa('d1', current_date - 40, 4, 'padrao_empresa');

-- Nova regra futura encerra a anterior na vespera; cancelar reabre.
SELECT public.salvar_comissao_regra('00000000-0000-4000-8000-0000000000a1', 'colaborador',
  '00000000-0000-4000-8000-0000000000d1', 9, current_date + 5);
SELECT public.t_taxa('d1', current_date + 4, 8, 'pessoa');
SELECT public.t_taxa('d1', current_date + 5, 9, 'pessoa');
SELECT public.arquivar_comissao_regra(id) FROM public.comissao_regras WHERE percentual = 9;
SELECT public.t_taxa('d1', current_date + 5, 8, 'pessoa');

SELECT public.t_falha($q$SELECT public.arquivar_comissao_regra(id) FROM public.comissao_regras WHERE percentual = 8$q$, 'ja valeu');
SELECT public.t_falha($q$SELECT public.salvar_comissao_regra('00000000-0000-4000-8000-0000000000a1', 'colaborador',
  '00000000-0000-4000-8000-0000000000d1', 7, current_date - 10)$q$, 'ja existe regra');
SELECT public.t_falha($q$SELECT public.salvar_comissao_regra('00000000-0000-4000-8000-0000000000a1', 'colaborador',
  '00000000-0000-4000-8000-0000000000d1', 101, current_date + 9)$q$, 'entre 0 e 100');
SELECT public.encerrar_comissao_regra(id, current_date - 1) FROM public.comissao_regras WHERE percentual = 8;
SELECT public.t_taxa('d1', current_date, 6, 'cargo');

-- Escrita direta e apagar: negados.
SELECT public.t_falha($q$DELETE FROM public.comissao_regras$q$, 'permission denied');
SELECT public.t_falha($q$UPDATE public.comissao_regras SET percentual = 50$q$, 'permission denied');
SELECT public.t_falha($q$INSERT INTO public.parametros_sistema (empresa_id, nome, valor)
  VALUES ('00000000-0000-4000-8000-0000000000a1', 'comissao.percentual.x', '50')$q$, 'row-level security');
DO $$ DECLARE n int; BEGIN
  UPDATE public.parametros_sistema SET valor = '50' WHERE nome LIKE 'comissao.%';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'parametro de comissao alterado direto'; END IF;
END $$;
-- O padrao continua mudando pela funcao (RH).
SELECT public.salvar_comissao_percentual('00000000-0000-4000-8000-0000000000a1', 'padrao', 4.5);
SELECT public.t_taxa('d2', current_date, 4.5, 'padrao_empresa');
SELECT public.t_taxa('d2', current_date - 1, 4, 'padrao_empresa');

-- Colaborador comum: ve so a propria taxa e nao grava.
SET request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
SELECT public.t_taxa('d1', current_date, 6, 'cargo');
SELECT public.t_falha($q$SELECT public.t_taxa('d2', current_date, 4.5, 'padrao_empresa')$q$, 'sem permissao');
SELECT public.t_falha($q$SELECT * FROM public.comissao_por_colaborador('00000000-0000-4000-8000-0000000000a1')$q$, 'sem permissao');
SELECT public.t_falha($q$SELECT public.salvar_comissao_regra('00000000-0000-4000-8000-0000000000a1', 'colaborador',
  '00000000-0000-4000-8000-0000000000d1', 50, current_date)$q$, 'sem permissao');
DO $$ BEGIN IF (SELECT count(*) FROM public.comissao_regras) <> 0 THEN RAISE EXCEPTION 'comum le regras'; END IF; END $$;

-- RH de outra empresa nao toca na A.
SET request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
SELECT public.t_falha($q$SELECT * FROM public.comissao_regras_listar('00000000-0000-4000-8000-0000000000a1')$q$, 'sem permissao');
SELECT public.t_falha($q$SELECT public.salvar_comissao_regra('00000000-0000-4000-8000-0000000000a1', 'cargo',
  '00000000-0000-4000-8000-0000000000c1', 50, current_date + 90)$q$, 'sem permissao');

SET ROLE anon;
SELECT public.t_falha($q$SELECT * FROM public.comissao_regras$q$, 'permission denied');

-- Nem o dono do banco apaga.
RESET ROLE;
SELECT public.t_falha($q$DELETE FROM public.comissao_regras$q$, 'nao se apagam');
SELECT public.t_falha($q$TRUNCATE public.comissao_regras$q$, 'nao se apagam');
SELECT public.t_falha($q$UPDATE public.comissao_regras SET percentual = 50$q$, 'imutavel');
SQL
echo 'OK: comissao por cargo e pessoa'
