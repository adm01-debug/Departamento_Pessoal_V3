#!/usr/bin/env bash
# Postgres descartavel: acesso a folha/ponto e carga de colaboradores (dados ficticios).
set -euo pipefail
cd "$(dirname "$0")/../.."
C="dp-bitrix-$$"
docker run -d --rm --name "$C" -e POSTGRES_PASSWORD=x postgres:17-alpine >/dev/null
trap 'docker stop "$C" >/dev/null' EXIT
bash scripts/tests/wait-for-postgres-container.sh "$C"
run() { docker exec -i "$C" psql -X -q -v ON_ERROR_STOP=1 -U postgres; }
M=supabase/migrations
{
  cat scripts/tests/fixtures-cadastro-bitrix.sql
  cat $M/20261225120000_folha_ponto_restritos_rh.sql $M/20261225120000_folha_ponto_restritos_rh.verify.sql
  cat $M/20261225130000_carga_colaboradores_bitrix.sql $M/20261225130000_carga_colaboradores_bitrix.verify.sql
  cat scripts/tests/asserts-cadastro-bitrix.sql
} | run
echo "OK: cadastro-bitrix"
