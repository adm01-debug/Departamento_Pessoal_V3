-- Escrita por papel: fecha a escrita de RH aberta a qualquer membro do tenant.
--
-- Estado vivo lido em pg_policies (12/11/2026, canônico frjbfeamybqsejlvmqbl):
--   * comunicados / convenios / seguros_vida / departamentos: uma policy FOR ALL
--     só com `empresa_id IN (get_user_empresas(auth.uid()))` — qualquer
--     colaborador (estagiário incluído) cria, edita e apaga.
--   * pensoes: idem, via colaborador_id -> colaboradores.empresa_id.
--   * premiacoes_campanhas: predicado tautológico
--     (`premiacoes_campanhas.empresa_id = premiacoes_campanhas.empresa_id`),
--     role public: qualquer usuário com profile lê/grava campanhas de TODAS
--     as empresas.
--   * registros_ponto: registros_ponto_write deixa o colaborador gravar o
--     próprio ponto (correto), mas sem travar aprovado/aprovado_por/aprovado_em
--     — ele mesmo se aprova.
--   * cnab_remessas: cnab_remessas_tenant_read expõe o arquivo bancário da
--     folha a qualquer membro do tenant.
--   * canal_etica: canal_etica_rh_manage (FOR ALL) deixa o RH apagar denúncia.
--
-- Leitura (SELECT) das 5 primeiras tabelas fica idêntica. Escrita passa a
-- exigir public.pode_gerir_rh(empresa_id), que já inclui is_admin()
-- (pode_gerir_rh_para: `is_admin(_user_id) OR (vínculo AND has_role rh)`).
-- Idempotente: DROP POLICY IF EXISTS + CREATE POLICY / CREATE OR REPLACE.
--
-- BANCO RECONSTRUIDO DO ZERO: as linhas marcadas `-- legada (so em banco
-- reconstruido)` dropam 17 policies que existem APENAS num banco montado pelo
-- replay das migrations deste repo. Cada uma e criada por uma migration
-- anterior a esta (origem anotada na propria linha) e NENHUMA existe no
-- canonico -- medido em pg_policies (09/12/2026): la as 17 ja nao estao.
--
-- PRE-CONDICAO DAS 17 (bloco abaixo, antes de qualquer DDL): `DROP POLICY IF
-- EXISTS` e cego -- apaga o que achar com aquele nome, qualquer que seja o
-- predicado. Medido por cmd, das 17: 1 e SELECT puro
-- (cnab_remessas_tenant_select) e 10 sao FOR ALL (leitura inclusa), uma delas
-- ja corretamente escopada por pode_gerir_rh (canal_etica_rh_only) -- ou seja,
-- 11 dos 17 DROPs podem remover LEITURA viva. Se um desses nomes reaparecer
-- no canonico com outro predicado, ou reaparecer sozinho, dropar as cegas
-- apagaria acesso vivo em silencio. Por isso cada DROP vem emparelhado com
-- uma assercao de ESTADO, nao de nome:
--   (a) nome presente com (cmd, roles, permissive, USING, WITH CHECK) != ao
--       predicado legado medido -> RAISE EXCEPTION (aborta, humano revisa);
--   (b) subconjunto proprio nao vazio das 17 presente -> RAISE EXCEPTION.
--       Um banco reconstruido tem as 17 juntas; o canonico tem 0. Qualquer
--       numero entre 1 e 16 nao e o legado inteiro: e drift, e drift aborta.
--   (c) nenhuma das 17 presente -> no-op silencioso (e o caso do canonico).
-- Os predicados esperados de (a) foram medidos nome por nome em pg_policies
-- no banco reconstruido pelo replay (shadow_full), nao transcritos do SQL de
-- origem: sao a saida de pg_get_expr, ja normalizada.
-- A pos-condicao no fim do arquivo fica INTACTA: se sobrar qualquer policy de
-- escrita sem helper de papel, ela continua abortando o lote inteiro.

-- ---------------------------------------------------------------------------
-- Pre-condicao das 17 policies legadas dropadas mais abaixo.
DO $precondicao_legadas$
DECLARE
  _total           int;
  _presentes       int;
  _divergentes     text;
  _presentes_lista text;
BEGIN
  WITH esperado(tablename, policyname, cmd, roles, qual, with_check, permissive) AS (
    VALUES
      ('canal_etica', 'canal_etica_rh_only', 'ALL', '{authenticated}', 'pode_gerir_rh(empresa_id)', 'pode_gerir_rh(empresa_id)', 'PERMISSIVE'),
      ('canal_etica', 'canal_etica_tenant', 'ALL', '{authenticated}', 'rls_tenant_or_admin(empresa_id)', 'rls_tenant_or_admin(empresa_id)', 'PERMISSIVE'),
      ('cnab_remessas', 'cnab_remessas_tenant_delete', 'DELETE', '{authenticated}', '(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))', NULL, 'PERMISSIVE'),
      ('cnab_remessas', 'cnab_remessas_tenant_insert', 'INSERT', '{authenticated}', NULL, '(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))', 'PERMISSIVE'),
      ('cnab_remessas', 'cnab_remessas_tenant_select', 'SELECT', '{authenticated}', '(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))', NULL, 'PERMISSIVE'),
      ('cnab_remessas', 'cnab_remessas_tenant_update', 'UPDATE', '{authenticated}', '(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))', '(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))', 'PERMISSIVE'),
      ('comunicados', 'comunicados_tenant', 'ALL', '{authenticated}', 'rls_tenant_or_admin(empresa_id)', 'rls_tenant_or_admin(empresa_id)', 'PERMISSIVE'),
      ('departamentos', 'departamentos_tenant', 'ALL', '{authenticated}', 'rls_tenant_or_admin(empresa_id)', 'rls_tenant_or_admin(empresa_id)', 'PERMISSIVE'),
      ('departamentos', 'departamentos_tenant_all', 'ALL', '{authenticated}', '(empresa_id = get_auth_empresa_id())', '(empresa_id = get_auth_empresa_id())', 'PERMISSIVE'),
      ('departamentos', 'depto_all', 'ALL', '{public}', '((empresa_id = user_empresa_id()) AND ((auth.jwt() ->> ''role''::text) = ANY (ARRAY[''admin''::text, ''rh''::text])))', NULL, 'PERMISSIVE'),
      ('pensoes', 'pensoes_delete', 'DELETE', '{public}', '(auth.uid() IS NOT NULL)', NULL, 'PERMISSIVE'),
      ('pensoes', 'pensoes_insert', 'INSERT', '{public}', NULL, '(auth.uid() IS NOT NULL)', 'PERMISSIVE'),
      ('pensoes', 'pensoes_tenant', 'ALL', '{authenticated}', 'rls_tenant_or_admin(empresa_id)', 'rls_tenant_or_admin(empresa_id)', 'PERMISSIVE'),
      ('pensoes', 'pensoes_tenant_all', 'ALL', '{authenticated}', '(empresa_id = get_auth_empresa_id())', '(empresa_id = get_auth_empresa_id())', 'PERMISSIVE'),
      ('pensoes', 'pensoes_update', 'UPDATE', '{public}', '(auth.uid() IS NOT NULL)', NULL, 'PERMISSIVE'),
      ('premiacoes_campanhas', 'premiacoes_campanhas_tenant', 'ALL', '{authenticated}', 'rls_tenant_or_admin(empresa_id)', 'rls_tenant_or_admin(empresa_id)', 'PERMISSIVE'),
      ('seguros_vida', 'seguros_vida_tenant', 'ALL', '{authenticated}', 'rls_tenant_or_admin(empresa_id)', 'rls_tenant_or_admin(empresa_id)', 'PERMISSIVE')
  ),
  confronto AS (
    SELECT e.tablename, e.policyname,
           (p.policyname IS NOT NULL) AS existe,
           p.cmd AS cmd_vivo, p.roles::text AS roles_vivo,
           p.qual AS qual_vivo, p.with_check AS check_vivo,
           p.permissive AS permissive_vivo,
           e.cmd AS cmd_legado, e.roles AS roles_legado,
           e.qual AS qual_legado, e.with_check AS check_legado,
           e.permissive AS permissive_legado
    FROM esperado e
    LEFT JOIN pg_policies p
           ON p.schemaname = 'public'
          AND p.tablename  = e.tablename
          AND p.policyname = e.policyname
  )
  SELECT count(*),
         count(*) FILTER (WHERE existe),
         string_agg(
           format('%s.%s: vivo [cmd=%s roles=%s permissive=%s using=%s check=%s] != legado [cmd=%s roles=%s permissive=%s using=%s check=%s]',
                  tablename, policyname,
                  cmd_vivo, roles_vivo, permissive_vivo, coalesce(qual_vivo, '<nulo>'), coalesce(check_vivo, '<nulo>'),
                  cmd_legado, roles_legado, permissive_legado, coalesce(qual_legado, '<nulo>'), coalesce(check_legado, '<nulo>')),
           '; ')
           FILTER (WHERE existe
                   AND (cmd_vivo        IS DISTINCT FROM cmd_legado
                     OR roles_vivo      IS DISTINCT FROM roles_legado
                     OR permissive_vivo IS DISTINCT FROM permissive_legado
                     OR qual_vivo       IS DISTINCT FROM qual_legado
                     OR check_vivo      IS DISTINCT FROM check_legado)),
         string_agg(tablename || '.' || policyname, ', ') FILTER (WHERE existe)
    INTO _total, _presentes, _divergentes, _presentes_lista
    FROM confronto;

  IF _divergentes IS NOT NULL THEN
    RAISE EXCEPTION 'rls_escrita_por_papel: policy legada presente com predicado diferente do legado medido, nao vou dropar as cegas: %', _divergentes
      USING HINT = 'Confira a mao se esse predicado e acesso vivo antes de remover o nome da lista de DROPs.';
  END IF;

  IF _presentes <> 0 AND _presentes <> _total THEN
    RAISE EXCEPTION 'rls_escrita_por_papel: estado parcial das policies legadas: % de % presentes (%)', _presentes, _total, _presentes_lista
      USING HINT = 'Banco reconstruido pelo replay tem as 17 juntas; canonico tem 0. Um subconjunto e drift: apagar em silencio nao, humano decide.';
  END IF;
END;
$precondicao_legadas$;

-- ---------------------------------------------------------------------------
-- comunicados
DROP POLICY IF EXISTS empresa_comunicados ON public.comunicados;
DROP POLICY IF EXISTS comunicados_tenant ON public.comunicados;  -- legada (so em banco reconstruido): 20260719240000
DROP POLICY IF EXISTS comunicados_tenant_select ON public.comunicados;
DROP POLICY IF EXISTS comunicados_rh_insert ON public.comunicados;
DROP POLICY IF EXISTS comunicados_rh_update ON public.comunicados;
DROP POLICY IF EXISTS comunicados_rh_delete ON public.comunicados;
CREATE POLICY comunicados_tenant_select ON public.comunicados
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY comunicados_rh_insert ON public.comunicados
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY comunicados_rh_update ON public.comunicados
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY comunicados_rh_delete ON public.comunicados
  FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id));

-- ---------------------------------------------------------------------------
-- convenios
DROP POLICY IF EXISTS tenant_convenios ON public.convenios;
DROP POLICY IF EXISTS convenios_tenant_select ON public.convenios;
DROP POLICY IF EXISTS convenios_rh_insert ON public.convenios;
DROP POLICY IF EXISTS convenios_rh_update ON public.convenios;
DROP POLICY IF EXISTS convenios_rh_delete ON public.convenios;
CREATE POLICY convenios_tenant_select ON public.convenios
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY convenios_rh_insert ON public.convenios
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY convenios_rh_update ON public.convenios
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY convenios_rh_delete ON public.convenios
  FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id));

-- ---------------------------------------------------------------------------
-- seguros_vida
DROP POLICY IF EXISTS tenant_seguros_vida ON public.seguros_vida;
DROP POLICY IF EXISTS seguros_vida_tenant ON public.seguros_vida;  -- legada (so em banco reconstruido): 20260719240000
DROP POLICY IF EXISTS seguros_vida_tenant_select ON public.seguros_vida;
DROP POLICY IF EXISTS seguros_vida_rh_insert ON public.seguros_vida;
DROP POLICY IF EXISTS seguros_vida_rh_update ON public.seguros_vida;
DROP POLICY IF EXISTS seguros_vida_rh_delete ON public.seguros_vida;
CREATE POLICY seguros_vida_tenant_select ON public.seguros_vida
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY seguros_vida_rh_insert ON public.seguros_vida
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY seguros_vida_rh_update ON public.seguros_vida
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY seguros_vida_rh_delete ON public.seguros_vida
  FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id));

-- ---------------------------------------------------------------------------
-- departamentos (sincronizar-bitrix grava com service_role: não passa por RLS)
DROP POLICY IF EXISTS tenant_departamentos ON public.departamentos;
DROP POLICY IF EXISTS departamentos_tenant ON public.departamentos;  -- legada (so em banco reconstruido): 20260719100000
DROP POLICY IF EXISTS departamentos_tenant_all ON public.departamentos;  -- legada (so em banco reconstruido): 20260811000000
DROP POLICY IF EXISTS depto_all ON public.departamentos;  -- legada (so em banco reconstruido): 006_rls_policies.sql
DROP POLICY IF EXISTS departamentos_tenant_select ON public.departamentos;
DROP POLICY IF EXISTS departamentos_rh_insert ON public.departamentos;
DROP POLICY IF EXISTS departamentos_rh_update ON public.departamentos;
DROP POLICY IF EXISTS departamentos_rh_delete ON public.departamentos;
CREATE POLICY departamentos_tenant_select ON public.departamentos
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));
CREATE POLICY departamentos_rh_insert ON public.departamentos
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY departamentos_rh_update ON public.departamentos
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY departamentos_rh_delete ON public.departamentos
  FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id));

-- ---------------------------------------------------------------------------
-- pensoes: sem empresa_id confiável em produção — tenant pelo colaborador.
DROP POLICY IF EXISTS tenant_pensoes ON public.pensoes;
DROP POLICY IF EXISTS pensoes_tenant ON public.pensoes;  -- legada (so em banco reconstruido): 20260719240000
DROP POLICY IF EXISTS pensoes_tenant_all ON public.pensoes;  -- legada (so em banco reconstruido): 20260813000000
DROP POLICY IF EXISTS pensoes_insert ON public.pensoes;  -- legada (so em banco reconstruido): 20251228131625
DROP POLICY IF EXISTS pensoes_update ON public.pensoes;  -- legada (so em banco reconstruido): 20251228131625
DROP POLICY IF EXISTS pensoes_delete ON public.pensoes;  -- legada (so em banco reconstruido): 20251228131625
DROP POLICY IF EXISTS pensoes_tenant_select ON public.pensoes;
DROP POLICY IF EXISTS pensoes_rh_insert ON public.pensoes;
DROP POLICY IF EXISTS pensoes_rh_update ON public.pensoes;
DROP POLICY IF EXISTS pensoes_rh_delete ON public.pensoes;
CREATE POLICY pensoes_tenant_select ON public.pensoes
  FOR SELECT TO authenticated
  USING (colaborador_id IN (
    SELECT c.id FROM public.colaboradores c
    WHERE c.empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
  ));
CREATE POLICY pensoes_rh_insert ON public.pensoes
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.colaboradores c
    WHERE c.id = pensoes.colaborador_id AND public.pode_gerir_rh(c.empresa_id)
  ));
CREATE POLICY pensoes_rh_update ON public.pensoes
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.colaboradores c
    WHERE c.id = pensoes.colaborador_id AND public.pode_gerir_rh(c.empresa_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.colaboradores c
    WHERE c.id = pensoes.colaborador_id AND public.pode_gerir_rh(c.empresa_id)
  ));
CREATE POLICY pensoes_rh_delete ON public.pensoes
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.colaboradores c
    WHERE c.id = pensoes.colaborador_id AND public.pode_gerir_rh(c.empresa_id)
  ));

-- ---------------------------------------------------------------------------
-- premiacoes_campanhas: troca a tautologia por escopo de tenant.
DROP POLICY IF EXISTS "Users can manage their own company campaigns" ON public.premiacoes_campanhas;
DROP POLICY IF EXISTS "Users can view their own company campaigns" ON public.premiacoes_campanhas;
DROP POLICY IF EXISTS premiacoes_campanhas_tenant ON public.premiacoes_campanhas;  -- legada (so em banco reconstruido): 20260719240000
DROP POLICY IF EXISTS premiacoes_campanhas_tenant_select ON public.premiacoes_campanhas;
DROP POLICY IF EXISTS premiacoes_campanhas_rh_manage ON public.premiacoes_campanhas;
CREATE POLICY premiacoes_campanhas_tenant_select ON public.premiacoes_campanhas
  FOR SELECT TO authenticated
  USING (public.pertence_a_empresa(empresa_id));
CREATE POLICY premiacoes_campanhas_rh_manage ON public.premiacoes_campanhas
  FOR ALL TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));

-- ---------------------------------------------------------------------------
-- registros_ponto: o colaborador continua batendo/ajustando o próprio ponto
-- (registros_ponto_write intacta), mas só quem pode_gerir_pessoas
-- (admin/RH/gestor, como hoje na tela de aprovação) aprova, e dia já aprovado
-- só eles alteram. Caminhos de sistema (service_role, postgres, funções
-- SECURITY DEFINER) não são afetados.
CREATE OR REPLACE FUNCTION public.bloquear_aprovacao_ponto_sem_rh()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF public.pode_gerir_pessoas(NEW.empresa_id) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.aprovado, false) OR NEW.aprovado_por IS NOT NULL OR NEW.aprovado_em IS NOT NULL THEN
      RAISE EXCEPTION 'Somente RH/admin pode aprovar registro de ponto'
        USING ERRCODE = '42501';
    END IF;
  ELSIF COALESCE(OLD.aprovado, false)
        AND (to_jsonb(NEW) - '{updated_at,version,hash_digital}'::text[])
            IS DISTINCT FROM (to_jsonb(OLD) - '{updated_at,version,hash_digital}'::text[]) THEN
    RAISE EXCEPTION 'registro aprovado: só RH/gestor altera'
      USING ERRCODE = '42501';
  ELSIF NEW.aprovado IS DISTINCT FROM OLD.aprovado
        OR NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
        OR NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em THEN
    RAISE EXCEPTION 'Somente RH/admin pode aprovar registro de ponto'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_bloquear_aprovacao_ponto_sem_rh ON public.registros_ponto;
CREATE TRIGGER tr_bloquear_aprovacao_ponto_sem_rh
  BEFORE INSERT OR UPDATE ON public.registros_ponto
  FOR EACH ROW EXECUTE FUNCTION public.bloquear_aprovacao_ponto_sem_rh();

-- ---------------------------------------------------------------------------
-- cnab_remessas: leitura do arquivo bancário só para RH/admin.
DROP POLICY IF EXISTS cnab_remessas_tenant_read ON public.cnab_remessas;
DROP POLICY IF EXISTS cnab_remessas_tenant_select ON public.cnab_remessas;  -- legada (so em banco reconstruido): 20260728213849
DROP POLICY IF EXISTS cnab_remessas_tenant_insert ON public.cnab_remessas;  -- legada (so em banco reconstruido): 20260728213849
DROP POLICY IF EXISTS cnab_remessas_tenant_update ON public.cnab_remessas;  -- legada (so em banco reconstruido): 20260728213849
DROP POLICY IF EXISTS cnab_remessas_tenant_delete ON public.cnab_remessas;  -- legada (so em banco reconstruido): 20260728213849
DROP POLICY IF EXISTS cnab_remessas_rh_manage ON public.cnab_remessas;
CREATE POLICY cnab_remessas_rh_manage ON public.cnab_remessas
  FOR ALL TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));

-- ---------------------------------------------------------------------------
-- canal_etica: RH lê e trata (SELECT/UPDATE); só admin apaga. O registro
-- anônimo (canal_etica_reportar, INSERT) continua como está.
DROP POLICY IF EXISTS canal_etica_rh_manage ON public.canal_etica;
DROP POLICY IF EXISTS canal_etica_tenant ON public.canal_etica;  -- legada (so em banco reconstruido): 20260719100000
DROP POLICY IF EXISTS canal_etica_rh_only ON public.canal_etica;  -- legada (so em banco reconstruido): 20260729151523
DROP POLICY IF EXISTS canal_etica_rh_select ON public.canal_etica;
DROP POLICY IF EXISTS canal_etica_rh_update ON public.canal_etica;
DROP POLICY IF EXISTS canal_etica_admin_delete ON public.canal_etica;
CREATE POLICY canal_etica_rh_select ON public.canal_etica
  FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id));
CREATE POLICY canal_etica_rh_update ON public.canal_etica
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));
CREATE POLICY canal_etica_admin_delete ON public.canal_etica
  FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- Pós-condição: policy de escrita sem helper de papel nas 8 tabelas (drift ou
-- policy legada fora da lista acima) aborta o lote inteiro (rollback).
--
-- A versão anterior desta pós-condição testava DUAS SUBSTRINGS e tinha dois
-- defeitos simétricos, ambos medidos:
--
--   (1) FALSO NEGATIVO -- `NOT LIKE '%pode_gerir_rh%'` é satisfeito por
--       qualquer predicado que apenas CONTENHA o nome do helper. Logo
--       `USING (pode_gerir_rh(empresa_id) OR true)` e
--       `FOR DELETE USING (true OR pode_gerir_rh(empresa_id))` PASSAVAM EM
--       SILÊNCIO: a tautologia neutraliza o helper e concede escrita a
--       qualquer autenticado, que é exatamente o incidente que esta migration
--       existe para fechar. Por isso a checagem (ii) abaixo: literal booleano
--       NU no predicado de uma policy de escrita aborta, mesmo com o helper
--       presente. Postgres guarda a árvore de parse da policy e não faz
--       constant-folding no deparse, então `OR true` reaparece literal em
--       `pg_policies.qual` -- a detecção é exata, não heurística.
--
--   (2) FALSO POSITIVO -- `coalesce(qual, '') NOT LIKE '%is_admin%'` olhava
--       só o USING. Uma policy legítima `FOR INSERT WITH CHECK
--       (is_admin(auth.uid()))` tem `qual IS NULL`, então o teste de is_admin
--       dava verdadeiro e ela ABORTAVA o lote estando correta. Por isso (i)
--       avalia os dois predicados para os dois helpers.
--
-- Por que não exigir igualdade de conjunto de tuplas (a forma usada em
-- 20261206240000 e 20261119150000): o estado vivo nesta posição do replay
-- depende de TODAS as migrations anteriores, e fixá-lo aqui faria qualquer
-- migration nova inserida antes desta abortar o replay. A asserção abaixo é
-- sobre a FORMA do predicado, que é invariante: toda escrita nessas 8 tabelas
-- passa por helper de papel, e nenhuma pode carregar tautologia.
--
-- Medido antes de endurecer: 7 policies de escrita com literal booleano nu
-- nessas 8 tabelas são criadas por migrations anteriores a esta
-- (20260306004534, 20260306005302 x3, 20260306005617, 20260315212539,
-- 20260522125606) e NENHUMA delas tem helper de papel -- ou seja, a
-- pós-condição antiga já as pegava, logo já estão dropadas quando este bloco
-- roda e (ii) não reprova nada que passava. `canal_etica_reportar` (INSERT
-- por membro do tenant, isenta de (i) por desenho) tem
-- `WITH CHECK (empresa_id IS NULL OR pertence_a_empresa(empresa_id))`:
-- também sem literal, por isso fica sujeita a (ii).
DO $$
DECLARE
  _sobra text;
  _tauto text;
  _tabelas CONSTANT text[] := ARRAY['comunicados', 'convenios', 'seguros_vida', 'departamentos',
                                    'pensoes', 'premiacoes_campanhas', 'cnab_remessas', 'canal_etica'];
  -- `true`/`false` como token inteiro: não casa dentro de identificador
  -- (`falsework`, `is_default`, `truncado`).
  _re_bool CONSTANT text := '(^|[^[:alnum:]_])(true|false)([^[:alnum:]_]|$)';
BEGIN
  -- (i) escrita sem NENHUM helper de papel em NENHUM dos dois predicados.
  SELECT string_agg(tablename || '.' || policyname, ', ' ORDER BY tablename, policyname)
    INTO _sobra
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = ANY (_tabelas)
    AND cmd <> 'SELECT'
    AND policyname <> 'canal_etica_reportar'
    AND coalesce(qual, '') !~ '(pode_gerir_rh|is_admin)'
    AND coalesce(with_check, '') !~ '(pode_gerir_rh|is_admin)';
  IF _sobra IS NOT NULL THEN
    RAISE EXCEPTION 'rls_escrita_por_papel: policy de escrita sem papel: %', _sobra;
  END IF;

  -- (ii) escrita com literal booleano nu: tautologia (`OR true`) concede tudo
  -- apesar do helper; `AND false` fecha tudo apesar dele. Qualquer das duas é
  -- predicado que não diz o que aparenta -- aborta e um humano revisa.
  SELECT string_agg(tablename || '.' || policyname
                    || ' [' || cmd || ' USING ' || coalesce(qual, '<nulo>')
                    || ' CHECK ' || coalesce(with_check, '<nulo>') || ']',
                    ', ' ORDER BY tablename, policyname)
    INTO _tauto
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = ANY (_tabelas)
    AND cmd <> 'SELECT'
    AND (coalesce(qual, '') ~* _re_bool OR coalesce(with_check, '') ~* _re_bool);
  IF _tauto IS NOT NULL THEN
    RAISE EXCEPTION 'rls_escrita_por_papel: policy de escrita com literal booleano nu no predicado (tautologia neutraliza o helper de papel): %', _tauto;
  END IF;
END;
$$;
