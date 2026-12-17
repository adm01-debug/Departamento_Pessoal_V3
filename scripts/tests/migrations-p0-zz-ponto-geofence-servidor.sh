#!/usr/bin/env bash
# Prova em PostgreSQL descartavel que o geofence da batida e decidido no servidor.
# Antes da migration, p_dentro_raio chegava pronto do navegador e era gravado como veio.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261215180000_ponto_geofence_no_servidor.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-ponto-geofence-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "migration not found: $MIGRATION" >&2; exit 1; }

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
docker cp "$MIGRATION" "$NAME":/tmp/p0.sql

# Fixtures minimas das tabelas que a RPC toca (o schema real vem do lote canonico;
# aqui so o suficiente para exercitar o calculo do geofence).
run_psql >/dev/null <<'SQL'
-- Roles que o Supabase ja cria (a migration concede EXECUTE para elas).
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE ROLE anon NOLOGIN;
CREATE TABLE public.colaboradores (
  id uuid PRIMARY KEY, empresa_id uuid, local_trabalho_id uuid);
CREATE TABLE public.configuracoes_ponto (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id uuid,
  exige_geolocalizacao boolean DEFAULT false, raio_maximo_metros integer DEFAULT 200);
CREATE TABLE public.locais_trabalho (
  id uuid PRIMARY KEY, empresa_id uuid, nome text NOT NULL,
  latitude numeric, longitude numeric);
CREATE TABLE public.batidas_ponto (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), colaborador_id uuid, empresa_id uuid,
  data date, hora time, ordem integer, tipo text, origem text,
  latitude numeric, longitude numeric, precisao_metros integer, dispositivo_id text,
  dentro_raio boolean, timezone text, hash_integridade text, audit_sha256 text,
  audit_conformidade boolean, foto_biometria_url text, metadata jsonb);
CREATE TABLE public.conformidade_ponto_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id uuid, batida_id uuid,
  tipo_alerta text, descricao text, severidade text);
CREATE FUNCTION public.sou_o_colaborador(p_colaborador_id uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE FUNCTION public.pode_gerir_rh(p uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION public.pode_gerir_pessoas(p uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;

INSERT INTO public.colaboradores VALUES
  ('00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000aa',
   '00000000-0000-0000-0000-0000000000bb');
INSERT INTO public.locais_trabalho VALUES
  ('00000000-0000-0000-0000-0000000000bb',
   '00000000-0000-0000-0000-0000000000aa', 'Matriz', -23.5505, -46.6333);
SQL

# ANTES (contraste): a RPC do lote canonico grava o booleano que chegou do cliente.
run_psql >/dev/null <<'SQL'
CREATE FUNCTION public.registrar_batida_ponto_legado(
  p_colaborador_id uuid, p_empresa_id uuid, p_data date, p_hora time, p_tipo text,
  p_origem text DEFAULT 'web', p_latitude numeric DEFAULT NULL, p_longitude numeric DEFAULT NULL,
  p_precisao_metros integer DEFAULT NULL, p_dispositivo_id text DEFAULT 'web-browser',
  p_dentro_raio boolean DEFAULT true, p_timezone text DEFAULT 'America/Sao_Paulo',
  p_hash_integridade text DEFAULT NULL, p_foto_biometria_url text DEFAULT NULL,
  p_metadata jsonb DEFAULT NULL) RETURNS public.batidas_ponto
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_batida public.batidas_ponto;
BEGIN
  INSERT INTO public.batidas_ponto (colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
    latitude, longitude, precisao_metros, dispositivo_id, dentro_raio, timezone, hash_integridade)
  VALUES (p_colaborador_id, p_empresa_id, p_data, p_hora, 1, p_tipo, p_origem,
    p_latitude, p_longitude, p_precisao_metros, p_dispositivo_id, p_dentro_raio, p_timezone, p_hash_integridade)
  RETURNING * INTO v_batida;
  RETURN v_batida;
END; $f$;
INSERT INTO public.configuracoes_ponto (empresa_id, exige_geolocalizacao, raio_maximo_metros)
VALUES ('00000000-0000-0000-0000-0000000000aa', true, 200);
SQL

legacy="$(run_psql -c "SELECT (public.registrar_batida_ponto_legado(
  '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000aa',
  '2026-12-15','08:00','entrada','web', -3.7319, -38.5267, 10, 'web', true)).dentro_raio")"
[ "$legacy" = "t" ] || { echo "fixture legado nao reproduziu a fraude (esperado t, veio $legacy)" >&2; exit 1; }
echo "reproduced: cliente mandou true de Fortaleza e a gravacao antiga aceitou"

# Migration (2 passes: tem que ser idempotente).
for pass in 1 2; do
  docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 -f /tmp/p0.sql >/dev/null
  echo "migration pass $pass succeeded"
done

# 1. Cliente mente (p_dentro_raio = true) e manda coordenada longe -> servidor grava false.
far="$(run_psql -c "SELECT (public.registrar_batida_ponto(
  '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000aa',
  '2026-12-16','08:00','entrada','web', -3.7319, -38.5267, 10, 'web', true)).dentro_raio")"
[ "$far" = "f" ] || { echo "FALHOU: batida de Fortaleza com p_dentro_raio=true foi aceita ($far)" >&2; exit 1; }

# 2. Coordenada dentro do raio (~50 m da matriz) -> true, mesmo se o cliente mandar false.
near="$(run_psql -c "SELECT (public.registrar_batida_ponto(
  '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000aa',
  '2026-12-17','08:00','entrada','web', -23.5509, -46.6333, 10, 'web', false)).dentro_raio")"
[ "$near" = "t" ] || { echo "FALHOU: batida dentro do raio recusada ($near)" >&2; exit 1; }

# 3. Empresa exige geolocalizacao e a batida vem sem coordenada -> false.
missing="$(run_psql -c "SELECT (public.registrar_batida_ponto(
  '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000aa',
  '2026-12-18','08:00','entrada','web', NULL, NULL, NULL, 'web', true)).dentro_raio")"
[ "$missing" = "f" ] || { echo "FALHOU: batida sem coordenada passou como dentro do raio ($missing)" >&2; exit 1; }

# 4. Empresa sem exigencia -> true mesmo longe (nao se pune o que nao e exigido).
run_psql -c "UPDATE public.configuracoes_ponto SET exige_geolocalizacao = false" >/dev/null
free="$(run_psql -c "SELECT (public.registrar_batida_ponto(
  '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000aa',
  '2026-12-19','08:00','entrada','web', -3.7319, -38.5267, 10, 'web', false)).dentro_raio")"
[ "$free" = "t" ] || { echo "FALHOU: empresa sem exigencia recusou a batida ($free)" >&2; exit 1; }

# 5. Local de trabalho sem coordenada -> true e alerta registrado.
run_psql -c "UPDATE public.configuracoes_ponto SET exige_geolocalizacao = true;
              UPDATE public.locais_trabalho SET latitude = NULL, longitude = NULL" >/dev/null
no_local="$(run_psql -c "SELECT (public.registrar_batida_ponto(
  '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000aa',
  '2026-12-20','08:00','entrada','web', -23.5505, -46.6333, 10, 'web', true)).dentro_raio")"
[ "$no_local" = "t" ] || { echo "FALHOU: local sem coordenada recusou a batida ($no_local)" >&2; exit 1; }
alertas="$(run_psql -c "SELECT count(*) FROM public.conformidade_ponto_logs WHERE tipo_alerta = 'geofencing'")"
[ "$alertas" -ge 1 ] || { echo "FALHOU: local sem coordenada nao gerou alerta de conformidade" >&2; exit 1; }

# 6. Haversine: 1 grau de latitude ~ 111,19 km.
dist="$(run_psql -c "SELECT round(public.ponto_distancia_metros(0,0,1,0))")"
[ "$dist" -ge 111000 ] && [ "$dist" -le 111400 ] || { echo "FALHOU: ponto_distancia_metros(0,0,1,0) = $dist" >&2; exit 1; }

echo 'P0_PONTO_GEOFENCE_SERVIDOR_OK: cliente mentindo recusado; raio respeitado; sem coordenada recusada; sem exigencia liberada; alerta emitido.'
