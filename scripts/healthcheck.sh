#!/usr/bin/env bash
# ============================================================================
# E-095 · Healthcheck de ambiente — Departamento Pessoal
# Verifica: app web, build-sha do deploy, edge `healthcheck`, auth (settings
# + login E2E opcional), bridge (method-gate + CORS do Origin real) e endpoint
# de métricas.
# Uso:  APP_URL=... SUPABASE_URL=... ./scripts/healthcheck.sh
# APP_URL é opcional até a hospedagem canônica ser definida; REQUIRE_APP=1 a torna obrigatória.
# W91: REQUIRE_LOGIN=1 torna falha de login E2E não-admin fatal (default: só avisa).
# W91: REQUIRE_BUILD_SHA=1 torna um build-sha divergente fatal (ausência da meta
#      tag NUNCA é fatal — ver nota no check_build_sha).
# REQUIRE_METRICS=1 torna HTTP != 200 em /functions/v1/metrics fatal (default:
#      só avisa — ver nota no checkpoint "bridge metrics" abaixo, Codex review PR #242).
# W97: REQUIRE_BRIDGE_CORS=0 desliga o preflight com o Origin do app (default 1:
#      o apagão de CORS não pode mais passar como ambiente saudável).
# SITE_PAUSADO=sim: o site foi pausado de propósito. Só a pausa da Vercel é aceita (503 com
#      x-vercel-error: DEPLOYMENT_PAUSED); qualquer outra resposta do site e todos os
#      checks de banco, login e funções continuam valendo. Sem a variável, pausa é falha.
# Exit: 0 = tudo saudável · 1 = pelo menos uma falha
# ============================================================================
set -uo pipefail

APP_URL="${APP_URL:-}"
SUPABASE_URL="${SUPABASE_URL:-${VITE_SUPABASE_URL:-}}"
# Barra final viraria `//functions/v1/...` em todos os checks de backend (APP_URL já é normalizada abaixo).
SUPABASE_URL="${SUPABASE_URL%/}"
SUPABASE_PUBLISHABLE_KEY="${SUPABASE_PUBLISHABLE_KEY:-${VITE_SUPABASE_PUBLISHABLE_KEY:-}}"
REQUIRE_APP="${REQUIRE_APP:-0}"
REQUIRE_BACKEND="${REQUIRE_BACKEND:-0}"
# W91b: identidade E2E não-admin — mesmos secrets já usados em e2e.yml
# (E2E_NON_ADMIN_EMAIL/E2E_NON_ADMIN_PASSWORD). Login é só um sinal de saúde
# do Auth; REQUIRE_LOGIN decide se uma falha aqui derruba o healthcheck.
E2E_NON_ADMIN_EMAIL="${E2E_NON_ADMIN_EMAIL:-}"
E2E_NON_ADMIN_PASSWORD="${E2E_NON_ADMIN_PASSWORD:-}"
REQUIRE_LOGIN="${REQUIRE_LOGIN:-0}"
REQUIRE_BUILD_SHA="${REQUIRE_BUILD_SHA:-0}"
# QA-271: o painel de erros de produção (Sentry) é configurado só por variável
# de ambiente (`VITE_SENTRY_DSN` no build da Vercel). Sem ela o `Sentry.init`
# do `src/main.tsx` é removido pelo tree-shaking e NENHUM erro de usuário sai
# da tela — o defeito fica invisível justamente onde mais importa. Medido em
# 19/12/2026: o bundle publicado não tinha `VITE_SENTRY_DSN` nem o marcador do
# init. Este canário transforma esse silêncio em falha do healthcheck (que já
# abre issue com label `healthcheck`). REQUIRE_SENTRY=0 desliga, caso exista
# um deploy deliberadamente sem observabilidade.
REQUIRE_SENTRY="${REQUIRE_SENTRY:-1}"
REQUIRE_METRICS="${REQUIRE_METRICS:-0}"
# W97: preflight da bridge com o Origin real do app é fatal por padrão — o
# apagão de CORS não pode mais passar como ambiente saudável. BRIDGE_CORS_ORIGIN
# existe só para o post-deploy-smoke fixar uma origem quando APP_URL for vazio.
REQUIRE_BRIDGE_CORS="${REQUIRE_BRIDGE_CORS:-1}"
BRIDGE_CORS_ORIGIN="${BRIDGE_CORS_ORIGIN:-}"
# Origens que o código declara (supabase/functions/_shared/contract.ts, mais
# EXTRA_ALLOWED_ORIGINS quando existir). Só uma origem declarada vira canário:
# uma URL efêmera de deployment recebendo 403 não é falha de produção.
BRIDGE_CORS_ORIGINS="${BRIDGE_CORS_ORIGINS:-https://departamento-pessoal-v3.vercel.app}"
# W91a: SHA esperado no <meta name="build-sha"> do deploy sob teste.
EXPECTED_BUILD_SHA="${EXPECTED_BUILD_SHA:-${GITHUB_SHA:-}}"
TIMEOUT="${HEALTHCHECK_TIMEOUT:-10}"
# O site e as funções são publicados em separado: logo depois de um merge a função
# ainda pode ser a anterior. A resposta errada só vale depois destas tentativas.
PAPEL_TENTATIVAS="${PAPEL_TENTATIVAS:-15}"
PAPEL_ESPERA="${PAPEL_ESPERA:-20}"
FAILURES=0
SITE_PAUSADO="${SITE_PAUSADO:-}"

# A Vercel identifica a pausa no cabeçalho; o código 503 sozinho não prova pausa.
site_esta_pausado() {
  curl -sS -o /dev/null -D - -w 'codigo: %{http_code}\n' --max-time "$TIMEOUT" "$1" 2>/dev/null | tr -d '\r' \
    | awk 'tolower($0) == "x-vercel-error: deployment_paused" { p = 1 } $0 == "codigo: 503" { c = 1 } END { exit !(p && c) }'
}

check() {
  local name="$1" url="$2" expect="${3:-200}" use_apikey="${4:-0}" required="${5:-1}"
  local code
  if [[ "$use_apikey" = "1" ]] && [[ -n "$SUPABASE_PUBLISHABLE_KEY" ]]; then
    code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time "$TIMEOUT" \
      -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
      -H "Authorization: Bearer $SUPABASE_PUBLISHABLE_KEY" \
      "$url" 2>/dev/null)
  else
    code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time "$TIMEOUT" "$url" 2>/dev/null)
  fi
  # curl falho já emite 000 via -w; só garantir string vazia nunca vaze
  [[ -z "$code" ]] && code="000"
  if [[ "$code" = "$expect" ]]; then
    echo "✅ $name → HTTP $code"
  elif [[ "$required" = "1" ]]; then
    echo "❌ $name → HTTP $code (esperado $expect) — $url"
    FAILURES=$((FAILURES + 1))
  else
    echo "⚠️  $name → HTTP $code (esperado $expect, não bloqueante) — $url"
  fi
}

# W91a: compara o <meta name="build-sha" content="..."> servido em `GET /`
# com o SHA esperado (commit atual no healthcheck; commit do deploy no
# post-deploy-smoke). A meta tag só existe a partir do primeiro build feito
# após este PR (vite.config.ts injeta no HTML quando VITE_GIT_SHA/
# VERCEL_GIT_COMMIT_SHA/GITHUB_SHA está presente no ambiente de build) — por
# isso a AUSÊNCIA da tag nunca é fatal, só um aviso. Uma divergência (tag
# presente mas com outro SHA) é um sinal real de deploy desatualizado/stale;
# REQUIRE_BUILD_SHA=1 decide se isso derruba o healthcheck.
check_build_sha() {
  local url="$1" expected="$2" body found
  body=$(curl -sS --max-time "$TIMEOUT" "$url" 2>/dev/null)
  if [[ -z "$body" ]]; then
    echo "⚠️  build-sha → não foi possível ler o body de $url (ver check 'web app' acima)"
    return 0
  fi
  found=$(printf '%s' "$body" | grep -o '<meta[^>]*name="build-sha"[^>]*content="[^"]*"' | head -1 | sed -E 's/.*content="([^"]*)".*/\1/')
  if [[ -z "$found" ]]; then
    echo "⚠️  build-sha → meta tag ausente em $url (esperado até o 1º deploy pós-W91; não bloqueante)"
    return 0
  fi
  if [[ -z "$expected" ]]; then
    echo "⚠️  build-sha → meta tag presente ($found) mas nenhum SHA esperado foi informado (GITHUB_SHA/EXPECTED_BUILD_SHA vazio) — pulando comparação"
    return 0
  fi
  # Prefixo também conta como match (SHA curto vs completo).
  if [[ "$found" = "$expected" ]] || [[ "${expected#"$found"}" != "$expected" ]] || [[ "${found#"$expected"}" != "$found" ]]; then
    echo "✅ build-sha → $found (deploy corresponde ao commit esperado)"
  else
    if [[ "$REQUIRE_BUILD_SHA" = "1" ]]; then
      echo "❌ build-sha → $found (esperado $expected) — deploy desatualizado em $url"
      FAILURES=$((FAILURES + 1))
    else
      echo "⚠️  build-sha → $found (esperado $expected) — possível deploy desatualizado (REQUIRE_BUILD_SHA=0 — não bloqueante)"
    fi
  fi
}

# QA-271: o Sentry de produção está realmente no bundle publicado?
# Lê o `GET /`, acha o chunk de entrada (`assets/index-*.js`, o mesmo que
# `src/main.tsx` alimenta) e procura o marcador que SÓ existe quando
# `VITE_SENTRY_DSN` estava definido no build: a opção `tracesSampleRate` do
# `Sentry.init`. A `release` padrão não serve de marcador: some do bundle
# quando `VITE_SENTRY_RELEASE` está definida. Procurar "sentry" também não —
# o `vendor-sentry-*.js` é carregado sob demanda pelo detector de CSP e
# aparece no HTML mesmo sem DSN, o que daria falso verde (foi o que a
# inspeção de 19/12/2026 mostrou: 200 no chunk, 0 no init).
check_sentry() {
  local base="$1" html bundle js
  html=$(curl -sS --max-time "$TIMEOUT" "$base" 2>/dev/null)
  if [[ -z "$html" ]]; then
    echo "⚠️  sentry → não foi possível ler o HTML de $base"
    return 0
  fi
  bundle=$(printf '%s' "$html" | grep -oE 'assets/index-[A-Za-z0-9_-]+\.js' | head -1)
  if [[ -z "$bundle" ]]; then
    echo "⚠️  sentry → chunk de entrada (assets/index-*.js) não encontrado no HTML de $base"
    return 0
  fi
  js=$(curl -sS --max-time "$((TIMEOUT * 6))" "${base%/}/$bundle" 2>/dev/null)
  if [[ -z "$js" ]]; then
    echo "⚠️  sentry → não foi possível baixar $bundle"
    return 0
  fi
  if printf '%s' "$js" | grep -q 'tracesSampleRate'; then
    echo "✅ sentry → inicializado no bundle publicado ($bundle)"
  elif [[ "$REQUIRE_SENTRY" = "1" ]]; then
    echo "❌ sentry → init ausente em $bundle: VITE_SENTRY_DSN não está definida no build da Vercel (Production). Erros de usuário NÃO são reportados."
    FAILURES=$((FAILURES + 1))
  else
    echo "⚠️  sentry → init ausente em $bundle (REQUIRE_SENTRY=0 — não bloqueante)"
  fi
}

# W91b: POST /auth/v1/token?grant_type=password com a identidade E2E
# não-admin. JSON vai via stdin (--data-binary @-) para a senha nunca
# aparecer como argumento de processo (ps/logs). Só confirma que o Auth
# aceita login de verdade — não é um teste E2E completo. O token fica só em
# TOKEN_COMUM (nunca impresso), para check_papel_comum.
TOKEN_COMUM=""
check_login() {
  local email="$1" password="$2" url="$3" json code resposta
  # Escape só o necessário para um JSON string válido (\ e "); e-mail/senha
  # de teste não devem conter newlines/control chars.
  local e_esc="${email//\\/\\\\}"; e_esc="${e_esc//\"/\\\"}"
  local p_esc="${password//\\/\\\\}"; p_esc="${p_esc//\"/\\\"}"
  json="{\"email\":\"${e_esc}\",\"password\":\"${p_esc}\"}"
  resposta=$(printf '%s' "$json" | curl -sS -w '\n%{http_code}' --max-time "$TIMEOUT" \
    -X POST \
    -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
    -H "Content-Type: application/json" \
    --data-binary @- \
    "$url" 2>/dev/null)
  code="${resposta##*$'\n'}"
  [[ -z "$code" ]] && code="000"
  if [[ "$code" = "200" ]]; then
    echo "✅ login (E2E não-admin) → HTTP $code"
    TOKEN_COMUM=$(printf '%s' "$resposta" | sed -nE 's/.*"access_token" *: *"([^"]+)".*/\1/p' | head -1)
    return 0
  fi
  if [[ "$REQUIRE_LOGIN" = "1" ]]; then
    echo "❌ login (E2E não-admin) → HTTP $code (esperado 200) — $url"
    FAILURES=$((FAILURES + 1))
  else
    echo "⚠️  login (E2E não-admin) → HTTP $code (REQUIRE_LOGIN=0 — não bloqueante) — $url"
  fi
  return 1
}

# Usuário comum, na empresa dele, contra funções que são só do RH ou estão
# desligadas. O corpo da resposta é descartado: só o código HTTP aparece. O token
# vai por stdin (-K -) para não virar argumento de processo.
como_comum() {
  printf 'header = "Authorization: Bearer %s"\n' "$TOKEN_COMUM" | curl -sS -K - --max-time "$TIMEOUT" \
    -H "apikey: $SUPABASE_PUBLISHABLE_KEY" "$@" 2>/dev/null
}

check_papel_comum() {
  local origem="${BRIDGE_CORS_ORIGINS%%,*}" empresa caso funcao espera corpo code n
  empresa=$(como_comum "$SUPABASE_URL/rest/v1/user_empresas?select=empresa_id&limit=1" \
    | grep -oE '[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}' | head -1)
  if [[ -z "$TOKEN_COMUM" ]] || [[ -z "$empresa" ]]; then
    echo "❌ papel (usuário comum) → sem sessão ou sem empresa: nada foi conferido"
    FAILURES=$((FAILURES + 1))
    return 0
  fi
  for caso in \
    "relatorio 403 {\"tipo\":\"colaboradores\",\"empresaId\":\"$empresa\",\"limit\":1}" \
    "cache 403 {\"action\":\"query_cached\",\"table\":\"colaboradores\",\"empresaId\":\"$empresa\",\"query\":{\"select\":\"id\",\"limit\":1}}" \
    "limpeza 410 {}"; do
    read -r funcao espera corpo <<< "$caso"
    for ((n = 1; n <= PAPEL_TENTATIVAS; n++)); do
      code=$(como_comum -o /dev/null -w '%{http_code}' -X POST -H "Origin: $origem" \
        -H "Content-Type: application/json" -d "$corpo" "$SUPABASE_URL/functions/v1/$funcao")
      [[ -z "$code" ]] && code="000"
      [[ "$code" = "$espera" ]] && break
      ((n < PAPEL_TENTATIVAS)) && sleep "$PAPEL_ESPERA"
    done
    if [[ "$code" = "$espera" ]]; then
      echo "✅ papel (usuário comum) em $funcao → HTTP $code"
    else
      echo "❌ papel (usuário comum) em $funcao → HTTP $code (esperado $espera)"
      FAILURES=$((FAILURES + 1))
    fi
  done
}

# W97: smoke de CORS da bridge com o Origin REAL do app. O method-gate (GET
# 405) só prova que a função está no ar; não prova que o preflight aceita a
# origem servida em produção. Quando a allowlist divergiu do domínio real, o
# browser recebeu 403 e nada funcionou — e nenhum check automático percebeu,
# porque o curl sem "Origin" passa livremente. Fatal por padrão
# (REQUIRE_BRIDGE_CORS=0 desliga).
check_bridge_cors() {
  local base="$1" app_origin="$2" code acao
  # Sem APP_URL não há origem real para testar (projeto recém-criado): nada a
  # afirmar, não é falha.
  if [[ -z "$app_origin" ]]; then
    echo "⚠️  bridge CORS → APP_URL/BRIDGE_CORS_ORIGIN não definido — pulando"
    return 0
  fi
  code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time "$TIMEOUT" \
    -X OPTIONS \
    -H "Origin: $app_origin" \
    -H "Access-Control-Request-Method: POST" \
    -D /tmp/hc-bridge-cors.$$ \
    -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
    "$base/functions/v1/external-db-bridge" 2>/dev/null)
  acao=$(tr -d '\r' < /tmp/hc-bridge-cors.$$ 2>/dev/null | grep -i '^access-control-allow-origin:' | head -1 | cut -d' ' -f2-)
  rm -f /tmp/hc-bridge-cors.$$
  [[ -z "$code" ]] && code="000"
  local declarada=0 o
  local IFS=','
  for o in $BRIDGE_CORS_ORIGINS; do
    [[ "${o// /}" = "$app_origin" ]] && declarada=1
  done
  unset IFS
  if [[ "$code" = "204" ]] && [[ "$acao" = "$app_origin" ]]; then
    echo "✅ bridge CORS → HTTP 204, ACAO=$app_origin"
  elif [[ "$declarada" = "0" ]]; then
    # URL efêmera de deployment (post-deploy-smoke) não está na allowlist por
    # design — afirmar falha aqui seria falso positivo.
    echo "⚠️  bridge CORS → HTTP $code, ACAO=${acao:-<ausente>} — $app_origin não é origem declarada em BRIDGE_CORS_ORIGINS (não é canário)"
  elif [[ "$REQUIRE_BRIDGE_CORS" = "1" ]]; then
    echo "❌ bridge CORS → HTTP $code, ACAO=${acao:-<ausente>} (esperado 204 + $app_origin) — $base/functions/v1/external-db-bridge"
    FAILURES=$((FAILURES + 1))
  else
    echo "⚠️  bridge CORS → HTTP $code, ACAO=${acao:-<ausente>} (REQUIRE_BRIDGE_CORS=0 — não bloqueante)"
  fi
  # Origem estrangeira precisa continuar recusada: garante que "consertar" o
  # CORS não vire wildcard/allowlist aberta.
  local foreign_code
  foreign_code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time "$TIMEOUT" \
    -X OPTIONS \
    -H "Origin: https://origem-nao-autorizada.invalid" \
    -H "Access-Control-Request-Method: POST" \
    "$base/functions/v1/external-db-bridge" 2>/dev/null)
  [[ -z "$foreign_code" ]] && foreign_code="000"
  if [[ "$foreign_code" = "403" ]]; then
    echo "✅ bridge CORS fail-closed → origem estrangeira recebe 403"
  elif [[ "$REQUIRE_BRIDGE_CORS" = "1" ]]; then
    echo "❌ bridge CORS fail-closed → origem estrangeira recebeu HTTP $foreign_code (esperado 403)"
    FAILURES=$((FAILURES + 1))
  else
    echo "⚠️  bridge CORS fail-closed → origem estrangeira recebeu HTTP $foreign_code (REQUIRE_BRIDGE_CORS=0 — não bloqueante)"
  fi
}

echo "== Healthcheck $(date -u +%FT%TZ) =="
[[ -n "$APP_URL" ]] && echo "App: $APP_URL" || echo "App: (APP_URL não definida — pulando check do frontend)"
[[ -n "$SUPABASE_URL" ]] && echo "Supabase: $SUPABASE_URL" || echo "Supabase: (SUPABASE_URL não definida — pulando checks de backend)"

if [[ "$REQUIRE_APP" = "1" ]] && [[ -z "$APP_URL" ]]; then
  echo "❌ frontend obrigatório, mas APP_URL não está configurada"
  FAILURES=$((FAILURES + 1))
fi

if [[ "$REQUIRE_BACKEND" = "1" ]] && { [[ -z "$SUPABASE_URL" ]] || [[ -z "$SUPABASE_PUBLISHABLE_KEY" ]]; }; then
  echo "❌ backend obrigatório, mas SUPABASE_URL/chave pública não estão configuradas"
  FAILURES=$((FAILURES + 1))
fi

# W91b: login obrigatório só é cobrado se REQUIRE_LOGIN=1 pedir credenciais
# que não existem — a tentativa de login em si segue não-bloqueante por
# padrão (ver check_login).
if [[ "$REQUIRE_LOGIN" = "1" ]] && { [[ -z "$SUPABASE_URL" ]] || [[ -z "$SUPABASE_PUBLISHABLE_KEY" ]] || [[ -z "$E2E_NON_ADMIN_EMAIL" ]] || [[ -z "$E2E_NON_ADMIN_PASSWORD" ]]; }; then
  echo "❌ login obrigatório (REQUIRE_LOGIN=1), mas SUPABASE_URL/chave/credenciais E2E não-admin não estão configuradas"
  FAILURES=$((FAILURES + 1))
fi

# 1. App web responde (quando uma hospedagem canônica estiver configurada)
if [[ -n "$APP_URL" ]]; then
  if site_esta_pausado "${APP_URL%/}/"; then
    if [[ "$SITE_PAUSADO" = "sim" ]]; then
      echo "⏸️  web app → SITE PAUSADO de propósito (SITE_PAUSADO=sim) — o site não foi conferido; o resto foi"
      [[ -n "${GITHUB_OUTPUT:-}" ]] && echo "site_pausado=1" >> "$GITHUB_OUTPUT"
      [[ -n "${GITHUB_STEP_SUMMARY:-}" ]] && echo "**Site pausado de propósito.** O site não foi conferido. Banco, login e funções foram." >> "$GITHUB_STEP_SUMMARY"
    else
      echo "❌ web app → SITE PAUSADO na Vercel sem aviso (defina a variável SITE_PAUSADO=sim se for de propósito)"
      FAILURES=$((FAILURES + 1))
    fi
  else
    [[ "$SITE_PAUSADO" = "sim" ]] && echo "⚠️  web app → SITE_PAUSADO=sim, mas o site não está pausado: conferindo normalmente; remova a variável"
    check "web app" "${APP_URL%/}/"
    # W91a: build-sha — ver comentário na definição de check_build_sha.
    check_build_sha "${APP_URL%/}/" "$EXPECTED_BUILD_SHA"
    # QA-271: observabilidade de erro do front — ver check_sentry.
    check_sentry "${APP_URL%/}/"
  fi
fi

# 2. Backend Supabase (se configurado)
if [[ -n "$SUPABASE_URL" ]]; then
  # Edge healthcheck é pública por decisão documentada (E-029, config.toml)
  check "edge healthcheck" "$SUPABASE_URL/functions/v1/healthcheck" "200" "1"
  # Auth settings endpoint responde (público por natureza)
  check "auth settings" "$SUPABASE_URL/auth/v1/settings" "200" "1"
  # Bridge exige POST: GET deve responder 405 (prova que está no ar e fail-closed)
  check "bridge method-gate" "$SUPABASE_URL/functions/v1/external-db-bridge" "405" "1"
  # W97: preflight com o Origin do app — ver check_bridge_cors.
  check_bridge_cors "$SUPABASE_URL" "${BRIDGE_CORS_ORIGIN:-${APP_URL:+$(printf '%s' "$APP_URL" | sed -E 's#^(https?://[^/]+).*#\1#')}}"
  # W91c: métricas Prometheus do bridge — 503 = scrape incompleto/degradado
  # (fail-closed por design, ver supabase/functions/metrics/index.ts).
  # Codex review (P1, PR #242): a função consulta a tabela health_checks,
  # que não existe em nenhuma migration nem no canônico (confirmado via
  # supabase_db_query) — brOk é sempre false, então o endpoint sempre
  # retorna 503 hoje. Não-bloqueante até a tabela existir (REQUIRE_METRICS=1
  # torna fatal quando a dependência for criada), senão o healthcheck
  # agendado e o post-deploy-smoke de toda produção falhariam sempre.
  check "bridge metrics" "$SUPABASE_URL/functions/v1/metrics" "200" "1" "$REQUIRE_METRICS"

  # W91b: login da identidade E2E não-admin (não bloqueante salvo REQUIRE_LOGIN=1)
  if [[ -n "$SUPABASE_PUBLISHABLE_KEY" ]] && [[ -n "$E2E_NON_ADMIN_EMAIL" ]] && [[ -n "$E2E_NON_ADMIN_PASSWORD" ]]; then
    if check_login "$E2E_NON_ADMIN_EMAIL" "$E2E_NON_ADMIN_PASSWORD" "$SUPABASE_URL/auth/v1/token?grant_type=password"; then
      check_papel_comum
    fi
  else
    echo "⚠️  login (E2E não-admin): E2E_NON_ADMIN_EMAIL/PASSWORD não definidas — pulando"
  fi
fi

echo "== Resultado: $FAILURES falha(s) =="
[[ "$FAILURES" -eq 0 ]]
