#!/usr/bin/env bash
# Regressão dos gates dinâmicos do banco:
# - sem alvo configurado, a execução local pode ser informativa;
# - com alvo configurado mas inacessível, nunca pode sair verde;
# - com `--require-db` e sem alvo, nunca pode sair verde (etapa 296): é a flag
#   que os passos do job `db-integrity-live` usam, para que "não olhei o banco"
#   não seja confundido com "olhei e está tudo certo".
#
# O CI instala postgresql-client antes de chamar este script. A porta 1 do
# loopback é deliberadamente impossível para esta prova e não toca em banco
# algum.
set -euo pipefail

scripts=(
  scripts/audit-db-search-path.mjs
  scripts/smoke-hash-triggers.mjs
  scripts/audit-rls-pii.mjs
  scripts/audit-rls-least-privilege.mjs
  scripts/audit-rls-tenant-open.mjs
  scripts/audit-secdef-authz.mjs
  scripts/audit-embed-hints.mjs
)

# Auditores que aceitam `--require-db`. `smoke-hash-triggers.mjs` fica de fora:
# ele não é um auditor e não tem o caminho "sem alvo".
com_flag=(
  scripts/audit-db-search-path.mjs
  scripts/audit-rls-pii.mjs
  scripts/audit-rls-least-privilege.mjs
  scripts/audit-rls-tenant-open.mjs
  scripts/audit-secdef-authz.mjs
  scripts/audit-embed-hints.mjs
)

for script in "${scripts[@]}"; do
  if ! env -u PGHOST -u DATABASE_URL -u SUPABASE_DB_URL node "$script" >/dev/null 2>&1; then
    echo "❌ $script deveria apenas informar ausência de alvo fora do CI" >&2
    exit 1
  fi

  # PGHOST/SUPABASE_DB_URL herdados do ambiente venceriam a URL inalcançável.
  if env -u PGHOST -u SUPABASE_DB_URL DATABASE_URL='postgresql://127.0.0.1:1/postgres?connect_timeout=1' \
    node "$script" >/dev/null 2>&1; then
    echo "❌ $script aprovou um alvo de auditoria inalcançável" >&2
    exit 1
  fi
done

for script in "${com_flag[@]}"; do
  if env -u PGHOST -u DATABASE_URL -u SUPABASE_DB_URL node "$script" --require-db >/dev/null 2>&1; then
    echo "❌ $script aprovou --require-db sem alvo configurado" >&2
    exit 1
  fi
done

echo "✅ Contrato fail-closed aprovado para ${#scripts[@]} auditores de banco (${#com_flag[@]} com --require-db)."