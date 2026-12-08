#!/usr/bin/env bash
# RB-005 (DEC-02): prova, em PostgreSQL descartável, as funções de calendário
# da migration 20261207120000 — feriados, dia útil e horas úteis — com os
# feriados reais cadastrados no DP (lidos em 06/12/2026) e as funções
# eh_feriado_fixo_br/eh_dia_util_br copiadas da migration que as criou.
# Sem acesso ao banco canônico nem a dado de projeto.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE_MIGRATION="$REPO_ROOT/supabase/migrations/20261111000000_ferias_art145_antecipacao_oj123.sql"
MIGRATION="$REPO_ROOT/supabase/migrations/20261207120000_calendario_dias_e_horas_uteis.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261207120000_calendario_dias_e_horas_uteis.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-calendario-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
for f in "$BASE_MIGRATION" "$MIGRATION" "$VERIFY"; do
  test -f "$f" || { echo "arquivo não encontrado: $f" >&2; exit 1; }
done

cleanup() {
  [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

run_psql() {
  if [ "$#" -eq 0 ]; then
    docker exec -i "$NAME" psql -X -q -U postgres -v ON_ERROR_STOP=1
  else
    docker exec "$NAME" psql -X -q -U postgres -v ON_ERROR_STOP=1 "$@"
  fi
}

check() {
  local rotulo="$1" sql="$2" esperado="$3" obtido
  obtido="$(run_psql -Atc "$sql")"
  if [ "$obtido" != "$esperado" ]; then
    echo "FALHOU: $rotulo — esperado [$esperado], obtido [$obtido]" >&2
    exit 1
  fi
  echo "ok: $rotulo"
}

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"

# Fixture: papéis do Supabase, a tabela feriados com as colunas vivas e as duas
# funções base extraídas da migration original (fonte real, não cópia à mão).
run_psql <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE TABLE public.feriados (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  data date NOT NULL,
  descricao varchar(100) NOT NULL,
  tipo varchar(20) DEFAULT 'nacional',
  uf varchar(2),
  cidade varchar(100),
  created_at timestamptz NOT NULL DEFAULT now(),
  empresa_id uuid
);
SQL
{
  sed -n '/^CREATE OR REPLACE FUNCTION public.eh_feriado_fixo_br/,/^\$\$;/p' "$BASE_MIGRATION"
  sed -n '/^CREATE OR REPLACE FUNCTION public.eh_dia_util_br/,/^\$\$;/p' "$BASE_MIGRATION"
} | run_psql

run_psql <<'SQL'
-- Empresa A = cadastro real do DP (06/12/2026); empresa B = outra empresa, que
-- não pode ver os feriados da A; uma linha global vale para todas.
INSERT INTO public.feriados (data, descricao, tipo, uf, cidade, empresa_id) VALUES
  ('2026-01-25', 'Aniversário de São Paulo', 'municipal', 'SP', 'São Paulo', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-02-17', 'Carnaval', 'facultativo', NULL, NULL, 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-04-03', 'Sexta-feira Santa', 'nacional', NULL, NULL, 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-06-04', 'Corpus Christi', 'nacional', NULL, NULL, 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-07-09', 'Revolução Constitucionalista', 'estadual', 'SP', NULL, 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-09-07', 'Independência do Brasil', 'nacional', NULL, NULL, 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-20', 'Dia da Consciência Negra', 'facultativo', NULL, NULL, 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-12-24', 'Véspera de Natal (global)', 'facultativo', NULL, NULL, NULL);
SQL

docker cp "$MIGRATION" "$NAME":/tmp/calendario.sql
docker cp "$VERIFY" "$NAME":/tmp/calendario.verify.sql
for pass in 1 2; do
  run_psql -f /tmp/calendario.sql >/dev/null
  echo "ok: migration aplicada (passada $pass, idempotente)"
done
run_psql -f /tmp/calendario.verify.sql >/dev/null
echo "ok: sidecar .verify.sql passou"

A="'aaaaaaaa-0000-0000-0000-000000000001'::uuid"
B="'bbbbbbbb-0000-0000-0000-000000000002'::uuid"

# Critério de pronto do cartão: "8 h úteis a partir de sexta 17h", com feriado
# nacional no meio. Sexta 04/09/2026 17h + 8 h: 1 h na sexta (17–18), segunda
# 07/09 é Independência, sobram 7 h na terça 08/09 (08–15h).
check "8 h úteis de sexta 17h com feriado na segunda" \
  "SELECT to_char(public.calendario_somar_horas_uteis($A, '2026-09-04 17:00-03', 8) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI')" \
  "2026-09-08 15:00"
check "mesmo prazo sem feriado (sexta 11/09 17h → segunda 15h)" \
  "SELECT to_char(public.calendario_somar_horas_uteis($A, '2026-09-11 17:00-03', 8) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI')" \
  "2026-09-14 15:00"
check "horas úteis entre o início e o prazo = 8" \
  "SELECT public.calendario_horas_uteis_entre($A, '2026-09-04 17:00-03', '2026-09-08 15:00-03')" \
  "8.0000"
check "intervalo invertido dá negativo" \
  "SELECT public.calendario_horas_uteis_entre($A, '2026-09-08 15:00-03', '2026-09-04 17:00-03')" \
  "-8.0000"
check "1 h útil pedida às 18h30 de sexta vence às 9h de segunda" \
  "SELECT to_char(public.calendario_somar_horas_uteis($A, '2026-09-11 18:30-03', 1) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI')" \
  "2026-09-14 09:00"
check "2 h úteis pedidas às 6h começam a contar às 8h" \
  "SELECT to_char(public.calendario_somar_horas_uteis($A, '2026-09-14 06:00-03', 2) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI')" \
  "2026-09-14 10:00"
check "prazo que acaba no fim do expediente fica às 18h" \
  "SELECT to_char(public.calendario_somar_horas_uteis($A, '2026-09-14 08:00-03', 10) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI')" \
  "2026-09-14 18:00"
check "0 h devolve o próprio início" \
  "SELECT public.calendario_somar_horas_uteis($A, '2026-09-13 03:00-03', 0) = '2026-09-13 03:00-03'::timestamptz" \
  "t"
check "Carnaval (facultativo cadastrado) não é dia útil para a empresa A" \
  "SELECT public.calendario_eh_dia_util($A, '2026-02-17')" "f"
check "Carnaval da empresa A não vale para a empresa B" \
  "SELECT public.calendario_eh_dia_util($B, '2026-02-17')" "t"
check "feriado global vale para a empresa B" \
  "SELECT public.calendario_eh_dia_util($B, '2026-12-24')" "f"
check "feriado de data fixa vale mesmo sem cadastro (Natal, empresa B)" \
  "SELECT public.calendario_eh_dia_util($B, '2026-12-25')" "f"
check "sábado não é dia útil" \
  "SELECT public.calendario_eh_dia_util($A, '2026-09-12')" "f"
check "Consciência Negra (quinta 19/11 17h + 8 h → segunda 23/11 15h)" \
  "SELECT to_char(public.calendario_somar_horas_uteis($A, '2026-11-19 17:00-03', 8) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI')" \
  "2026-11-23 15:00"
check "lista de 2026 da empresa A: cadastro + datas fixas, sem dia repetido" \
  "SELECT count(*) || '/' || count(DISTINCT data) || '/' || count(*) FILTER (WHERE origem = 'data_fixa') FROM public.calendario_feriados($A, '2026-01-01', '2026-12-31')" \
  "15/15/7"
check "lista da empresa B não traz os feriados da A" \
  "SELECT count(*) FILTER (WHERE origem = 'cadastro') FROM public.calendario_feriados($B, '2026-01-01', '2026-12-31')" \
  "1"
check "lista recusa janela acima de 1100 dias (vazia)" \
  "SELECT count(*) FROM public.calendario_feriados($A, '2026-01-01', '2030-01-01')" "0"
check "dia útil = seg–sex fora da lista (2026 inteiro, empresa A)" \
  "SELECT count(*) FROM generate_series('2026-01-01'::date, '2026-12-31', '1 day') g
     WHERE public.calendario_eh_dia_util($A, g::date)
        <> (extract(isodow FROM g) < 6 AND g::date NOT IN (SELECT data FROM public.calendario_feriados($A, '2026-01-01', '2026-12-31')))" \
  "0"
check "anon não executa" \
  "SELECT has_function_privilege('anon', 'public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text)', 'EXECUTE')" "f"
check "authenticated executa" \
  "SELECT has_function_privilege('authenticated', 'public.calendario_feriados(uuid, date, date)', 'EXECUTE')" "t"

set +e
saida="$(run_psql -Atc "SELECT public.calendario_somar_horas_uteis($A, now(), -1)" 2>&1)"
status=$?
set -e
if [ "$status" -eq 0 ] || [[ "$saida" != *"fora da faixa"* ]]; then
  echo "FALHOU: horas negativas deveriam ser recusadas ($saida)" >&2
  exit 1
fi
echo "ok: horas negativas recusadas"

echo "calendario-horas-uteis: todas as verificações passaram"
