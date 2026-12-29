#!/usr/bin/env bash
# Roda no psql um lote de SQL, lido da entrada, que é UMA transação (BEGIN ... COMMIT ou ROLLBACK).
# Se o banco responder "deadlock detected" ou estourar o lock_timeout, espera e repete a transação inteira.
# Qualquer outro erro sai na hora, como antes.
#
# Por quê: em 29/12/2026 um lote cruzou com o job "Integridade do banco canônico (live)". Ler pg_policies segura
# dezenas de tabelas até o fim da consulta, em outra ordem, e o banco derruba um dos dois.
#
# Só repete quando nada ficou gravado: SQL com COMMIT próprio no meio, inclusive nos arquivos de \i, roda uma vez só.
# Uso: gera_sql | scripts/db/psql-lote.sh <argumentos do psql>
set -uo pipefail
TENTATIVAS="${LOTE_TENTATIVAS:-5}"
ESPERA="${LOTE_ESPERA:-20}"

dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
sql="$dir/lote.sql"
cat > "$sql"

mapfile -t incluidos < <(sed -nE 's/^\\i (.+)$/\1/p' "$sql")
fim='^[[:space:]]*COMMIT([[:space:]]+(WORK|TRANSACTION))?[[:space:]]*;'
# o lote tem no máximo o próprio COMMIT, na última linha
if sed '$d' "$sql" | grep -qiE "$fim" || { [ "${#incluidos[@]}" -gt 0 ] && grep -qiE "$fim" "${incluidos[@]}"; }; then
  echo '::notice::o lote tem COMMIT próprio: não se repete sozinho em caso de trava'
  TENTATIVAS=1
fi

for ((n = 1; ; n++)); do
  psql "$@" < "$sql" 2> "$dir/erro"
  codigo=$?
  cat "$dir/erro" >&2
  [ "$codigo" -eq 0 ] && exit 0
  if [ "$n" -ge "$TENTATIVAS" ] || ! grep -qE 'ERROR: +(deadlock detected|canceling statement due to lock timeout)' "$dir/erro"; then
    exit "$codigo"
  fi
  echo "::warning::outra leitura segurava as tabelas do lote; nada foi gravado. Repetindo ($((n + 1)) de $TENTATIVAS) em ${ESPERA}s"
  sleep "$ESPERA"
done
