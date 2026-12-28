#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, a trava por papel da migration
# 20261225200000: cada nivel (rh, proprio_rh, pessoas, proprio, proprio_pendente,
# aberto) libera so quem deve.
#
# A lista de tabelas sai da propria migration, com a mesma policy "basta ser da
# empresa" que existe em producao, para o sidecar rodar sobre todas.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="$REPO_ROOT/supabase/migrations/20261225200000_acesso_por_papel_tabelas_abertas"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-acesso-papel-$$"

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
cleanup() { [ "${MIGTEST_KEEP:-0}" = "1" ] || docker rm -f -v "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
run_psql() { docker exec -i "$NAME" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

TABELAS="$(sed -nE "s/^ +\('([a-z0-9_]+)'(, '[a-z_]+'){4}\),?$/('\1')/p" "$BASE.sql" | paste -sd, -)"
TOTAL="$(grep -o "('" <<<"$TABELAS" | wc -l)"
[ "$TOTAL" -gt 100 ] || { echo "lista de tabelas nao extraida ($TOTAL)" >&2; exit 1; }

EMPRESA='00000000-0000-4000-8000-0000000000a1'
OUTRA='00000000-0000-4000-8000-0000000000b1'
ADMIN='00000000-0000-4000-8000-000000000001'
RH='00000000-0000-4000-8000-000000000002'
GESTOR='00000000-0000-4000-8000-000000000003'
COMUM='00000000-0000-4000-8000-000000000004'
RH_OUTRA='00000000-0000-4000-8000-000000000005'
EU='00000000-0000-4000-8000-0000000000c1'
COLEGA='00000000-0000-4000-8000-0000000000c2'

echo "Starting disposable $IMAGE database: $NAME ($TOTAL tabelas)"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"

run_psql -q <<SQL
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS \$\$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
\$\$;
GRANT USAGE ON SCHEMA auth TO authenticated;
CREATE TYPE public.app_role AS ENUM ('admin','rh','gestor','user');
CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE TABLE public.user_empresas (user_id uuid, empresa_id uuid);
CREATE TABLE public.colaboradores (id uuid PRIMARY KEY, user_id uuid);
CREATE TABLE public.permissions (role public.app_role, resource text, action text, allowed boolean);
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS \$\$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = _role) \$\$;
CREATE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS \$\$
  SELECT has_role(_user_id, 'admin') \$\$;
CREATE FUNCTION public.sou_o_colaborador(_colaborador_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS \$\$
  SELECT EXISTS (SELECT 1 FROM colaboradores WHERE id = _colaborador_id AND user_id = auth.uid()) \$\$;
CREATE FUNCTION public.minhas_empresas() RETURNS SETOF uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS \$\$
  SELECT empresa_id FROM user_empresas WHERE user_id = auth.uid() \$\$;
CREATE FUNCTION public.pode_gerir_rh(_empresa_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS \$\$
  SELECT has_role(auth.uid(), 'rh') AND _empresa_id IN (SELECT minhas_empresas()) \$\$;
CREATE TABLE public.provisao_auditoria (id serial, empresa_id uuid);
ALTER TABLE public.provisao_auditoria ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auditoria de provisao para perfis internos" ON public.provisao_auditoria FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()) OR ((public.has_role(auth.uid(), 'rh') OR public.has_role(auth.uid(), 'gestor')) AND empresa_id IN (SELECT public.minhas_empresas())));
INSERT INTO public.provisao_auditoria (empresa_id) VALUES ('$EMPRESA');

DO \$\$
DECLARE t text;
BEGIN
  FOR t IN SELECT * FROM (VALUES $TABELAS) v(x) LOOP
    EXECUTE format('CREATE TABLE public.%I (id serial, empresa_id uuid, colaborador_id uuid, status text DEFAULT ''pendente'')', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY empresa ON public.%I TO authenticated USING (empresa_id IN (SELECT public.minhas_empresas())) WITH CHECK (empresa_id IN (SELECT public.minhas_empresas()))', t);
    EXECUTE format('INSERT INTO public.%I (empresa_id, colaborador_id) VALUES (''$EMPRESA'', ''$EU''), (''$EMPRESA'', ''$COLEGA'')', t);
  END LOOP;
END \$\$;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

INSERT INTO public.colaboradores VALUES ('$EU','$COMUM'), ('$COLEGA',NULL);
INSERT INTO public.user_roles VALUES ('$ADMIN','admin'),('$RH','rh'),('$GESTOR','gestor'),('$COMUM','user'),('$RH_OUTRA','rh');
INSERT INTO public.user_empresas VALUES ('$ADMIN','$EMPRESA'),('$RH','$EMPRESA'),('$GESTOR','$EMPRESA'),('$COMUM','$EMPRESA'),('$RH_OUTRA','$OUTRA');
INSERT INTO public.permissions VALUES ('user','folha','read',true),('user','admissoes','read',true),('rh','folha','read',true);
SQL

# como <usuario> <sql>: roda como authenticated; devolve a saida ou NEGADO.
# Tudo em transacao desfeita, para um caso nao mudar o seguinte.
como() {
  local saida
  if saida="$(run_psql -qAt 2>&1 <<<"BEGIN; SET LOCAL ROLE authenticated; SET LOCAL \"request.jwt.claim.sub\"='$1'; $2; ROLLBACK;")"; then
    echo "$saida"
  elif [[ "$saida" == *'row-level security'* ]]; then
    echo NEGADO
  else
    echo "ERRO: $saida"
  fi
}
confere() { # descricao esperado obtido
  [ "$2" = "$3" ] || { echo "FALHOU: $1 (esperado $2, obtido $3)" >&2; exit 1; }
  echo "ok: $1"
}
ler() { como "$1" "SELECT count(*) FROM public.$2"; }
apagar() { como "$1" "WITH d AS (DELETE FROM public.$2 RETURNING 1) SELECT count(*) FROM d"; }
alterar() { como "$1" "WITH d AS (UPDATE public.$2 SET status='aprovado' RETURNING 1) SELECT count(*) FROM d"; }
incluir() { como "$1" "WITH d AS (INSERT INTO public.$2 (empresa_id, colaborador_id, status) VALUES ('$EMPRESA', $3, '$4') RETURNING 1) SELECT count(*) FROM d"; }

confere 'antes: a policy confere so a empresa (leitura)' 2 "$(ler "$COMUM" certificados_digitais)"
confere 'antes: a policy confere so a empresa (exclusao)' 2 "$(apagar "$COMUM" pensoes)"

confere 'antes: gestor lia a auditoria de provisao' 1 "$(ler "$GESTOR" provisao_auditoria)"

docker cp "$BASE.sql" "$NAME":/tmp/m.sql
docker cp "$BASE.verify.sql" "$NAME":/tmp/v.sql
confere 'sidecar reprova antes da migration' 'FALHOU: trava por papel ausente, incompleta ou com regra errada' "$(run_psql -qAt -f /tmp/v.sql)"
run_psql -q -1 -f /tmp/m.sql >/dev/null 2>&1
run_psql -q -1 -f /tmp/m.sql >/dev/null 2>&1 # reaplicar nao pode quebrar
confere 'sidecar aprova depois (e a migration reaplica)' ok "$(run_psql -qAt -f /tmp/v.sql)"

confere 'auditoria de provisao: RH le, gestor e RH de outra empresa nao' '1 0 0' "$(ler "$RH" provisao_auditoria) $(ler "$GESTOR" provisao_auditoria) $(ler "$RH_OUTRA" provisao_auditoria)"
confere 'rh: comum nao le certificado' 0 "$(ler "$COMUM" certificados_digitais)"
confere 'rh: gestor nao le certificado' 0 "$(ler "$GESTOR" certificados_digitais)"
confere 'rh: RH le certificado' 2 "$(ler "$RH" certificados_digitais)"
confere 'rh: admin apaga CNAB' 2 "$(apagar "$ADMIN" cnab_configuracoes)"
confere 'rh: RH de outra empresa continua sem ver' 0 "$(ler "$RH_OUTRA" certificados_digitais)"
confere 'rescisao: gestor nao le' 0 "$(ler "$GESTOR" verbas_rescisorias)"
confere 'rescisao: gestor nao altera' 0 "$(alterar "$GESTOR" verbas_rescisorias)"
confere 'rh: gestor nao le candidatos' 0 "$(ler "$GESTOR" candidatos)"
confere 'pessoas: comum nao le vagas' 0 "$(ler "$COMUM" vagas)"
confere 'pessoas: gestor altera vagas' 2 "$(alterar "$GESTOR" vagas)"
confere 'proprio_rh: gestor nao le atestado nem ferias' '0 0' "$(ler "$GESTOR" faltas) $(ler "$GESTOR" ferias)"
confere 'proprio_rh: gestor nao le historico de cargo e salario' 0 "$(ler "$GESTOR" historico_cargo)"
confere 'proprio_rh: RH le' 2 "$(ler "$RH" faltas)"
confere 'proprio_rh: comum le so o proprio' 1 "$(ler "$COMUM" faltas)"
confere 'proprio_rh: comum envia o proprio documento' 1 "$(incluir "$COMUM" documentos "'$EU'" pendente)"
confere 'proprio_rh: comum nao envia documento de colega' NEGADO "$(incluir "$COMUM" documentos "'$COLEGA'" pendente)"
confere 'proprio_rh_ou_geral: beneficio sem pessoa e de todos' 1 "$(incluir "$RH" beneficios NULL ativo)"
confere 'proprio_rh: comum le so a propria pensao' 1 "$(ler "$COMUM" pensoes)"
confere 'proprio: comum nao altera nem a propria' 0 "$(alterar "$COMUM" pensoes)"
confere 'proprio: comum nao apaga' 0 "$(apagar "$COMUM" pensoes)"
confere 'proprio: comum nao inclui' NEGADO "$(incluir "$COMUM" pensoes "'$EU'" pendente)"
confere 'pedido: comum abre o proprio pendente' 1 "$(incluir "$COMUM" despesas "'$EU'" pendente)"
confere 'pedido: comum nao abre ja aprovado' NEGADO "$(incluir "$COMUM" despesas "'$EU'" aprovado)"
confere 'pedido: comum nao abre para colega' NEGADO "$(incluir "$COMUM" despesas "'$COLEGA'" pendente)"
confere 'pedido: comum nao aprova' NEGADO "$(alterar "$COMUM" despesas)"
confere 'pedido: comum anexa o comprovante no proprio pendente' 1 "$(como "$COMUM" "WITH d AS (UPDATE public.despesas SET empresa_id=empresa_id RETURNING 1) SELECT count(*) FROM d")"
confere 'pedido: gestor aprova' 2 "$(alterar "$GESTOR" despesas)"
confere 'assinatura: comum assina o proprio' 1 "$(incluir "$COMUM" documentos_assinatura "'$EU'" assinado)"
confere 'pesquisa: resposta anonima volta para quem enviou' 1 "$(incluir "$COMUM" pesquisas_respostas NULL pendente)"
confere 'pesquisa: comum nao le resposta de colega' 1 "$(ler "$COMUM" pesquisas_respostas)"
confere 'cadastro: comum le cargos' 2 "$(ler "$COMUM" cargos)"
confere 'cadastro: comum nao altera cargos' 0 "$(alterar "$COMUM" cargos)"
confere 'cadastro: gestor altera escalas' 2 "$(alterar "$GESTOR" escalas)"
confere 'matriz: so o papel comum perde folha' 'rh' "$(run_psql -qAt -c "SELECT string_agg(role::text, ',') FROM public.permissions WHERE allowed")"

run_psql -q -c 'DROP POLICY acesso_por_papel_delete ON public.pdis' >/dev/null
confere 'sidecar pega uma policy faltando' 'FALHOU: trava por papel ausente, incompleta ou com regra errada' "$(run_psql -qAt -f /tmp/v.sql)"

echo "P0_ACESSO_POR_PAPEL_OK: $TOTAL tabelas com trava por papel."
