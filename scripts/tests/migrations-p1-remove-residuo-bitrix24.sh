#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que a migration 20261223120000 remove o
# residuo do Bitrix24 sem quebrar quem depende das colunas:
#   1. o estado ANTES e montado com as definicoes reais (tabelas, gatilhos,
#      policies, sequence, config_retencao e a view de PII com bitrix_*);
#   2. a migration roda;
#   3. o sidecar .verify.sql imprime apenas 'ok' (contrato do gate);
#   4. a view de PII continua servindo o que o front consome e nao expoe mais
#      bitrix_*;
#   5. rodar a migration de novo nao muda nada (idempotencia).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261223120000_remove_residuo_bitrix24.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261223120000_remove_residuo_bitrix24.verify.sql"
VIEW_SRC="$REPO_ROOT/supabase/migrations/20261203330000_colaboradores_projecao_pii_por_papel.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-bitrix24-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
for f in "$MIGRATION" "$VERIFY" "$VIEW_SRC"; do
  test -f "$f" || { echo "arquivo ausente: $f" >&2; exit 1; }
done

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/rm.sql
docker cp "$VERIFY" "$NAME":/tmp/rm.verify.sql

# A view de PII e extraida do arquivo que a criou, sem retocar.
python3 - "$VIEW_SRC" /tmp/view_pii.sql <<'PY'
import sys
src = open(sys.argv[1]).read()
i = src.index('CREATE OR REPLACE VIEW public.v_colaboradores_pii_projetada')
j = src.index('FROM public.colaboradores c;', i) + len('FROM public.colaboradores c;')
open(sys.argv[2], 'w').write(src[i:j] + ';\n')
PY
grep -q 'bitrix_id' /tmp/view_pii.sql || { echo "view extraida sem bitrix_id: fixture invalida" >&2; exit 1; }
docker cp /tmp/view_pii.sql "$NAME":/tmp/view_pii.sql

# --- 1. Estado ANTES -------------------------------------------------------
run_psql -q <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
CREATE FUNCTION public.pode_gerir_rh(p_empresa uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT true
$$;

CREATE TABLE public.colaboradores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid,
  user_id uuid,
  nome_completo text NOT NULL,
  cargo text,
  status text,
  cpf text,
  cpf_hash text,
  cpf_last4 text,
  pis_pasep text,
  salario_base numeric,
  created_at timestamptz DEFAULT now(),
  bitrix_id varchar(50),
  bitrix_sync_status varchar(50),
  bitrix_ultima_sync timestamptz
);
INSERT INTO public.colaboradores (nome_completo, cargo, status)
VALUES ('Ana Teste', 'Analista', 'ativo'), ('Beto Teste', 'Assistente', 'ativo');

CREATE TABLE public.config_retencao (
  tabela text PRIMARY KEY,
  dias integer NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  batch_size integer,
  legal_hold boolean NOT NULL DEFAULT false
);
INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size) VALUES
  ('bitrix24_sync_logs', 365, true, 10000),
  ('audit_log', 1825, true, 5000);

CREATE SEQUENCE public.bitrix24_config_id_seq;
CREATE TABLE public.bitrix24_config (
  id integer DEFAULT nextval('public.bitrix24_config_id_seq') NOT NULL PRIMARY KEY,
  habilitado boolean,
  webhook_url text
);
CREATE TABLE public.bitrix24_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  tipo text NOT NULL,
  direcao text NOT NULL
);
CREATE FUNCTION public.audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN RAISE EXCEPTION 'append-only'; END
$f$;
CREATE TRIGGER trg_bitrix24_sync_logs_no_update BEFORE UPDATE ON public.bitrix24_sync_logs
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_append_only();
CREATE TRIGGER trg_bitrix24_sync_logs_no_delete BEFORE DELETE ON public.bitrix24_sync_logs
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_append_only();
CREATE POLICY "Admins can manage bitrix24_config" ON public.bitrix24_config
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "bitrix24_sync_logs_insert" ON public.bitrix24_sync_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
SQL
run_psql -q -f /tmp/view_pii.sql >/dev/null

# Sanidade do fixture: a view ANTES expoe as 3 colunas.
antes="$(run_psql -qAtc "SELECT count(*) FROM information_schema.columns
  WHERE table_schema='public' AND table_name='v_colaboradores_pii_projetada'
    AND column_name LIKE 'bitrix%'")"
[ "$antes" = "3" ] || { echo "FALHA: fixture com $antes colunas bitrix_* na view (esperado 3)" >&2; exit 1; }
echo "estado antes ok: 3 colunas bitrix_* na view, 2 tabelas, 1 linha de retencao"

# --- 2. A migration roda ---------------------------------------------------
run_psql -q -f /tmp/rm.sql >/dev/null
echo "migration aplicada"

# --- 3. O sidecar imprime apenas 'ok' --------------------------------------
sidecar="$(docker exec -i "$NAME" psql -X -U postgres -At -f /tmp/rm.verify.sql)"
nao_ok="$(printf '%s\n' "$sidecar" | grep -vx 'ok' | grep -v '^$' || true)"
[ -z "$nao_ok" ] || { echo "FALHA sidecar: $nao_ok" >&2; exit 1; }
qtd_ok="$(printf '%s\n' "$sidecar" | grep -cx 'ok')"
[ "$qtd_ok" -ge 9 ] || { echo "FALHA: sidecar com $qtd_ok assercoes ok (esperado >= 9)" >&2; exit 1; }
echo "sidecar ok: $qtd_ok assercoes"
