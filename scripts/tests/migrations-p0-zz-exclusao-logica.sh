#!/usr/bin/env bash
# Prova, em PostgreSQL descartavel, que excluir guarda a linha (e as cascatas) em
# registros_excluidos, que a restauracao traz tudo de volta e que exclusao em
# massa, TRUNCATE e alteracao da trilha sao barrados. Migration 20261226230000.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="$REPO_ROOT/supabase/migrations/20261226230000_exclusao_logica_com_trilha"
VOLTA="$REPO_ROOT/supabase/rollback/20261226230000_exclusao_logica_com_trilha_rollback"
IMAGE="${MIGTEST_IMAGE:-postgres:17-alpine@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24}"
NAME="dp-exclusao-logica-$$"
command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
trap 'docker rm -f -v "$NAME" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test "$IMAGE" >/dev/null
bash "$REPO_ROOT/scripts/tests/wait-for-postgres-container.sh" "$NAME"
docker cp "$BASE.sql" "$NAME":/tmp/m.sql
docker cp "$BASE.verify.sql" "$NAME":/tmp/v.sql
docker cp "$VOLTA.sql" "$NAME":/tmp/r.sql

SAIDA="$(docker exec -i "$NAME" psql -X -q -t -A -U postgres -v ON_ERROR_STOP=1 2>/dev/null <<'SQL'
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth; CREATE SCHEMA storage; GRANT USAGE ON SCHEMA auth,public TO anon,authenticated,service_role;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('t.uid',true),'')::uuid$$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('t.role',true),'')$$;
-- Mesmas colunas que a policy do cofre usa (name/owner): sem elas o desfazer para no
-- trecho de storage antes de terminar.
CREATE TABLE storage.objects(id int, bucket_id text, name text, owner uuid);
-- As tres funcoes que as policies do cofre chamam existem de verdade em producao; aqui
-- basta a forma para a policy ser aceita.
CREATE FUNCTION storage_path_empresa_id(p_name text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $fn$SELECT NULL::uuid$fn$;
CREATE FUNCTION user_can_manage_tenant_storage(p_uid uuid, p_empresa uuid) RETURNS boolean LANGUAGE sql STABLE AS $fn$SELECT true$fn$;
CREATE FUNCTION user_belongs_to_empresa(p_uid uuid, p_empresa uuid) RETURNS boolean LANGUAGE sql STABLE AS $fn$SELECT true$fn$; ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE POLICY documentos_delete_rh_admin ON storage.objects FOR DELETE TO authenticated USING (true);
CREATE POLICY pol_avatars_delete_owner ON storage.objects FOR DELETE TO authenticated USING (true);
CREATE TABLE empresas(id uuid primary key default gen_random_uuid(), nome text);
CREATE TABLE colaboradores(id uuid primary key default gen_random_uuid(), empresa_id uuid references empresas on delete cascade, nome_completo text, user_id uuid);
CREATE TABLE epis_fichas(id uuid primary key default gen_random_uuid(), empresa_id uuid, nome text, n int generated always as (length(nome)) stored, seq int generated always as identity);
CREATE TABLE epis_fichas_itens(id uuid primary key default gen_random_uuid(), ficha_id uuid references epis_fichas on delete cascade, colaborador_id uuid, descricao text);
CREATE TABLE user_roles(id uuid primary key default gen_random_uuid(), user_id uuid, role text);
CREATE TABLE user_mfa(id uuid primary key default gen_random_uuid(), secret text);
CREATE TABLE jornadas_horarios(id int, jornada_id int);
CREATE TABLE rate_limits(id int);
CREATE TABLE part(id int, d int) PARTITION BY RANGE(d); CREATE TABLE part_1 PARTITION OF part FOR VALUES FROM (0) TO (10);
CREATE FUNCTION is_admin(u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$SELECT exists(select 1 from public.user_roles where user_id=u and role='admin')$$;
CREATE FUNCTION pode_gerir_rh(e uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$SELECT exists(select 1 from public.user_roles where user_id=auth.uid() and role in('admin','rh'))$$;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
\i /tmp/m.sql
\i /tmp/m.sql
\i /tmp/v.sql
INSERT INTO empresas VALUES('00000000-0000-0000-0000-0000000000e1','E1');
INSERT INTO colaboradores VALUES('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000e1','Ana',null);
INSERT INTO user_roles(user_id,role) VALUES('00000000-0000-0000-0000-00000000000a','admin'),('00000000-0000-0000-0000-00000000000b','rh'),('00000000-0000-0000-0000-00000000000d','user');
INSERT INTO epis_fichas(id,empresa_id,nome) VALUES('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000e1','ficha'),('00000000-0000-0000-0000-0000000000f2','00000000-0000-0000-0000-0000000000e1','ficha2');
INSERT INTO epis_fichas_itens(ficha_id,colaborador_id,descricao) SELECT '00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000c1','item'||g FROM generate_series(1,3) g;
INSERT INTO jornadas_horarios VALUES(1,1),(2,1); INSERT INTO user_mfa(secret) VALUES('segredo'); INSERT INTO part VALUES(1,1);
CREATE FUNCTION espera_erro(q text, trecho text) RETURNS text LANGUAGE plpgsql AS $$BEGIN EXECUTE q; RETURN 'FALHOU sem erro: '||q; EXCEPTION WHEN OTHERS THEN RETURN CASE WHEN SQLERRM LIKE '%'||trecho||'%' THEN 'ok barrado' ELSE 'FALHOU outro erro: '||SQLERRM END; END$$;
SET t.role='authenticated'; SET ROLE authenticated; SET t.uid='00000000-0000-0000-0000-00000000000b';
SELECT espera_erro('DELETE FROM epis_fichas','massa');
SELECT espera_erro('DELETE FROM colaboradores','desligamento');
SELECT espera_erro('SELECT * FROM registros_excluidos','permission denied');
DELETE FROM epis_fichas WHERE id='00000000-0000-0000-0000-0000000000f1';
DELETE FROM jornadas_horarios WHERE jornada_id=1;
DELETE FROM user_mfa; DELETE FROM part; DELETE FROM user_roles WHERE role='user';
SELECT CASE WHEN count(*)=4 AND count(*) FILTER (WHERE em_cascata)=3 THEN 'ok lista' ELSE 'FALHOU lista' END FROM listar_registros_excluidos('00000000-0000-0000-0000-0000000000e1');
SELECT CASE WHEN count(*)=0 THEN 'ok sumiu com cascata' ELSE 'FALHOU' END FROM epis_fichas_itens;
SELECT CASE WHEN n=4 THEN 'ok restaurou com os filhos' ELSE 'FALHOU restaurou '||n END FROM restaurar_registro_excluido((SELECT id FROM listar_registros_excluidos('00000000-0000-0000-0000-0000000000e1') WHERE tabela='epis_fichas')) n;
SELECT CASE WHEN count(*)=3 THEN 'ok filhos voltaram' ELSE 'FALHOU' END FROM epis_fichas_itens;
RESET ROLE;
SELECT id AS rid FROM registros_excluidos WHERE tabela='user_roles' \gset
SELECT CASE WHEN dados ? 'id' AND dados::text NOT LIKE '%segredo%' THEN 'ok segredo omitido' ELSE 'FALHOU' END FROM registros_excluidos WHERE tabela='user_mfa';
SET ROLE authenticated;
SELECT espera_erro('SELECT restaurar_registro_excluido('||:rid||')','sem permiss');
SET t.uid='00000000-0000-0000-0000-00000000000a';
SELECT CASE WHEN n=1 THEN 'ok admin restaura papel' ELSE 'FALHOU' END FROM restaurar_registro_excluido(:rid) n;
SELECT espera_erro('SELECT restaurar_registro_excluido('||:rid||')','já foi restaurado');
SET t.uid='00000000-0000-0000-0000-00000000000d';
SELECT espera_erro('SELECT * FROM listar_registros_excluidos(''00000000-0000-0000-0000-0000000000e1'')','Sem permiss');
RESET ROLE;
SELECT espera_erro('DELETE FROM registros_excluidos','não pode ser alterada');
SELECT espera_erro('TRUNCATE epis_fichas CASCADE','TRUNCATE');
SELECT espera_erro('UPDATE registros_excluidos SET dados=''{}''','não pode ser alterada');
SELECT CASE WHEN string_agg(policyname,',')='pol_avatars_delete_owner' THEN 'ok cofre' ELSE 'FALHOU cofre' END FROM pg_policies WHERE schemaname='storage';
SQL
)"
printf '%s\n' "$SAIDA"
if printf '%s\n' "$SAIDA" | grep -q 'FALHOU'; then exit 1; fi
[ "$(printf '%s\n' "$SAIDA" | grep -c '^ok')" -eq 19 ] || { echo "asserções faltando" >&2; exit 1; }
# Desfazer: precisa rodar inteiro depois da migration. Ele falhava em producao porque os
# dois gatilhos da propria trilha (registros_excluidos_imutavel e _sem_truncate) seguiam
# presos a public.registros_excluidos quando o DROP FUNCTION pedia para sair.
VOLTA_SAIDA="$(docker exec -i "$NAME" psql -X -q -t -A -U postgres -v ON_ERROR_STOP=1 <<'SQL'
\i /tmp/r.sql
SELECT CASE WHEN to_regclass('public.registros_excluidos') IS NOT NULL THEN 'ok trilha preservada' ELSE 'FALHOU trilha sumiu' END;
-- Nenhuma linha da trilha pode sumir no desfazer: as 9 gravadas pelo teste seguem la.
SELECT CASE WHEN count(*)=9 THEN 'ok trilha intacta' ELSE 'FALHOU linhas '||count(*) END FROM registros_excluidos;
SELECT CASE WHEN count(*)=0 THEN 'ok gatilhos da trilha fora' ELSE 'FALHOU gatilhos '||count(*) END FROM pg_trigger WHERE tgrelid='public.registros_excluidos'::regclass AND NOT tgisinternal;
SELECT CASE WHEN count(*)=0 THEN 'ok sem funcao de trilha' ELSE 'FALHOU funcoes '||count(*) END FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('arquivar_registro_excluido','barrar_exclusao_em_massa','barrar_truncate','barrar_exclusao_cadastro_principal','restaurar_registro_excluido','listar_registros_excluidos','registros_excluidos_imutavel','aplicar_trilha_exclusao');
SELECT CASE WHEN count(*)=0 THEN 'ok nenhum zz_ restante' ELSE 'FALHOU zz restantes '||count(*) END FROM pg_trigger WHERE tgname LIKE 'zz_exclusao_logica%' AND NOT tgisinternal;
-- As 7 policies de DELETE do cofre voltam e a preservada (pol_avatars_delete_owner) continua.
SELECT CASE WHEN count(*)=8 AND count(*) FILTER (WHERE policyname='pol_avatars_delete_owner')=1
            THEN 'ok cofre restaurado' ELSE 'FALHOU cofre '||count(*) END FROM pg_policies WHERE schemaname='storage';
SQL
)"
printf '%s\n' "$VOLTA_SAIDA"
if printf '%s\n' "$VOLTA_SAIDA" | grep -q 'FALHOU'; then exit 1; fi
if printf '%s\n' "$VOLTA_SAIDA" | grep -qi 'ERROR'; then echo "desfazer falhou" >&2; exit 1; fi

echo "OK: exclusao logica com trilha"
