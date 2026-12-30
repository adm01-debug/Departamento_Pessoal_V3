#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que a migration 20261223120000 ENCERRA o uso
# do residuo do Bitrix24 sem apagar tabela nem coluna (regra do dono, 30/12):
#   1. o estado ANTES e montado com as definicoes reais (tabelas, gatilhos,
#      policies, sequence, config_retencao e a view de PII com bitrix_*);
#   2. a migration roda;
#   3. o sidecar .verify.sql imprime apenas 'ok' (contrato do gate);
#   4. os objetos seguem no banco marcados como mortos, a retencao para de
#      varrer o log e a view de PII deixa de projetar bitrix_* sem perder o
#      contrato do front;
#   5. rodar a migration de novo nao muda nada (idempotencia).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$REPO_ROOT/supabase/migrations/20261223120000_remove_residuo_bitrix24.sql"
VERIFY="$REPO_ROOT/supabase/migrations/20261223120000_remove_residuo_bitrix24.verify.sql"
VIEW_SRC="$REPO_ROOT/supabase/migrations/20261203330000_colaboradores_projecao_pii_por_papel.sql"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-bitrix24-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
for f in "$MIGRATION" "$VERIFY" "$VIEW_SRC"; do
  test -f "$f" || { echo "arquivo ausente: $f" >&2; exit 1; }
done

cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

echo "Starting disposable $IMAGE database: $NAME"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$MIGRATION" "$NAME":/tmp/rm.sql
docker cp "$VERIFY" "$NAME":/tmp/rm.verify.sql

# A view de PII e extraida do arquivo que a criou, sem retocar.
python3 - "$VIEW_SRC" /tmp/view_pii.sql <<'PY'
import sys
src = open(sys.argv[1]).read()
i = src.index('CREATE OR REPLACE VIEW public.v_colaboradores_pii_projetada')
j = src.index('FROM public.colaboradores c;', i) + len('FROM public.colaboradores c;')
open(sys.argv[2], 'w').write(src[i:j] + ';\n')
PY
grep -q 'bitrix_id' /tmp/view_pii.sql || { echo "view extraida sem bitrix_id: fixture invalida" >&2; exit 1; }
docker cp /tmp/view_pii.sql "$NAME":/tmp/view_pii.sql

# --- 1. Estado ANTES -------------------------------------------------------
run_psql -q <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
CREATE FUNCTION public.pode_gerir_rh(p_empresa uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT true
$$;

CREATE TABLE public.colaboradores (
  agencia text,
  aposentado boolean,
  bairro text,
  banco_codigo text,
  banco_nome text,
  bitrix_id text,
  bitrix_sync_status text,
  bitrix_ultima_sync text,
  cargo text,
  cargo_confianca boolean,
  cargo_id numeric,
  categoria_trabalhador text,
  categoria_trabalhador_id numeric,
  cbo text,
  celular text,
  centro_custo text,
  centro_custo_id numeric,
  cep text,
  certificado_reservista text,
  cidade text,
  cipa boolean,
  cnh_categoria text,
  cnh_data_emissao text,
  cnh_numero text,
  cnh_validade timestamptz,
  codigo_firebird numeric,
  complemento text,
  conjuge_cpf text,
  conjuge_data_nascimento text,
  conjuge_nome text,
  conjuge_telefone text,
  conselho_profissional text,
  conta text,
  cpf_hash text,
  cpf_last4 text,
  created_at timestamptz,
  created_by uuid,
  ctps_data_emissao timestamptz,
  ctps_numero text,
  ctps_serie text,
  ctps_uf text,
  cursos_certificacoes text,
  data_admissao timestamptz,
  data_chegada_pais timestamptz,
  data_desligamento timestamptz,
  data_exame_admissional timestamptz,
  data_nascimento timestamptz,
  data_saida_pais timestamptz,
  data_senioridade timestamptz,
  departamento text,
  email text,
  email_corporativo text,
  email_pessoal text,
  empresa_id uuid,
  escolaridade text,
  estado_civil text,
  etnia text,
  expatriado boolean,
  experiencia_fim_1 timestamptz,
  experiencia_fim_2 timestamptz,
  experiencia_tipo text,
  face_id uuid,
  facebook text,
  formacao text,
  foto_referencia_url text,
  foto_url text,
  genero_documento_id numeric,
  gestor_ferias_id uuid,
  horario_entrada text,
  horario_saida text,
  id uuid DEFAULT gen_random_uuid(),
  identidade_genero text,
  identificador_tipo text,
  identificador_validade timestamptz,
  inscricao_orgao_classe text,
  instagram text,
  intervalo_minutos numeric,
  jornada_horas_mensais numeric,
  jornada_semanal numeric,
  linkedin text,
  local_trabalho text,
  local_trabalho_id numeric,
  logradouro text,
  matricula text,
  moeda text,
  moeda_base text,
  nacionalidade text,
  nacionalidade_id numeric,
  naturalidade_cidade text,
  naturalidade_uf text,
  nome_completo text,
  nome_mae text,
  nome_nascimento text,
  nome_pai text,
  nome_social text,
  numero text,
  observacoes text,
  pais_nascimento text,
  pais_origem text,
  pais_residencia_fiscal text,
  pix_chave text,
  pix_tipo text,
  primeiro_emprego boolean,
  pronomes text,
  regime_fiscal_especial boolean,
  reservista text,
  reservista_ra text,
  reservista_serie text,
  rg text,
  rg_data_emissao timestamptz,
  rg_data_validade timestamptz,
  rg_orgao_emissor text,
  rg_uf text,
  seguro_desemprego boolean,
  sexo text,
  status text,
  supervisor_id numeric,
  telefone text,
  telefone_residencial text,
  tiktok text,
  time_id numeric,
  timeman_ultima_sync timestamptz,
  timeman_ultimo_status text,
  tipo_admissao text,
  tipo_conta text,
  tipo_contrato text,
  tipo_estabilidade text,
  tipo_pagamento text,
  tipo_pagamento_id numeric,
  tipo_salario text,
  tipo_salario_descricao text,
  tipo_salario_id numeric,
  tipo_sanguineo text,
  titulo_eleitor text,
  titulo_eleitor_uf text,
  titulo_secao text,
  titulo_zona text,
  uf text,
  unidade text,
  uniforme_calca boolean,
  uniforme_calcado boolean,
  uniforme_camiseta boolean,
  updated_at timestamptz,
  user_id uuid,
  version numeric,
  whatsapp text,
  cpf text,
  pis_pasep text,
  salario_base numeric,
  PRIMARY KEY (id)
);
INSERT INTO public.colaboradores (nome_completo, cargo, status)
VALUES ('Ana Teste', 'Analista', 'ativo'), ('Beto Teste', 'Assistente', 'ativo');

-- QA-153 (20261215090000): a view publica precisa existir antes da migration,
-- senao a assercao 7 do sidecar compara contra um objeto ausente.
CREATE VIEW public.colaboradores_publicos WITH (security_invoker = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento, c.status
FROM public.colaboradores c;

CREATE TABLE public.config_retencao (
  tabela text PRIMARY KEY,
  dias integer NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  batch_size integer,
  legal_hold boolean NOT NULL DEFAULT false
);
INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size) VALUES
  ('bitrix24_sync_logs', 365, true, 10000),
  ('audit_log', 1825, true, 5000);

CREATE SEQUENCE public.bitrix24_config_id_seq;
CREATE TABLE public.bitrix24_config (
  id integer DEFAULT nextval('public.bitrix24_config_id_seq') NOT NULL PRIMARY KEY,
  habilitado boolean,
  webhook_url text
);
CREATE TABLE public.bitrix24_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  tipo text NOT NULL,
  direcao text NOT NULL
);
CREATE FUNCTION public.audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN RAISE EXCEPTION 'append-only'; END
$f$;
CREATE TRIGGER trg_bitrix24_sync_logs_no_update BEFORE UPDATE ON public.bitrix24_sync_logs
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_append_only();
CREATE TRIGGER trg_bitrix24_sync_logs_no_delete BEFORE DELETE ON public.bitrix24_sync_logs
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_append_only();
CREATE POLICY "Admins can manage bitrix24_config" ON public.bitrix24_config
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "bitrix24_sync_logs_insert" ON public.bitrix24_sync_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
SQL
run_psql -q -f /tmp/view_pii.sql >/dev/null

# Sanidade do fixture: a view ANTES expoe as 3 colunas.
antes="$(run_psql -qAtc "SELECT count(*) FROM information_schema.columns
  WHERE table_schema='public' AND table_name='v_colaboradores_pii_projetada'
    AND column_name LIKE 'bitrix%'")"
[ "$antes" = "3" ] || { echo "FALHA: fixture com $antes colunas bitrix_* na view (esperado 3)" >&2; exit 1; }
echo "estado antes ok: 3 colunas bitrix_* na view, 2 tabelas, 1 linha de retencao"

# --- 2. A migration roda ---------------------------------------------------
run_psql -q -f /tmp/rm.sql >/dev/null
echo "migration aplicada"

# --- 3. O sidecar imprime apenas 'ok' --------------------------------------
sidecar="$(docker exec -i "$NAME" psql -X -U postgres -At -f /tmp/rm.verify.sql)"
nao_ok="$(printf '%s\n' "$sidecar" | grep -vx 'ok' | grep -v '^$' || true)"
[ -z "$nao_ok" ] || { echo "FALHA sidecar: $nao_ok" >&2; exit 1; }
qtd_ok="$(printf '%s\n' "$sidecar" | grep -cx 'ok')"
[ "$qtd_ok" -ge 9 ] || { echo "FALHA: sidecar com $qtd_ok assercoes ok (esperado >= 9)" >&2; exit 1; }
echo "sidecar ok: $qtd_ok assercoes"

# --- 4. Contratos que precisam continuar valendo ---------------------------
checa() {
  local rotulo="$1" esperado="$2" consulta="$3" obtido
  obtido="$(run_psql -qAtc "$consulta")"
  if [ "$obtido" != "$esperado" ]; then
    echo "FALHA [$rotulo]: obtido '$obtido', esperado '$esperado'" >&2
    exit 1
  fi
  echo "  ok $rotulo"
}
checa "view mantem o contrato do front" "cpf_proj|empresa_id|nome_completo|pis_proj|salario_proj|status" \
  "SELECT string_agg(esperado.col, '|') FROM (VALUES ('nome_completo'),('empresa_id'),('status'),
     ('cpf_proj'),('pis_proj'),('salario_proj')) AS esperado(col)
   JOIN information_schema.columns c ON c.table_schema='public'
     AND c.table_name='v_colaboradores_pii_projetada' AND c.column_name=esperado.col"
checa "view nao expoe mais bitrix_*" "0" \
  "SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
   AND table_name='v_colaboradores_pii_projetada' AND column_name LIKE 'bitrix%'"
checa "colaboradores mantem as 3 colunas bitrix_* (nada apagado)" "3" \
  "SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
   AND table_name='colaboradores' AND column_name LIKE 'bitrix%'"
checa "tabelas bitrix24_* preservadas" "2" \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'
   AND table_name IN ('bitrix24_config','bitrix24_sync_logs')"
checa "sequence preservada" "1" \
  "SELECT count(*) FROM information_schema.sequences WHERE sequence_schema='public'
   AND sequence_name='bitrix24_config_id_seq'"
checa "tabelas bitrix24_* marcadas como residuo morto" "2" \
  "SELECT count(*) FROM pg_description d JOIN pg_class c ON c.oid=d.objoid
   JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='public' AND d.objsubid=0
     AND c.relname IN ('bitrix24_config','bitrix24_sync_logs')
     AND d.description LIKE 'RESIDUO MORTO%'"
checa "retencao do log parada e em legal_hold, a outra intacta" "audit_log|true|false|1825,bitrix24_sync_logs|false|true|365" \
  "SELECT string_agg(tabela || '|' || ativo::text || '|' || legal_hold::text || '|' || dias::text, ',' ORDER BY tabela)
   FROM public.config_retencao"
checa "config_retencao preserva as 2 linhas" "2" "SELECT count(*) FROM public.config_retencao"
checa "linhas de colaboradores preservadas" "2" "SELECT count(*) FROM public.colaboradores"
checa "funcao do gatilho preservada" "1" \
  "SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='public' AND p.proname='audit_log_append_only'"
checa "policies do residuo preservadas" "3" \
  "SELECT count(*) FROM pg_policies WHERE schemaname='public'
   AND tablename IN ('bitrix24_config','bitrix24_sync_logs')"

# --- 5. Idempotencia -------------------------------------------------------
run_psql -q -f /tmp/rm.sql >/dev/null
depois="$(run_psql -qAtc "SELECT count(*) FROM information_schema.columns
  WHERE table_schema='public' AND table_name='v_colaboradores_pii_projetada'")"
[ "$depois" -gt 0 ] || { echo "FALHA: reaplicar a migration quebrou a view" >&2; exit 1; }
echo "idempotencia ok: reaplicada sem efeito ($depois colunas na view)"

echo "P1_REMOVE_RESIDUO_BITRIX24_OK"
