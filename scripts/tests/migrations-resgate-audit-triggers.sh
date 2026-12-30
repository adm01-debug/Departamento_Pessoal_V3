#!/usr/bin/env bash
# Prova em PostgreSQL descartavel que 20261222153000_rls_audit_delete_triggers_tenants.sql
# cria os 15 gatilhos de resgate, e que o .verify.sql falha quando algum esta faltando.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261222153000_rls_audit_delete_triggers_tenants.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261222153000_rls_audit_delete_triggers_tenants.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-resgate-audit-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }
test -f "$VERIFY" || { echo "verify not found: $VERIFY" >&2; exit 1; }

cleanup() {
  [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

run_psql() {
  if [ "$#" -eq 0 ]; then
    docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 -At
  else
    docker exec "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 -At "$@"
  fi
}

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"

# Fixtures: so as tabelas e as funcoes de gatilho que a migration referencia.
run_psql >/dev/null <<'SQL'
CREATE TABLE public.audit_log (id bigserial PRIMARY KEY, tabela text, registro_id text);
CREATE OR REPLACE FUNCTION public.audit_delete_operation() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
BEGIN
  INSERT INTO public.audit_log (tabela, registro_id) VALUES (TG_TABLE_NAME, OLD.id::text);
  RETURN OLD;
END $$;
CREATE OR REPLACE FUNCTION public.prevent_empty_empresa_id() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.empresa_id IS NOT NULL AND NEW.empresa_id::text = '' THEN
    RAISE EXCEPTION 'empresa_id cannot be an empty string';
  END IF;
  RETURN NEW;
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['asos','beneficios','contas_bancarias','dependentes','despesas',
    'documentos','ferias','folhas_pagamento','historico_rescisoes','admissoes',
    'batidas_ponto','colaboradores','registros_ponto'] LOOP
    IF t = 'colaboradores' THEN
      -- empresa_id como text: e a unica forma de um '' chegar ao gatilho num teste.
      EXECUTE format('CREATE TABLE public.%I (id uuid PRIMARY KEY, empresa_id text)', t);
    ELSE
      EXECUTE format('CREATE TABLE public.%I (id uuid PRIMARY KEY, empresa_id uuid)', t);
    END IF;
  END LOOP;
END $$;
SQL

docker cp "$MIGRATION" "$NAME":/tmp/mig.sql
docker cp "$VERIFY" "$NAME":/tmp/verify.sql

# 1) verify falha ANTES da migration (prova que ele detecta a ausencia).
if run_psql -f /tmp/verify.sql >/tmp/verify-antes.log 2>&1; then
  echo "FALHOU: verify passou antes da migration" >&2
  cat /tmp/verify-antes.log >&2
  exit 1
fi
grep -q "gatilhos de resgate ausentes" /tmp/verify-antes.log || {
  echo "FALHOU: mensagem do verify inesperada" >&2; cat /tmp/verify-antes.log >&2; exit 1; }
echo "ok: verify recusa o estado sem os gatilhos"

# 2) migration aplica sem erro.
run_psql -f /tmp/mig.sql >/dev/null
echo "ok: migration aplicada"

# 3) e e idempotente.
run_psql -f /tmp/mig.sql >/dev/null
echo "ok: migration idempotente"

# 4) verify passa.
run_psql -f /tmp/verify.sql >/dev/null
echo "ok: verify aprova os 15 gatilhos"

# 5) comportamento real: DELETE gera trilha e empresa_id vazio e recusado.
run_psql >/dev/null <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;
INSERT INTO public.ferias (id, empresa_id) VALUES ('11111111-1111-1111-1111-111111111111', gen_random_uuid());
DELETE FROM public.ferias WHERE id = '11111111-1111-1111-1111-111111111111';
SQL
trilha="$(run_psql -c "SELECT count(*) FROM public.audit_log WHERE tabela='ferias'")"
[ "$trilha" = "1" ] || { echo "FALHOU: DELETE em ferias sem trilha (count=$trilha)" >&2; exit 1; }
echo "ok: DELETE em ferias registrado no audit_log"

if run_psql -c "INSERT INTO public.colaboradores (id, empresa_id) VALUES (gen_random_uuid(), NULL)" >/dev/null 2>&1; then
  echo "ok: empresa_id nulo permitido"
else
  echo "FALHOU: empresa_id nulo recusado" >&2; exit 1
fi

if run_psql -c "INSERT INTO public.colaboradores (id, empresa_id) VALUES (gen_random_uuid(), '')" >/tmp/empty.log 2>&1; then
  echo "FALHOU: empresa_id vazio foi aceito" >&2; exit 1
fi
grep -q "empresa_id cannot be an empty string" /tmp/empty.log || {
  echo "FALHOU: recusa por motivo inesperado" >&2; cat /tmp/empty.log >&2; exit 1; }
echo "ok: empresa_id vazio recusado por trg_prevent_empty_empresa_colaboradores"

echo "TODAS AS ASSERCOES OK"
