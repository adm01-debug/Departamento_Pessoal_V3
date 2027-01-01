#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que excluir credencial nao guarda o segredo na
# trilha, que gatilho ja existente com a marca errada e recriado, e que tabela nova
# com coluna de segredo entra protegida. Migration 20260101031000.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="$REPO_ROOT/supabase/migrations/20261226230000_exclusao_logica_com_trilha"
NOVA="$REPO_ROOT/supabase/migrations/20260101031000_trilha_sem_segredo_e_tabela_nova"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-trilha-sem-segredo-$$"
command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
trap 'docker rm -f -v "$NAME" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$BASE.sql" "$NAME":/tmp/m.sql
docker cp "$NOVA.sql" "$NAME":/tmp/n.sql

SAIDA="$(docker exec -i "$NAME" psql -X -q -t -A -U postgres -v ON_ERROR_STOP=1 2>/dev/null <<'SQL'
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth,public TO anon,authenticated,service_role;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('t.uid',true),'')::uuid$$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('t.role',true),'')$$;
CREATE TABLE webhooks(id uuid primary key default gen_random_uuid(), empresa_id uuid, nome text, url text, secret text);
CREATE TABLE sst_regimento_papel(id uuid primary key default gen_random_uuid(), empresa_id uuid, texto text);
CREATE TABLE rate_limits(id int);
\i /tmp/m.sql
\i /tmp/n.sql
SELECT CASE WHEN bool_and(tgargs = '\x73656d5f636f6e746575646f') THEN 'ok marca corrigida' ELSE 'FALHOU gatilho '||string_agg(tgargs::text,',') END
  FROM pg_trigger WHERE tgrelid='public.webhooks'::regclass AND tgname='zz_exclusao_logica';
SELECT CASE WHEN count(*)=1 THEN 'ok tabela nova com trilha' ELSE 'FALHOU sst sem trilha' END
  FROM pg_trigger WHERE tgrelid='public.sst_regimento_papel'::regclass AND tgname='zz_exclusao_logica';
SET t.role='authenticated'; SET ROLE authenticated;
INSERT INTO webhooks(empresa_id,nome,url,secret) VALUES('00000000-0000-0000-0000-0000000000e1','Cobranca','https://exemplo.invalid/h','NAO-DEVE-APARECER-123');
RESET ROLE;
DELETE FROM webhooks WHERE secret='NAO-DEVE-APARECER-123';
SELECT CASE WHEN count(*)=1 AND NOT bool_or(dados::text LIKE '%NAO-DEVE%') THEN 'ok segredo fora da trilha' ELSE 'FALHOU segredo na trilha' END
  FROM registros_excluidos WHERE tabela='webhooks';
SELECT CASE WHEN count(*)=1 AND bool_or(dados->>'nome'='Cobranca') THEN 'ok resto guardado' ELSE 'FALHOU sem registro' END
  FROM registros_excluidos WHERE tabela='webhooks';
-- Tabela criada depois, coluna com nome de credencial, mesmo sem citar a tabela nao lista.
CREATE TABLE zz_nova(id uuid primary key default gen_random_uuid(), nome text, api_key text);
SELECT aplicar_trilha_exclusao();
INSERT INTO zz_nova(nome,api_key) VALUES('ZZ','SEGREDO-NOVO-456');
DELETE FROM zz_nova;
SELECT CASE WHEN count(*)=1 AND NOT bool_or(dados::text LIKE '%SEGREDO-NOVO%') THEN 'ok coluna de segredo protegida' ELSE 'FALHOU coluna nova vazou' END
  FROM registros_excluidos WHERE tabela='zz_nova';
-- Reaplicar nao duplica gatilho nem atalha o contador de linhas.
SELECT CASE WHEN aplicar_trilha_exclusao()=0 THEN 'ok idempotente' ELSE 'FALHOU reaplicou' END;
SELECT CASE WHEN count(*)=1 THEN 'ok um so gatilho' ELSE 'FALHOU duplicou' END
  FROM pg_trigger WHERE tgrelid='public.zz_nova'::regclass AND tgname='zz_exclusao_logica';
SELECT CASE WHEN NOT has_function_privilege('authenticated','public.aplicar_trilha_exclusao()','EXECUTE') THEN 'ok negado a authenticated' ELSE 'FALHOU exposta' END;
SQL
)"
printf '%s\n' "$SAIDA"
if printf '%s\n' "$SAIDA" | grep -q 'FALHOU'; then exit 1; fi
[ "$(printf '%s\n' "$SAIDA" | grep -c '^ok')" -eq 6 ] || { echo "asserções faltando" >&2; exit 1; }
echo "OK: trilha sem segredo"
