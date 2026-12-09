#!/usr/bin/env bash
# shellcheck disable=SC2034 # saidas/rc sao lidos dentro do eval de check()
# W98: o deploy de Edge Functions precisa usar o PAT do projeto no lugar do
# token global do CLI (`supabase login`). Sem isso, uma sessão sem login morre
# em 403 de privilégio no meio do lote e deixa metade das funções publicadas.
# Este teste trava o contrato de resolução sem nunca expor o segredo.
set -uo pipefail

SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/scripts/deploy-functions-novo-projeto.sh"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

fail=0
check() { # check <nome> <condicao>
  if eval "$2"; then echo "✅ $1"; else echo "❌ $1"; fail=$((fail+1)); fi
}

TOKEN_TESTE="sbp_$(printf 'x%.0s' $(seq 1 40))"
printf 'SUPABASE_URL=https://exemplo.supabase.co\nSUPABASE_ACCESS_TOKEN=%s\n' "$TOKEN_TESTE" > "$TMP/cred.txt"

# 1. Dry-run com credencial: publica nada, resolve o PAT e não vaza o segredo.
OUT="$(cd "$(dirname "$SCRIPT")/.." && pwd)"; OUT="$(DRY_RUN=1 SUPABASE_CREDENTIALS_FILE="$TMP/cred.txt" bash "$SCRIPT" 2>&1)"; RC=$?
check "dry-run com credencial sai 0" '[ "$RC" = "0" ]'
check "dry-run nao imprime o token" '! printf "%s" "$OUT" | grep -q "$TOKEN_TESTE"'
check "dry-run anuncia as funcoes" 'printf "%s" "$OUT" | grep -q "Dry-run: supabase functions deploy"'

# 2. Sem token e sem arquivo: dry-run segue (CI não tem credencial) e avisa.
OUT2="$(DRY_RUN=1 SUPABASE_CREDENTIALS_FILE="$TMP/inexistente.txt" bash "$SCRIPT" 2>&1)"; RC2=$?
check "dry-run sem token sai 0" '[ "$RC2" = "0" ]'

# 3. A resolução do PAT a partir do arquivo está no script (não hardcoded).
SRC="$(cat "$SCRIPT")"
check "script le o PAT do arquivo de credenciais" 'printf "%s" "$SRC" | grep -q "grep -oE .sbp_\[A-Za-z0-9_\]"'
check "script valida o token antes de publicar" 'printf "%s" "$SRC" | grep -q "api.supabase.com/v1/projects"'

# 4. Projeto não-canônico continua barrado (guard herdado).
RC3=0; DRY_RUN=1 SUPABASE_PROJECT_REF=outroprojeto bash "$SCRIPT" >/dev/null 2>&1 || RC3=$?
check "projeto nao-canonico e recusado" '[ "$RC3" = "64" ]'

if [ "$fail" -gt 0 ]; then
  echo "❌ $fail verificacao(oes) falharam"
  exit 1
fi
echo "✅ Contrato do PAT de deploy aprovado"