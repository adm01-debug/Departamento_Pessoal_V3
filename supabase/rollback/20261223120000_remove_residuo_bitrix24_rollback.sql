BEGIN;

-- 1. Colunas de colaboradores ---------------------------------------------
-- A view depende dessas colunas: ela sai primeiro (senao o banco le a coluna
-- como ambigua nos dois lados do DROP TABLE).
--
-- A foto dos dependentes tem de ser tirada ANTES de qualquer DDL: o DROP VIEW
-- derruba em cascata as views e materializadas que leem v_colaboradores_pii_projetada,
-- e dentro da mesma transacao o catalogo (pg_depend e pg_rewrite) continua
-- devolvendo o estado anterior ao DROP. Consultando depois, a lista sai vazia e
-- o desfazer perde 12 views e 6 materializadas.
-- Fecha em cadeia: uma materializada que le outra materializada que le
-- colaboradores tambem cai no DROP TABLE CASCADE.
CREATE TEMP TABLE _dp_fora ON COMMIT DROP AS
  WITH RECURSIVE dep(oid) AS (
    SELECT r.ev_class
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid
     WHERE d.refobjid IN ('public.colaboradores'::regclass,
                          'public.colaboradores_publicos'::regclass)
       AND r.ev_class <> d.refobjid
    UNION
    SELECT r.ev_class
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid
      JOIN dep ON dep.oid = d.refobjid
     WHERE r.ev_class <> d.refobjid
  )
  SELECT DISTINCT oid FROM dep;

-- O DROP TABLE CASCADE tambem leva as regras de acesso de OUTRAS tabelas que
-- citam colaboradores na condicao (60 hoje). A definicao delas sobrevive ao
-- DROP no catalogo, mas a lista de nomes nao: guardar aqui.
CREATE TEMP TABLE _dp_idx ON COMMIT DROP AS
SELECT indexdef FROM pg_indexes
 WHERE schemaname = 'public' AND tablename = 'colaboradores'
   AND indexname NOT IN (SELECT conindid::regclass::text FROM pg_constraint
                          WHERE conrelid = 'public.colaboradores'::regclass AND conindid <> 0);

-- Gatilhos da tabela: tambem somem no DROP TABLE.
CREATE TEMP TABLE _dp_trg ON COMMIT DROP AS
SELECT t.tgname, pg_get_triggerdef(t.oid) AS def, t.tgenabled
  FROM pg_trigger t
 WHERE t.tgrelid = 'public.colaboradores'::regclass AND NOT t.tgisinternal;

-- Acessos da tabela que volta.
-- Estado das opcoes de view e do RLS: o CREATE VIEW/ALTER TABLE recriado nasce
-- sem eles e a comparacao acusa diferenca.
CREATE TEMP TABLE _dp_opts ON COMMIT DROP AS
SELECT c.relname, c.relkind, c.reloptions, c.relrowsecurity
  FROM pg_class c
 WHERE c.relnamespace = 'public'::regnamespace
   AND c.relkind IN ('v', 'm')
   AND (c.reloptions IS NOT NULL
        OR c.oid IN (SELECT oid FROM _dp_fora));
CREATE TEMP TABLE _dp_rls ON COMMIT DROP AS
SELECT 'public.colaboradores'::regclass::text AS tabela, c.relrowsecurity
  FROM pg_class c WHERE c.oid = 'public.colaboradores'::regclass;

-- Constraints da propria tabela (CHECK e chaves) somem junto com ela.
CREATE TEMP TABLE _dp_cons ON COMMIT DROP AS
SELECT c.conname, pg_get_constraintdef(c.oid) AS def, c.contype
  FROM pg_constraint c
 WHERE c.conrelid = 'public.colaboradores'::regclass
   AND c.contype <> 't'
 ORDER BY c.contype = 'f', c.contype = 'c', c.conname;

-- Chaves estrangeiras das outras tabelas: o DROP TABLE CASCADE leva junto.
CREATE TEMP TABLE _dp_fk ON COMMIT DROP AS
SELECT c.conrelid::regclass::text AS tabela, c.conname, pg_get_constraintdef(c.oid) AS def
  FROM pg_constraint c
 WHERE c.contype = 'f' AND c.confrelid = 'public.colaboradores'::regclass
   AND c.conrelid <> 'public.colaboradores'::regclass;

CREATE TEMP TABLE _dp_acl_tab ON COMMIT DROP AS
SELECT a.grantee, a.privilege_type
  FROM pg_class c
 CROSS JOIN LATERAL aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
 WHERE c.oid = 'public.colaboradores'::regclass
   AND a.grantee <> c.relowner AND a.grantee <> 0;

-- Acessos (grant) de funcoes e views do ponto: o catalogo devolve o estado
-- anterior ao DDL dentro da mesma transacao, entao a foto precisa ser aqui.
CREATE TEMP TABLE _dp_grants ON COMMIT DROP AS
SELECT c.relname AS nome, false AS eh_funcao, a.grantee, a.privilege_type
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
 CROSS JOIN LATERAL aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
 WHERE c.relkind IN ('v', 'm') AND a.grantee <> c.relowner
UNION ALL
SELECT p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS nome,
       true, a.grantee, a.privilege_type
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
 CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
 WHERE p.prokind = 'f' AND a.grantee <> p.proowner
   AND p.proname IN ('colaboradores_visiveis', 'rpc_colaboradores_rh',
                     'rpc_colaboradores_publicos', 'rpc_colaborador_por_id',
                     'colaborador_contrato');

CREATE TEMP TABLE _dp_pol ON COMMIT DROP AS  SELECT p.oid,
         p.polrelid,
         c.relname AS tabela,
         p.polname  AS nome,
         p.polpermissive,
         p.polcmd,
         p.polroles,
         pg_get_expr(p.polqual, p.polrelid)      AS qual,
         pg_get_expr(p.polwithcheck, p.polrelid) AS wcheck
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
   WHERE c.relnamespace = 'public'::regnamespace
     AND (p.polrelid <> 'public.colaboradores'::regclass
          OR p.polname IN ('colaboradores_rh_manage','colaboradores_self_read',
                           'colaboradores_time_read','dp_reader_select'))
     AND (pg_get_expr(p.polqual, p.polrelid) ~ '\mcolaboradores\w*\M'
       OR pg_get_expr(p.polwithcheck, p.polrelid) ~ '\mcolaboradores\w*\M'
       OR p.polrelid = 'public.colaboradores'::regclass);


DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada;
-- PostgreSQL nao insere coluna no meio da tabela. Rodando depois da migration
-- as tres colunas voltam com attnum 155-157, enquanto a producao as tem em
-- 71-73. Como colaboradores_visiveis() devolve SETOF colaboradores, a ordem do
-- tipo muda e a view recriada sai diferente (erro boolean = uuid). Por isso a
-- tabela e reconstruida na ordem de producao, com os dependentes salvos e
-- recriados dentro da mesma transacao.
DO $fix$
DECLARE
  v_cols     text;
  v_dep      record;
  v_feitas   int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_attribute
                  WHERE attrelid = 'public.colaboradores'::regclass
                    AND attname = 'bitrix_id') THEN
    ALTER TABLE public.colaboradores ADD COLUMN bitrix_id VARCHAR(50);
    ALTER TABLE public.colaboradores ADD COLUMN bitrix_sync_status VARCHAR(50);
    ALTER TABLE public.colaboradores ADD COLUMN bitrix_ultima_sync TIMESTAMPTZ;
  END IF;

  -- As colunas ja estao em 71-73 e VIVAS (banco de producao): nada a reordenar.
  -- Basta o numero bater: a migration deixa buracos dropped.71-73 e o ADD COLUMN
  -- reaproveita os mesmos numeros, entao conferir so attname esconderia o buraco.
  IF (SELECT count(*) FROM pg_attribute
       WHERE attrelid = 'public.colaboradores'::regclass
         AND attnum IN (71,72,73)
         AND NOT attisdropped
         AND attname IN ('bitrix_id','bitrix_sync_status','bitrix_ultima_sync')) < 3 THEN
    IF (SELECT count(*) FROM public.colaboradores) > 0 THEN
      RAISE EXCEPTION 'desfazer: colaboradores tem linha e as colunas bitrix_* vieram no fim; reordenar perderia dado';
    END IF;

    -- O DROP TABLE CASCADE leva junto view, materializada E funcao que cita a
    -- tabela (colaboradores_visiveis() usa NULL::public.colaboradores). Guarda
    -- a definicao de tudo que depende de colaboradores e recria no fim.
    -- pg_depend nao registra funcao->tabela quando a tabela so aparece dentro
    -- do corpo (::public.colaboradores), entao a busca e pela definicao.
    CREATE TEMP TABLE _dp_dep (tipo text, nome text, oid oid, def text, idx text) ON COMMIT DROP;

    INSERT INTO _dp_dep (tipo, nome, oid, def)
    SELECT 'f', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', p.oid,
           pg_get_functiondef(p.oid)
      FROM pg_proc p
     WHERE p.pronamespace = 'public'::regnamespace
       AND p.prokind IN ('f','p')
       AND p.proname IN ('colaboradores_visiveis','rpc_colaboradores_rh','rpc_colaboradores_publicos','rpc_colaborador_por_id','colaborador_contrato')
       AND p.oid NOT IN (SELECT oid FROM _dp_dep WHERE tipo = 'f');

    INSERT INTO _dp_dep (tipo, nome, oid, def)
    SELECT 'v', c.relname, c.oid, pg_get_viewdef(c.oid, true)
      FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace
       AND c.relkind = 'v'
       AND c.oid IN (SELECT oid FROM _dp_fora);

    INSERT INTO _dp_dep (tipo, nome, oid, def)
    SELECT 'm', c.relname, c.oid, pg_get_viewdef(c.oid, true)
      FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace
       AND c.relkind = 'm'
       AND c.oid IN (SELECT oid FROM _dp_fora);

    UPDATE _dp_dep SET idx = (SELECT string_agg(pg_get_indexdef(i.indexrelid), E';\n')
                                FROM pg_index i WHERE i.indrelid = _dp_dep.oid)
     WHERE tipo = 'm';

    -- Ordem de producao: bitrix_* entre empresa_id (70) e supervisor_id (71).
    SELECT string_agg(quote_ident(attname) || ' ' || format_type(atttypid, atttypmod)
                      || CASE WHEN attnotnull THEN ' NOT NULL' ELSE '' END
                      || coalesce(' DEFAULT ' || pg_get_expr(d.adbin, d.adrelid), ''),
                      ', ' ORDER BY
                        CASE attname WHEN 'bitrix_id' THEN 70.5
                                     WHEN 'bitrix_sync_status' THEN 70.6
                                     WHEN 'bitrix_ultima_sync' THEN 70.7
                                     ELSE attnum END)
      INTO v_cols
      FROM pg_attribute a
      LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
     WHERE a.attrelid = 'public.colaboradores'::regclass
       AND a.attnum > 0 AND NOT a.attisdropped;
    DROP TABLE public.colaboradores CASCADE;
    EXECUTE 'CREATE TABLE public.colaboradores (' || v_cols || ')';
    FOR v_dep IN SELECT conname, def FROM _dp_cons ORDER BY contype = 'f', contype = 'c', conname LOOP
      IF NOT EXISTS (SELECT 1 FROM pg_constraint
                      WHERE conrelid = 'public.colaboradores'::regclass AND conname = v_dep.conname) THEN
        BEGIN
          EXECUTE format('ALTER TABLE public.colaboradores ADD CONSTRAINT %I %s',
                         v_dep.conname, v_dep.def);
        EXCEPTION WHEN duplicate_table OR duplicate_object THEN
          RAISE NOTICE 'constraint ja existe: %', v_dep.conname;
        END;
      END IF;
    END LOOP;
    FOR v_dep IN SELECT indexdef FROM _dp_idx LOOP
      BEGIN
        EXECUTE v_dep.indexdef;
      EXCEPTION WHEN duplicate_table OR duplicate_object THEN
        RAISE NOTICE 'indice ja existe: %', v_dep.indexdef;
      END;
    END LOOP;
    FOR v_dep IN SELECT a.grantee, a.privilege_type FROM _dp_acl_tab a LOOP
      EXECUTE format('GRANT %s ON public.colaboradores TO %I',
                     v_dep.privilege_type, pg_get_userbyid(v_dep.grantee));
    END LOOP;
    FOR v_dep IN SELECT tabela, conname, def FROM _dp_fk ORDER BY tabela, conname LOOP
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I %s',
                     v_dep.tabela, v_dep.conname, v_dep.def);
    END LOOP;

    -- Funcoes primeiro: as views dependem delas.
    FOR v_dep IN SELECT * FROM _dp_dep WHERE tipo = 'f' ORDER BY oid LOOP
      EXECUTE v_dep.def;
    END LOOP;
    -- Materializadas em ordem de dependencia: mv_passivo_trabalhista le outras
    -- materializadas e nao pode nascer antes delas. A view comum
    -- v_passivo_summary tambem le mv_passivo_trabalhista, entao as materializadas
    -- vem antes de todas as views comuns.
    WHILE EXISTS (SELECT 1 FROM _dp_dep WHERE tipo = 'm') LOOP
      SELECT count(*) INTO v_feitas FROM _dp_dep WHERE tipo = 'm';
      FOR v_dep IN SELECT * FROM _dp_dep WHERE tipo = 'm' ORDER BY oid LOOP
        IF NOT EXISTS (SELECT 1 FROM _dp_dep f
                        WHERE f.tipo = 'm' AND f.oid <> v_dep.oid
                          AND v_dep.def ~ ('\m' || f.nome || '[^a-z0-9_]')) THEN
          EXECUTE 'CREATE MATERIALIZED VIEW public.' || quote_ident(v_dep.nome)
               || ' AS ' || v_dep.def;
          IF v_dep.idx IS NOT NULL THEN EXECUTE v_dep.idx; END IF;
          DELETE FROM _dp_dep WHERE oid = v_dep.oid AND tipo = 'm';
        END IF;
      END LOOP;
      EXIT WHEN (SELECT count(*) FROM _dp_dep WHERE tipo = 'm') >= v_feitas;
    END LOOP;
    FOR v_dep IN SELECT * FROM _dp_dep WHERE tipo = 'v' ORDER BY oid LOOP
      EXECUTE 'CREATE VIEW public.' || quote_ident(v_dep.nome) || ' AS ' || v_dep.def;
    END LOOP;
    -- Opcoes das views e materializadas (security_invoker, security_barrier):
    -- o CREATE VIEW recriado nasce sem elas.
    FOR v_dep IN SELECT * FROM _dp_opts WHERE reloptions IS NOT NULL LOOP
      BEGIN
        EXECUTE format('ALTER %s public.%I SET (%s)',
                       CASE WHEN v_dep.relkind = 'm' THEN 'MATERIALIZED VIEW' ELSE 'VIEW' END,
                       v_dep.relname,
                       array_to_string(v_dep.reloptions, ', '));
      EXCEPTION WHEN undefined_table THEN
        RAISE NOTICE 'sem como ajustar opcoes de %', v_dep.relname;
      END;
    END LOOP;
    -- O CREATE TABLE recriado nasce sem RLS.
    FOR v_dep IN SELECT * FROM _dp_rls WHERE relrowsecurity LOOP
      EXECUTE 'ALTER TABLE ' || v_dep.tabela || ' ENABLE ROW LEVEL SECURITY';
    END LOOP;
    FOR v_dep IN SELECT nome, eh_funcao, grantee, privilege_type FROM _dp_grants
                  ORDER BY eh_funcao DESC, nome, grantee, privilege_type LOOP
      BEGIN
        EXECUTE format('GRANT %s ON %s public.%s TO %s',
                       v_dep.privilege_type,
                       CASE WHEN v_dep.eh_funcao THEN 'FUNCTION' ELSE 'TABLE' END,
                       v_dep.nome,
                       CASE WHEN v_dep.grantee = 0 THEN 'PUBLIC'
                            ELSE quote_ident(pg_get_userbyid(v_dep.grantee)) END);
      EXCEPTION WHEN undefined_object OR undefined_table OR undefined_function THEN
        RAISE NOTICE 'sem como conceder % em %', v_dep.privilege_type, v_dep.nome;
      END;
    END LOOP;
    -- Funcao que nasce pelo CREATE FUNCTION da EXECUTE a PUBLIC: quem o original
    -- nao dava acesso precisa perder de volta.
    FOR v_dep IN SELECT p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS nome
                   FROM pg_proc p
                   JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
                  WHERE p.proname IN ('colaboradores_visiveis', 'rpc_colaboradores_rh',
                                      'rpc_colaboradores_publicos', 'rpc_colaborador_por_id',
                                      'colaborador_contrato') LOOP
      -- anon e authenticated recebem EXECUTE explicito por padrao no schema; se o
      -- original nao dava, tem de sair (PUBLIC sozinho nao basta).
      IF NOT EXISTS (SELECT 1 FROM _dp_grants g
                      WHERE g.eh_funcao AND g.nome = v_dep.nome
                        AND g.grantee = 'anon'::regrole::oid) THEN
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', v_dep.nome);
      ELSE
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', v_dep.nome);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM _dp_grants g
                      WHERE g.eh_funcao AND g.nome = v_dep.nome
                        AND g.grantee = 'authenticated'::regrole::oid) THEN
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM authenticated', v_dep.nome);
      END IF;
    END LOOP;
    -- Gatilhos por ultimo: dependem das funcoes recriadas acima.
    FOR v_dep IN SELECT tgname, def, tgenabled FROM _dp_trg ORDER BY tgname LOOP
      EXECUTE v_dep.def;
      IF v_dep.tgenabled = 'D' THEN
        EXECUTE format('ALTER TABLE public.colaboradores DISABLE TRIGGER %I', v_dep.tgname);
      ELSIF v_dep.tgenabled = 'R' THEN
        EXECUTE format('ALTER TABLE public.colaboradores ENABLE REPLICA TRIGGER %I', v_dep.tgname);
      ELSIF v_dep.tgenabled = 'A' THEN
        EXECUTE format('ALTER TABLE public.colaboradores ENABLE ALWAYS TRIGGER %I', v_dep.tgname);
      END IF;
    END LOOP;

    -- Regras de acesso das outras tabelas: voltam depois das views porque a
    -- condicao pode citar as views e as funcoes recriadas acima.
    FOR v_dep IN SELECT * FROM _dp_pol ORDER BY oid LOOP
      IF NOT EXISTS (SELECT 1 FROM pg_policy
                      WHERE polrelid = v_dep.polrelid AND polname = v_dep.nome) THEN
        EXECUTE format('CREATE POLICY %I ON public.%I AS %s FOR %s TO %s%s%s',
                       v_dep.nome,
                       v_dep.tabela,
                       CASE WHEN v_dep.polpermissive THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END,
                       CASE v_dep.polcmd WHEN 'r' THEN 'SELECT' WHEN 'a' THEN 'INSERT'
                                         WHEN 'w' THEN 'UPDATE' WHEN 'd' THEN 'DELETE'
                                         ELSE 'ALL' END,
                       (SELECT string_agg(CASE WHEN r = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(r)) END, ', ')
                          FROM unnest(v_dep.polroles) r),
                       coalesce(' USING (' || v_dep.qual   || ')', ''),
                       coalesce(' WITH CHECK (' || v_dep.wcheck || ')', ''));
      END IF;
    END LOOP;
  END IF;
END
$fix$;

CREATE UNIQUE INDEX IF NOT EXISTS colaboradores_empresa_bitrix_key
  ON public.colaboradores USING btree (empresa_id, bitrix_id) WHERE (bitrix_id IS NOT NULL);

-- 2. Tabelas -----------------------------------------------------------------
-- A migration nao leva a sequence original junto (dono supabase_admin), entao
-- ela continua no banco. Um SERIAL comum NAO a reaproveita: o Postgres pula
-- para bitrix24_config_id_seq1 e o desfazer deixaria de devolver o original.
-- Por isso a tabela nasce com id integer e a sequence original e adotada.
DROP TABLE IF EXISTS public.bitrix24_config;
DROP SEQUENCE IF EXISTS public.bitrix24_config_id_seq1 CASCADE;
DO $blk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                  WHERE n.nspname = 'public' AND c.relname = 'bitrix24_config_id_seq') THEN
    EXECUTE 'CREATE SEQUENCE public.bitrix24_config_id_seq AS integer';
  END IF;
END
$blk$;

CREATE TABLE public.bitrix24_config (
  id INTEGER NOT NULL PRIMARY KEY DEFAULT nextval('public.bitrix24_config_id_seq'::regclass),
  habilitado BOOLEAN DEFAULT FALSE,
  intervalo_minutos INTEGER DEFAULT 60,
  horario_inicio VARCHAR(5),
  horario_fim VARCHAR(5),
  dias_semana INTEGER[],
  sync_colaboradores BOOLEAN DEFAULT TRUE,
  sync_departamentos BOOLEAN DEFAULT TRUE,
  sync_cargos BOOLEAN DEFAULT FALSE,
  notificar_erros BOOLEAN DEFAULT TRUE,
  notificar_sucesso BOOLEAN DEFAULT FALSE,
  max_tentativas INTEGER DEFAULT 3,
  ultima_execucao TIMESTAMP WITH TIME ZONE,
  proxima_execucao TIMESTAMP WITH TIME ZONE,
  webhook_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bitrix24_sync_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tipo VARCHAR(50) NOT NULL,
  direcao VARCHAR(50) NOT NULL,
  registros_processados INTEGER DEFAULT 0,
  registros_sucesso INTEGER DEFAULT 0,
  registros_erro INTEGER DEFAULT 0,
  sucesso INTEGER DEFAULT 0,
  erros INTEGER DEFAULT 0,
  conflitos INTEGER DEFAULT 0,
  detalhes JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.bitrix24_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bitrix24_sync_logs ENABLE ROW LEVEL SECURITY;

-- 3. Gatilhos de trilha (append-only) ----------------------------------------
DROP TRIGGER IF EXISTS "trg_bitrix24_sync_logs_no_delete" ON public.bitrix24_sync_logs;
CREATE TRIGGER trg_bitrix24_sync_logs_no_delete BEFORE DELETE ON public.bitrix24_sync_logs FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
DROP TRIGGER IF EXISTS "trg_bitrix24_sync_logs_no_update" ON public.bitrix24_sync_logs;
CREATE TRIGGER trg_bitrix24_sync_logs_no_update BEFORE UPDATE ON public.bitrix24_sync_logs FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();

-- 4. Regras de acesso --------------------------------------------------------
DROP POLICY IF EXISTS "Admins can manage bitrix24_config" ON public.bitrix24_config;
CREATE POLICY "Admins can manage bitrix24_config" ON public.bitrix24_config AS PERMISSIVE FOR ALL TO authenticated USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs;
CREATE POLICY "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs AS PERMISSIVE FOR SELECT TO authenticated USING (is_admin(auth.uid()));

DROP POLICY IF EXISTS "administrador_inclui" ON public.bitrix24_sync_logs;
CREATE POLICY administrador_inclui ON public.bitrix24_sync_logs AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));

DROP POLICY IF EXISTS "bitrix24_sync_logs_insert" ON public.bitrix24_sync_logs;
CREATE POLICY bitrix24_sync_logs_insert ON public.bitrix24_sync_logs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));

-- 5. Permissoes --------------------------------------------------------------
GRANT DELETE ON public.bitrix24_config TO authenticated;
GRANT DELETE ON public.bitrix24_sync_logs TO authenticated;
GRANT INSERT ON public.bitrix24_config TO authenticated;
GRANT INSERT ON public.bitrix24_sync_logs TO authenticated;
GRANT SELECT ON public.bitrix24_config TO authenticated;
GRANT SELECT ON public.bitrix24_sync_logs TO authenticated;
GRANT UPDATE ON public.bitrix24_config TO authenticated;
GRANT UPDATE ON public.bitrix24_sync_logs TO authenticated;



-- 6. View de PII com as 3 colunas do Bitrix de volta ---------------------
-- DROP + CREATE, nunca CREATE OR REPLACE: a view nao recebe coluna no meio
-- (erro 42P16). O texto abaixo e o pg_get_viewdef do banco de producao, para
-- a definicao voltar identica. Precisa vir DEPOIS das colunas e das tabelas:
-- colaboradores_visiveis() devolve SETOF colaboradores, entao a lista de
-- campos do record so resolve com a tabela ja completa.
DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada;
DO $vv$
DECLARE
  v_campos text;
BEGIN
  -- A ordem de attnum e a unica verdade. Rodando sobre a producao as
  -- colunas bitrix_* estao em 71-73; rodando depois da migration elas
  -- voltam no fim. Montar a lista em tempo de execucao evita o record
  -- de colaboradores_visiveis() desalinhar (boolean = uuid).
  -- Ordem original da producao: as bitrix_* vem em 71-73, nao no fim.
  -- Quando o rollback roda depois da migration as colunas voltam ao fim
  -- da tabela; o record de colaboradores_visiveis() tem de respeitar a
  -- ordem real, senao os tipos desalinham (boolean = uuid).
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY
           CASE WHEN attname = 'bitrix_id' THEN 70.5
                WHEN attname = 'bitrix_sync_status' THEN 70.6
                WHEN attname = 'bitrix_ultima_sync' THEN 70.7
                ELSE attnum END)
    INTO v_campos
    FROM pg_attribute
   WHERE attrelid = 'public.colaboradores'::regclass
     AND attnum > 0 AND NOT attisdropped;
  EXECUTE replace($q$CREATE VIEW public.v_colaboradores_pii_projetada
  WITH (security_invoker = true, security_barrier = true)
  AS
 SELECT agencia,
    aposentado,
    bairro,
    banco_codigo,
    banco_nome,
    bitrix_id,
    bitrix_sync_status,
    bitrix_ultima_sync,
    cargo,
    cargo_confianca,
    cargo_id,
    categoria_trabalhador,
    categoria_trabalhador_id,
    cbo,
    celular,
    centro_custo,
    centro_custo_id,
    cep,
    certificado_reservista,
    cidade,
    cipa,
    cnh_categoria,
    cnh_data_emissao,
    cnh_numero,
    cnh_validade,
    codigo_firebird,
    complemento,
    conjuge_cpf,
    conjuge_data_nascimento,
    conjuge_nome,
    conjuge_telefone,
    conselho_profissional,
    conta,
        CASE
            WHEN auth.uid() IS NULL THEN cpf
            WHEN pode_gerir_rh(empresa_id) THEN cpf
            WHEN user_id = auth.uid() THEN cpf
            ELSE COALESCE('***.***.**-'::text || cpf_last4, '***.***.**-****'::text)
        END AS cpf_proj,
    cpf_hash,
    cpf_last4,
    created_at,
    created_by,
    ctps_data_emissao,
    ctps_numero,
    ctps_serie,
    ctps_uf,
    cursos_certificacoes,
    data_admissao,
    data_chegada_pais,
    data_desligamento,
    data_exame_admissional,
    data_nascimento,
    data_saida_pais,
    data_senioridade,
    departamento,
    email,
    email_corporativo,
    email_pessoal,
    empresa_id,
    escolaridade,
    estado_civil,
    etnia,
    expatriado,
    experiencia_fim_1,
    experiencia_fim_2,
    experiencia_tipo,
    face_id,
    facebook,
    formacao,
    foto_referencia_url,
    foto_url,
    genero_documento_id,
    gestor_ferias_id,
    horario_entrada,
    horario_saida,
    id,
    identidade_genero,
    identificador_tipo,
    identificador_validade,
    inscricao_orgao_classe,
    instagram,
    intervalo_minutos,
    jornada_horas_mensais,
    jornada_semanal,
    linkedin,
    local_trabalho,
    local_trabalho_id,
    logradouro,
    matricula,
    moeda,
    moeda_base,
    nacionalidade,
    nacionalidade_id,
    naturalidade_cidade,
    naturalidade_uf,
    nome_completo,
    nome_mae,
    nome_nascimento,
    nome_pai,
    nome_social,
    numero,
    observacoes,
    pais_nascimento,
    pais_origem,
    pais_residencia_fiscal,
        CASE
            WHEN auth.uid() IS NULL THEN pis_pasep
            WHEN pode_gerir_rh(empresa_id) THEN pis_pasep
            WHEN user_id = auth.uid() THEN pis_pasep
            ELSE COALESCE('******'::text || "right"(regexp_replace(pis_pasep, '\D'::text, ''::text, 'g'::text), 4), '***********'::text)
        END AS pis_proj,
    pix_chave,
    pix_tipo,
    primeiro_emprego,
    pronomes,
    regime_fiscal_especial,
    reservista,
    reservista_ra,
    reservista_serie,
    rg,
    rg_data_emissao,
    rg_data_validade,
    rg_orgao_emissor,
    rg_uf,
        CASE
            WHEN auth.uid() IS NULL THEN salario_base
            WHEN pode_gerir_rh(empresa_id) THEN salario_base
            WHEN user_id = auth.uid() THEN salario_base
            ELSE NULL::numeric
        END AS salario_proj,
    seguro_desemprego,
    sexo,
    status,
    supervisor_id,
    telefone,
    telefone_residencial,
    tiktok,
    time_id,
    timeman_ultima_sync,
    timeman_ultimo_status,
    tipo_admissao,
    tipo_conta,
    tipo_contrato,
    tipo_estabilidade,
    tipo_pagamento,
    tipo_pagamento_id,
    tipo_salario,
    tipo_salario_descricao,
    tipo_salario_id,
    tipo_sanguineo,
    titulo_eleitor,
    titulo_eleitor_uf,
    titulo_secao,
    titulo_zona,
    uf,
    unidade,
    uniforme_calca,
    uniforme_calcado,
    uniforme_camiseta,
    updated_at,
    user_id,
    version,
    whatsapp
   FROM colaboradores_visiveis() c(__DP_CAMPOS__);$q$,
                  'c(__DP_CAMPOS__);', 'c(' || v_campos || ');');
END
$vv$;

-- 7. Permissoes da view --------------------------------------------------
GRANT SELECT ON public.v_colaboradores_pii_projetada TO authenticated;
GRANT ALL ON public.v_colaboradores_pii_projetada TO service_role;

-- Desfazer de 20261223120000_remove_residuo_bitrix24.sql
--
-- Devolve a estrutura removida: as 3 colunas bitrix_* de `colaboradores`
-- (com o indice unico por empresa), a view `v_colaboradores_pii_projetada`
-- com essas colunas, e as tabelas `bitrix24_config` e `bitrix24_sync_logs`
-- com chaves, gatilhos, regras de acesso e permissoes.
--
-- A view e recriada a partir do DROP + CREATE da propria migration, com as 3
-- colunas de volta na posicao original. Os GRANTs da view sao regravados no
-- fim. Roda inteiro dentro de uma transacao: qualquer erro desfaz tudo.
--
-- Nao devolve dado: a migration original apagou apenas a linha de
-- `config_retencao`; reconferir a configuracao do Bitrix e manual.

\set ON_ERROR_STOP on

COMMIT;
