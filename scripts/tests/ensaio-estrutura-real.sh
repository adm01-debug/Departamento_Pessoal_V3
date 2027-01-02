#!/usr/bin/env bash
# Ensaia um lote de migrations sobre a ESTRUTURA real (sem dados) num banco descartavel, com os
# sidecars e as provas por papel, tudo com pessoas ficticias. Nao toca producao.
#
# Uso: ensaio-estrutura-real.sh <estrutura.sql> <migration.sql>...
#   estrutura.sql: pg_dump --schema-only de public (leitura, sessao read-only), mais as policies de
#   storage.objects e as linhas de cron.job. Nao vai para o repositorio.
# ensaio-preparo.sql: papeis, auth, storage e extensoes que o Supabase cria por fora.
# ensaio-semente.sql: empresas, usuarios e colaboradores ficticios.
set -euo pipefail
cd "$(dirname "$0")/../.."
ESTRUTURA="$1"; shift
PREPARO=scripts/tests/ensaio-preparo.sql SEMENTE=scripts/tests/ensaio-semente.sql
NOME="dp-ensaio-$$"
pg-descartavel subir --imagem "${IMAGEM:-supabase/postgres:17.6.1.171}" --nome "$NOME" --horas 1 --tamanho 3g >/dev/null
trap 'pg-descartavel apagar "$NOME" >/dev/null 2>&1 || true' EXIT
q() { docker exec -i "$NOME" psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1 "$@"; }

q -q < "$PREPARO" >/dev/null 2>&1
docker exec -i "$NOME" psql -X -U supabase_admin -d postgres -q < "$ESTRUTURA" >/dev/null 2>&1
echo "tabelas: $(q -Atc "select count(*) from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p')")"
for passada in 1 2; do
  {
    echo 'BEGIN;'
    for m in "$@"; do cat "$m"; echo; done
    for m in "$@"; do cat "${m%.sql}.verify.sql"; echo; done
    echo 'COMMIT;'
  } | q -At 2>&1 | grep -E '^ok$|FALHOU|ERROR' | sort | uniq -c | sed "s/^/passada $passada:/"
done
q -q < "$SEMENTE" >/dev/null
for prova in scripts/tests/asserts-base-carga-unica.sql scripts/tests/asserts-relogio-duas-sedes.sql scripts/tests/asserts-acesso-gestor.sql scripts/tests/asserts-comissao-evento.sql scripts/tests/asserts-comissao-cargo-na-data.sql scripts/tests/asserts-avisos-e-cargos.sql scripts/tests/asserts-regras-por-empresa.sql scripts/tests/asserts-estrutura-por-cargo.sql scripts/tests/asserts-email-corporativo.sql scripts/tests/asserts-calendario-por-unidade.sql scripts/tests/asserts-colaborador-de-teste.sql scripts/tests/asserts-relogio-com-lancamento.sql; do
  echo "== $prova"
  { echo 'BEGIN;'; cat "$prova"; echo 'ROLLBACK;'; } | q -At 2>&1 | grep -E '^ok|^papel|FALHOU|ERROR' || true
done
