#!/usr/bin/env bash
# RB-006 (evento #39): prova, em PostgreSQL descartável, a fila de saída de
# colaborador — kit de eventos do promo-tarefas (20261207130000) + gatilho e
# leitura do DP (20261207130100). Fixture com as colunas vivas de
# colaboradores/cargos/departamentos; sem acesso ao banco canônico.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
KIT="$REPO_ROOT/supabase/migrations/20261207130000_promo_eventos_kit.sql"
KIT_VERIFY="$REPO_ROOT/supabase/migrations/20261207130000_promo_eventos_kit.verify.sql"
MIGRATION="$REPO_ROOT/supabase/migrations/20261207130100_colaborador_eventos_e_leitura.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261207130100_colaborador_eventos_e_leitura.verify.sql"
FERIADOS="$REPO_ROOT/supabase/migrations/20261207130200_calendario_feriado_eventos.sql"
FERIADOS_VERIFY="$REPO_ROOT/supabase/migrations/20261207130200_calendario_feriado_eventos.verify.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-colaborador-eventos-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
for f in "$KIT" "$KIT_VERIFY" "$MIGRATION" "$VERIFY" "$FERIADOS" "$FERIADOS_VERIFY"; do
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

# Fixture: papéis do Supabase e as colunas vivas que o recorte usa (mais as
# de PII, para provar que NÃO saem).
run_psql <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE TYPE public.status_colaborador AS ENUM ('ativo', 'ferias', 'afastado', 'desligado', 'pendente');
CREATE TYPE public.tipo_contrato AS ENUM ('clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz');
CREATE TABLE public.departamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL, empresa_id uuid, gestor_id uuid, ativo boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  departamento_pai_id uuid, responsavel_id uuid, codigo_centro_custo text
);
CREATE TABLE public.cargos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL, departamento_id uuid, empresa_id uuid, cbo text, salario_base numeric,
  ativo boolean DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(), descricao text, requisitos text,
  nivel_hierarquico integer DEFAULT 1, version integer DEFAULT 1
);
CREATE TABLE public.colaboradores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  nome_completo text NOT NULL, nome_social text, cpf text NOT NULL, email text, email_corporativo text,
  telefone text, celular text, logradouro text, pix_chave text, matricula text,
  data_admissao date NOT NULL, data_desligamento date,
  tipo_contrato public.tipo_contrato NOT NULL DEFAULT 'clt',
  cargo text NOT NULL, cargo_id uuid, departamento text NOT NULL, cbo text,
  salario_base numeric(12,2) NOT NULL,
  status public.status_colaborador NOT NULL DEFAULT 'ativo',
  empresa_id uuid, supervisor_id uuid, timeman_ultimo_status text
);
CREATE FUNCTION public.toca_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER update_colaboradores_updated_at BEFORE UPDATE ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.toca_updated_at();
GRANT SELECT, INSERT, UPDATE ON public.colaboradores TO authenticated;
-- feriados: colunas vivas (20251216170303)
CREATE TABLE public.feriados (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY, data date NOT NULL, descricao varchar(100) NOT NULL,
  tipo varchar(20) DEFAULT 'nacional', uf varchar(2), cidade varchar(100),
  created_at timestamptz NOT NULL DEFAULT now(), empresa_id uuid
);

INSERT INTO public.departamentos (id, nome, empresa_id, responsavel_id) VALUES
  ('dddddddd-0000-0000-0000-000000000001', 'Comercial', 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000009'),
  ('dddddddd-0000-0000-0000-000000000002', 'Comercial', 'bbbbbbbb-0000-0000-0000-000000000002', NULL);
INSERT INTO public.cargos (id, nome, empresa_id, cbo, salario_base, nivel_hierarquico) VALUES
  ('eeeeeeee-0000-0000-0000-000000000001', 'Executivo de Contas', 'aaaaaaaa-0000-0000-0000-000000000001', '3541-25', 9999, 2);
SQL

docker cp "$KIT" "$NAME":/tmp/kit.sql
docker cp "$KIT_VERIFY" "$NAME":/tmp/kit.verify.sql
docker cp "$MIGRATION" "$NAME":/tmp/colab.sql
docker cp "$VERIFY" "$NAME":/tmp/colab.verify.sql
docker cp "$FERIADOS" "$NAME":/tmp/feriados.sql
docker cp "$FERIADOS_VERIFY" "$NAME":/tmp/feriados.verify.sql
for pass in 1 2; do
  run_psql -f /tmp/kit.sql >/dev/null
  run_psql -f /tmp/colab.sql >/dev/null
  run_psql -f /tmp/feriados.sql >/dev/null
  echo "ok: migrations aplicadas (passada $pass, idempotentes)"
done
run_psql -f /tmp/kit.verify.sql >/dev/null
run_psql -f /tmp/colab.verify.sql >/dev/null
run_psql -f /tmp/feriados.verify.sql >/dev/null
echo "ok: sidecars .verify.sql passam"

# Destino de teste (o "projeto de teste" do cartão) assina só colaborador.*.
run_psql -c "INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env) VALUES
  ('teste.acessos', 'https://teste.invalid/functions/v1/eventos-inbox',
   ARRAY['colaborador.criado','colaborador.atualizado','colaborador.desligado'], 'PROMO_EVENTOS_TESTE')" >/dev/null

# Admissão de teste feita por um usuário logado (authenticated), não pelo service_role.
run_psql <<'SQL'
SET ROLE authenticated;
INSERT INTO public.colaboradores (id, nome_completo, cpf, email, telefone, logradouro, pix_chave, matricula,
  data_admissao, cargo, departamento, salario_base, status, empresa_id)
VALUES ('cccccccc-0000-0000-0000-000000000001', 'Pessoa de Teste', '12345678909', 'Pessoa.Teste@PromoBrindes.com.br',
  '11999990000', 'Rua X, 1', 'pix-secreto', 'M-001', '2026-12-01', 'executivo de contas ', 'Comercial', 5000,
  'ativo', 'aaaaaaaa-0000-0000-0000-000000000001');
RESET ROLE;
SQL

check "criar colaborador gera colaborador.criado com entrega pendente ao destino" \
  "SELECT o.tipo || '|' || e.destino || '|' || e.status FROM public.outbox o JOIN public.outbox_entregas e USING (evento_id)" \
  "colaborador.criado|teste.acessos|pendente"
check "ids universais no envelope (Parte 2.5)" \
  "SELECT ids->>'dp_colaborador_id' || '|' || (ids->>'dp_cargo_id') || '|' || (ids->>'dp_departamento_id') || '|' || (ids->>'dp_empresa_id') FROM public.outbox" \
  "cccccccc-0000-0000-0000-000000000001|eeeeeeee-0000-0000-0000-000000000001|dddddddd-0000-0000-0000-000000000001|aaaaaaaa-0000-0000-0000-000000000001"
check "recorte: e-mail corporativo do domínio, cargo e departamento do cadastro, chefe = responsável do depto" \
  "SELECT concat_ws('|', dados->>'email_corporativo', dados->>'cargo', dados->>'cargo_cbo', dados->>'departamento', dados->>'chefe_id', dados->>'ativo', dados->>'status') FROM public.outbox" \
  "pessoa.teste@promobrindes.com.br|Executivo de Contas|3541-25|Comercial|cccccccc-0000-0000-0000-000000000009|true|ativo"
check "sem PII no evento (CPF, salário, telefone, endereço, PIX)" \
  "SELECT count(*) FROM public.outbox WHERE dados::text ~* '12345678909|5000|99999|9999|Rua X|pix-secreto|salario|cpf|telefone|logradouro'" \
  "0"

# Mudança fora do recorte não gera evento; mudança no recorte gera atualizado.
run_psql -c "UPDATE public.colaboradores SET timeman_ultimo_status = 'OPENED', salario_base = 6000 WHERE id = 'cccccccc-0000-0000-0000-000000000001'" >/dev/null
check "mudança fora do recorte (ponto, salário) não publica" "SELECT count(*) FROM public.outbox" "1"
run_psql -c "UPDATE public.colaboradores SET supervisor_id = 'cccccccc-0000-0000-0000-000000000007' WHERE id = 'cccccccc-0000-0000-0000-000000000001'" >/dev/null
check "troca de chefe publica colaborador.atualizado com campos_alterados" \
  "SELECT tipo || '|' || (dados->'campos_alterados')::text || '|' || (dados->>'chefe_id') FROM public.outbox WHERE tipo = 'colaborador.atualizado'" \
  'colaborador.atualizado|["chefe_id"]|cccccccc-0000-0000-0000-000000000007'

# Desligamento (K5-04): evento próprio, ativo=false, e não duplica se o gatilho rodar de novo.
run_psql -c "UPDATE public.colaboradores SET status = 'desligado', data_desligamento = '2026-12-06' WHERE id = 'cccccccc-0000-0000-0000-000000000001'" >/dev/null
check "desligamento publica colaborador.desligado com ativo=false" \
  "SELECT tipo || '|' || (dados->>'ativo') || '|' || (dados->>'data_desligamento') || '|' || chave_unica FROM public.outbox WHERE tipo = 'colaborador.desligado'" \
  "colaborador.desligado|false|2026-12-06|dp:colaborador:cccccccc-0000-0000-0000-000000000001:desligado:2026-12-06"
check "mesmo desligamento publicado 2x vira 1 evento (chave_unica)" \
  "SELECT count(*) FROM (SELECT public.eventos_publicar('colaborador.desligado', 'dp', '{}'::jsonb, '{}'::jsonb, 'dp:colaborador:cccccccc-0000-0000-0000-000000000001:desligado:2026-12-06')) x, public.outbox o WHERE o.tipo = 'colaborador.desligado'" \
  "1"
check "3 eventos, 3 entregas ao destino" \
  "SELECT count(*) || '|' || (SELECT count(*) FROM public.outbox_entregas) FROM public.outbox" "3|3"

# Remoção física também revoga (motivo 'removido').
run_psql -c "INSERT INTO public.colaboradores (id, nome_completo, cpf, data_admissao, cargo, departamento, salario_base, empresa_id)
  VALUES ('cccccccc-0000-0000-0000-000000000002', 'Outra Pessoa', '98765432100', '2026-12-01', 'Auxiliar', 'Logística', 2000, 'bbbbbbbb-0000-0000-0000-000000000002')" >/dev/null
run_psql -c "DELETE FROM public.colaboradores WHERE id = 'cccccccc-0000-0000-0000-000000000002'" >/dev/null
check "DELETE publica colaborador.desligado (motivo removido); sem e-mail corporativo, sem cargo_id/departamento_id nos ids" \
  "SELECT concat_ws('|', dados->>'motivo', dados->>'ativo', coalesce(dados->>'email_corporativo', 'null'), (SELECT string_agg(k, ',' ORDER BY k) FROM jsonb_object_keys(ids) k)) FROM public.outbox WHERE chave_unica LIKE '%:removido'" \
  "removido|false|null|dp_colaborador_id,dp_empresa_id"

# Despachante: reserva com o envelope completo e o nome do segredo (nunca o segredo).
check "reserva do despachante traz envelope e segredo_env" \
  "SELECT count(*) || '|' || min(x->>'segredo_env') || '|' || bool_and(x->'envelope' ? 'evento_id' AND x->'envelope' ? 'ids') FROM jsonb_array_elements(public.eventos_reservar_lote(50)) x" \
  "5|PROMO_EVENTOS_TESTE|true"

# Leitura (colaboradores-api): paginação por (atualizado_em, id), filtro de empresa e sem PII.
check "leitura devolve o recorte com atualizado_em, sem PII" \
  "SELECT jsonb_array_length(r) || '|' || (r->0->>'status') || '|' || (r->0 ? 'atualizado_em') || '|' || (r::text !~* 'cpf|salario|12345678909') FROM (SELECT public.colaboradores_leitura(p_empresa_id => 'aaaaaaaa-0000-0000-0000-000000000001') r) s" \
  "1|desligado|true|true"
check "apenas_ativos tira o desligado" \
  "SELECT jsonb_array_length(public.colaboradores_leitura(p_apenas_ativos => true))" "0"
check "próxima página depois do último item vem vazia" \
  "SELECT jsonb_array_length(public.colaboradores_leitura(p_desde => (r->0->>'atualizado_em')::timestamptz, p_apos_id => (r->0->>'colaborador_id')::uuid)) FROM (SELECT public.colaboradores_leitura() r) s" \
  "0"
check "cargos sem salário" \
  "SELECT (public.cargos_leitura()::text ~ 'salario|9999')::text || '|' || jsonb_array_length(public.cargos_leitura())" "false|1"
check "departamentos por empresa" \
  "SELECT jsonb_array_length(public.departamentos_leitura('bbbbbbbb-0000-0000-0000-000000000002'))" "1"

# Permissões: o app (authenticated/anon) não lê a fila nem chama as funções.
check "authenticated não lê outbox nem chama leitura/publicar" \
  "SELECT has_table_privilege('authenticated', 'public.outbox', 'SELECT')::text || '|' || has_function_privilege('authenticated', 'public.colaboradores_leitura(uuid, timestamptz, uuid, integer, uuid[], boolean)', 'EXECUTE')::text || '|' || has_function_privilege('anon', 'public.eventos_publicar(text, text, jsonb, jsonb, text)', 'EXECUTE')::text" \
  "false|false|false"

# calendario.feriado.* na MESMA fila (RB-005): criado, alterado, removido, com a versão da lista.
run_psql -c "INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env) VALUES
  ('teste.calendario', 'https://teste.invalid/functions/v1/eventos-inbox',
   ARRAY['calendario.feriado.criado','calendario.feriado.alterado','calendario.feriado.removido'], 'PROMO_EVENTOS_CAL')" >/dev/null
V0="$(run_psql -Atc "SELECT public.calendario_versao_lista('aaaaaaaa-0000-0000-0000-000000000001')")"
run_psql -c "INSERT INTO public.feriados (id, data, descricao, tipo, uf, cidade, empresa_id) VALUES
  ('ffffffff-0000-0000-0000-000000000001', '2026-01-25', 'Aniversário de São Paulo', 'municipal', 'SP', 'São Paulo', 'aaaaaaaa-0000-0000-0000-000000000001')" >/dev/null
V1="$(run_psql -Atc "SELECT public.calendario_versao_lista('aaaaaaaa-0000-0000-0000-000000000001')")"
[ "$V0" != "$V1" ] || { echo "FALHOU: versão da lista não mudou ao criar feriado" >&2; exit 1; }
check "criar feriado publica calendario.feriado.criado com empresa, data e versão atual da lista" \
  "SELECT concat_ws('|', o.tipo, o.dados->>'empresa_id', o.dados->>'data', o.dados->>'versao' = '$V1', o.ids->>'dp_empresa_id', e.destino) FROM public.outbox o JOIN public.outbox_entregas e USING (evento_id) WHERE o.tipo LIKE 'calendario.%'" \
  "calendario.feriado.criado|aaaaaaaa-0000-0000-0000-000000000001|2026-01-25|t|aaaaaaaa-0000-0000-0000-000000000001|teste.calendario"
check "colaborador.* não vai ao destino do calendário e vice-versa" \
  "SELECT count(*) FROM public.outbox o JOIN public.outbox_entregas e USING (evento_id) WHERE (o.tipo LIKE 'colaborador.%' AND e.destino = 'teste.calendario') OR (o.tipo LIKE 'calendario.%' AND e.destino = 'teste.acessos')" "0"
run_psql -c "UPDATE public.feriados SET empresa_id = empresa_id WHERE id = 'ffffffff-0000-0000-0000-000000000001'" >/dev/null
check "UPDATE sem mudança não publica" "SELECT count(*) FROM public.outbox WHERE tipo LIKE 'calendario.%'" "1"
run_psql -c "UPDATE public.feriados SET data = '2026-01-26' WHERE id = 'ffffffff-0000-0000-0000-000000000001'" >/dev/null
check "mudar a data publica calendario.feriado.alterado com data_anterior" \
  "SELECT concat_ws('|', dados->>'data', dados->>'data_anterior', dados->>'versao' <> '$V1') FROM public.outbox WHERE tipo = 'calendario.feriado.alterado'" \
  "2026-01-26|2026-01-25|t"
run_psql -c "DELETE FROM public.feriados WHERE id = 'ffffffff-0000-0000-0000-000000000001'" >/dev/null
check "remover publica calendario.feriado.removido e a versão volta à da lista sem ele" \
  "SELECT concat_ws('|', tipo, dados->>'versao' = '$V0') FROM public.outbox WHERE tipo = 'calendario.feriado.removido'" \
  "calendario.feriado.removido|t"
run_psql -c "INSERT INTO public.feriados (data, descricao, tipo) VALUES ('2026-12-24', 'Véspera de Natal', 'facultativo')" >/dev/null
check "feriado global sai com global=true, sem dp_empresa_id e muda a versão de todas as empresas" \
  "SELECT concat_ws('|', dados->>'global', coalesce(ids->>'dp_empresa_id', 'sem'), public.calendario_versao_lista('aaaaaaaa-0000-0000-0000-000000000001') <> '$V0') FROM public.outbox WHERE tipo = 'calendario.feriado.criado' AND dados->>'empresa_id' IS NULL" \
  "true|sem|t"
check "authenticated não executa calendario_versao_lista" \
  "SELECT has_function_privilege('authenticated', 'public.calendario_versao_lista(uuid)', 'EXECUTE')::text" "false"

echo "RB-006: todas as verificações passaram"
