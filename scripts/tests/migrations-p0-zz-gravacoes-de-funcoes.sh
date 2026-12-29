#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que a verificacao de gravacoes le um banco de verdade: reprova funcao que
# grava em coluna inexistente ou deixa obrigatoria vazia, aceita a que um gatilho preenche, e nunca aprova banco vazio.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-gravacoes-$$"
command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
command -v psql >/dev/null || { echo "psql is required" >&2; exit 1; }
cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test -p 127.0.0.1::5432 "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
PORTA="$(docker port "$NAME" 5432/tcp | sed -n '1s/.*://p')"
sql() { docker exec -i "$NAME" psql -X -q -U postgres -v ON_ERROR_STOP=1; }
audita() { env -u PGHOST -u SUPABASE_DB_URL DATABASE_URL="postgresql://postgres:test@127.0.0.1:$PORTA/postgres" node "$REPO_ROOT/scripts/audit-funcoes-gravacao.mjs" --banco "$@" 2>&1; }
espera() { # descricao codigo trecho comando...
  local d="$1" c="$2" t="$3" s=0 saida; shift 3
  saida="$("$@")" || s=$?
  { [ "$s" = "$c" ] && grep -qF -- "$t" <<<"$saida"; } || { echo "FALHOU: $d (saida $s)"; echo "$saida"; exit 1; } >&2
  echo "ok: $d"
}

sem_alvo() { env -u PGHOST -u SUPABASE_DB_URL -u DATABASE_URL node "$REPO_ROOT/scripts/audit-funcoes-gravacao.mjs" --banco --require-db 2>&1; }
fora() { env -u PGHOST -u SUPABASE_DB_URL DATABASE_URL='postgresql://127.0.0.1:1/postgres?connect_timeout=1' node "$REPO_ROOT/scripts/audit-funcoes-gravacao.mjs" --banco 2>&1; }
espera 'exigir banco sem ter banco reprova' 1 'NAO AUDITADO' sem_alvo
espera 'banco fora do ar avisa que nada foi conferido' 0 'NAO AUDITADO' fora
espera 'banco sem funcao nao e aprovado' 1 'nenhuma gravação avaliada' audita
sql <<'SQL'
CREATE TABLE public.batida (id int GENERATED ALWAYS AS IDENTITY, hora time NOT NULL, ordem int NOT NULL, empresa int NOT NULL, criada timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION public.preenche() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.empresa := 1; RETURN NEW; END $$;
CREATE TRIGGER t BEFORE INSERT ON public.batida FOR EACH ROW EXECUTE FUNCTION public.preenche();
CREATE FUNCTION public.bate() RETURNS void LANGUAGE plpgsql AS $$ BEGIN INSERT INTO public.batida (hora, ordem, inventada) VALUES ('08:00', 1, 'x'); END $$;
SQL
espera 'coluna que nao existe reprova' 1 'bate(): INSERT em batida, coluna que não existe: inventada' audita
espera 'com --warn-only so avisa' 0 'inventada' audita --warn-only
sql <<'SQL'
CREATE OR REPLACE FUNCTION public.bate() RETURNS void LANGUAGE plpgsql AS $$ BEGIN INSERT INTO public.batida (hora) VALUES ('08:00'); END $$;
SQL
espera 'obrigatoria vazia reprova; a do gatilho nao' 1 'coluna obrigatória sem valor: ordem' audita
sql <<'SQL'
CREATE OR REPLACE FUNCTION public.bate() RETURNS void LANGUAGE plpgsql AS $$ BEGIN INSERT INTO public.batida (hora, ordem) VALUES ('08:00', 1); END $$;
SELECT public.bate();
SQL
grep -q "'BEGIN READ ONLY'" "$REPO_ROOT/scripts/audit-funcoes-gravacao.mjs" || { echo 'FALHOU: leitura fora de transacao somente leitura' >&2; exit 1; }
espera 'certa e aprovada, e grava de verdade' 0 'usam só colunas que existem' audita
