#!/usr/bin/env bash
# Deploy de todas as Edge Functions no projeto Supabase canônico.
#
# Uso:
#   1. Instale o CLI: https://supabase.com/docs/guides/cli
#   2. Rode:          bash scripts/deploy-functions-novo-projeto.sh
#
# Token: o CLI usa por padrão o login global (`supabase login`). Se essa sessão
# não existir, todo deploy morre com 403 de privilégio no meio do lote. Este
# script padroniza o PAT do projeto: usa `SUPABASE_ACCESS_TOKEN` quando
# definido e, se não estiver, lê o token `sbp_…` do arquivo de credenciais do
# projeto (`SUPABASE_CREDENTIALS_FILE`, default abaixo). O token nunca é
# impresso.
#
# Idempotente. Erros em uma função não interrompem as demais (continua e reporta no fim).
# O CLI lê os overrides de `verify_jwt` de supabase/config.toml. Nunca
# desabilite essa verificação globalmente: isso publicaria todas as Functions.

set -u
CANONICAL_PROJECT_REF="frjbfeamybqsejlvmqbl"
PROJECT_REF="${SUPABASE_PROJECT_REF:-$CANONICAL_PROJECT_REF}"
ALLOW_NON_CANONICAL_PROJECT="${ALLOW_NON_CANONICAL_PROJECT:-0}"
DRY_RUN="${DRY_RUN:-0}"
FUNCTIONS_DIR="supabase/functions"

if [ "$PROJECT_REF" != "$CANONICAL_PROJECT_REF" ] && [ "$ALLOW_NON_CANONICAL_PROJECT" != "1" ]; then
  echo "❌ Projeto '$PROJECT_REF' não é o canônico. Para um staging deliberado, defina ALLOW_NON_CANONICAL_PROJECT=1." >&2
  exit 64
fi

if [ "$DRY_RUN" != "1" ] && ! command -v supabase >/dev/null 2>&1; then
  echo "❌ supabase CLI não encontrado. Instale: https://supabase.com/docs/guides/cli" >&2
  exit 1
fi

# PAT do projeto no lugar do token global do CLI (W98).
SUPABASE_CREDENTIALS_FILE="${SUPABASE_CREDENTIALS_FILE:-$HOME/projetos/00 - Supabase - Credenciais/Departamento_Pessoal_V3.txt}"
if [ -z "${SUPABASE_ACCESS_TOKEN:-}" ] && [ -f "$SUPABASE_CREDENTIALS_FILE" ]; then
  SUPABASE_ACCESS_TOKEN="$(grep -oE 'sbp_[A-Za-z0-9_]+' "$SUPABASE_CREDENTIALS_FILE" | head -1 || true)"
  export SUPABASE_ACCESS_TOKEN
fi
if [ "$DRY_RUN" = "1" ]; then
  :
elif [ -n "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  echo "🔑 Token: PAT do projeto (SUPABASE_ACCESS_TOKEN)"
else
  echo "⚠️  Token: nenhum PAT encontrado — o CLI vai usar a sessão global (pode falhar com 403)."
  echo "   Defina SUPABASE_ACCESS_TOKEN ou SUPABASE_CREDENTIALS_FILE=$SUPABASE_CREDENTIALS_FILE"
fi

if [ ! -d "$FUNCTIONS_DIR" ]; then
  echo "❌ Diretório $FUNCTIONS_DIR não encontrado. Rode da raiz do projeto." >&2
  exit 1
fi

# Valida o token ANTES de publicar qualquer coisa: um 403 no meio do lote
# deixava metade das funções atualizadas (foi o que travou o deploy manual).
if [ "$DRY_RUN" != "1" ] && [ -n "${SUPABASE_ACCESS_TOKEN:-}" ] && command -v curl >/dev/null 2>&1; then
  token_http="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 \
    -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
    "https://api.supabase.com/v1/projects/$PROJECT_REF" 2>/dev/null || true)"
  case "$token_http" in
    200) echo "✅ Token validado na Management API para $PROJECT_REF" ;;
    *)
      echo "❌ PAT sem privilégio no projeto $PROJECT_REF (Management API HTTP ${token_http:-000}) — nada foi publicado." >&2
      echo "   Confira o token em $SUPABASE_CREDENTIALS_FILE ou defina SUPABASE_ACCESS_TOKEN." >&2
      exit 77
      ;;
  esac
fi

echo "🚀 Deploy de Edge Functions para projeto: $PROJECT_REF"
echo "----------------------------------------------------------"

declare -a OK=()
declare -a FAIL=()

for dir in "$FUNCTIONS_DIR"/*/; do
  name="$(basename "$dir")"
  # Ignora diretórios auxiliares (não são functions)
  case "$name" in
    _shared|_tests|_utils) continue ;;
  esac
  if [ ! -f "${dir}index.ts" ]; then
    continue
  fi

  echo ""
  echo "▶️  Deploy: $name"
  if [ "$DRY_RUN" = "1" ]; then
    echo "🧪 Dry-run: supabase functions deploy $name --project-ref $PROJECT_REF"
    OK+=("$name")
  elif supabase functions deploy "$name" --project-ref "$PROJECT_REF" 2>&1; then
    OK+=("$name")
  else
    FAIL+=("$name")
  fi
done

echo ""
echo "=========================================================="
echo "✅ Sucesso (${#OK[@]}): ${OK[*]:-nenhum}"
echo "❌ Falha  (${#FAIL[@]}): ${FAIL[*]:-nenhum}"
echo "=========================================================="

if [ "${#FAIL[@]}" -gt 0 ]; then
  exit 2
fi
# Nenhuma function encontrada não é um deploy bem-sucedido.
if [ "${#OK[@]}" -eq 0 ]; then
  echo "❌ Nenhuma Edge Function com index.ts em $FUNCTIONS_DIR — nada foi publicado." >&2
  exit 1
fi
