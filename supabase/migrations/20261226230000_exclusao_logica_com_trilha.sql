-- Exclusão só lógica: nada some do sistema.
--
-- O QUE MUDA
-- Todo DELETE em tabela de `public` passa a guardar a linha inteira em
-- `registros_excluidos` (quem, quando, por onde) na MESMA transação. O registro
-- sai das telas e dos cálculos, como hoje, mas continua no banco e pode ser
-- restaurado por RH/administrador na tela "Registros excluídos".
--
-- POR QUE ARQUIVO E NÃO UMA COLUNA deleted_at
-- São mais de 300 tabelas lidas por telas, views, rotinas e funções com
-- service_role. Com deleted_at, qualquer leitura que esquecesse o filtro
-- voltaria a contar o item excluído (um benefício excluído entraria na folha),
-- e as chaves únicas barrariam o recadastro. O arquivo cobre também as
-- exclusões em cascata e as feitas por rotina ou pela API.
--
-- Também: um registro por vez pela API (sem exclusão em massa), TRUNCATE
-- barrado e exclusão de arquivo do cofre retirada dos usuários.
--
-- COMO VOLTAR ATRÁS: remover os gatilhos zz_exclusao_logica*; a tabela fica.
-- Sem BEGIN;/COMMIT; de propósito: o lote canônico roda numa transação só.

CREATE TABLE IF NOT EXISTS public.registros_excluidos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lote            bigint NOT NULL,
  tabela          text NOT NULL,
  registro_id     text,
  empresa_id      uuid,
  dados           jsonb NOT NULL,
  sem_conteudo    boolean NOT NULL DEFAULT false,
  excluido_em     timestamptz NOT NULL DEFAULT now(),
  excluido_por    uuid,
  origem          jsonb NOT NULL DEFAULT '{}'::jsonb,
  restaurado_em   timestamptz,
  restaurado_por  uuid
);
COMMENT ON TABLE public.registros_excluidos IS
  'Trilha imutável de exclusões. Sem acesso direto pela API: leitura por listar_registros_excluidos, volta por restaurar_registro_excluido. Sem FK de propósito: a trilha sobrevive ao que foi excluído.';
CREATE INDEX IF NOT EXISTS idx_registros_excluidos_empresa ON public.registros_excluidos (empresa_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_registros_excluidos_lote ON public.registros_excluidos (lote);

ALTER TABLE public.registros_excluidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.registros_excluidos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.registros_excluidos TO service_role;
DROP POLICY IF EXISTS registros_excluidos_sem_acesso_direto ON public.registros_excluidos;
CREATE POLICY registros_excluidos_sem_acesso_direto ON public.registros_excluidos
  FOR ALL TO authenticated USING (false) WITH CHECK (false);

-- A trilha não se altera: só a marca de restauração muda, e uma única vez.
CREATE OR REPLACE FUNCTION public.registros_excluidos_imutavel()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.restaurado_em IS NULL AND NEW.restaurado_em IS NOT NULL
     AND (to_jsonb(NEW) - 'restaurado_em' - 'restaurado_por')
       = (to_jsonb(OLD) - 'restaurado_em' - 'restaurado_por') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'A trilha de exclusões não pode ser alterada nem apagada' USING ERRCODE = '42501';
END $f$;
-- Gatilho não é chamado por quem está logado: só pelo próprio banco.
REVOKE ALL ON FUNCTION public.registros_excluidos_imutavel() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS registros_excluidos_imutavel ON public.registros_excluidos;
CREATE TRIGGER registros_excluidos_imutavel BEFORE UPDATE OR DELETE ON public.registros_excluidos
  FOR EACH ROW EXECUTE FUNCTION public.registros_excluidos_imutavel();
DROP TRIGGER IF EXISTS registros_excluidos_sem_truncate ON public.registros_excluidos;
CREATE TRIGGER registros_excluidos_sem_truncate BEFORE TRUNCATE ON public.registros_excluidos
  FOR EACH STATEMENT EXECUTE FUNCTION public.registros_excluidos_imutavel();

-- Guarda a linha. TG_ARGV[0] = 'sem_conteudo' para credenciais: ficam os dados
-- que identificam o registro, nunca o segredo (por isso não se restaura).
CREATE OR REPLACE FUNCTION public.arquivar_registro_excluido()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_dados   jsonb := to_jsonb(OLD);
  v_omitir  boolean := TG_NARGS > 0 AND TG_ARGV[0] = 'sem_conteudo';
  v_empresa uuid;
BEGIN
  IF v_omitir THEN
    SELECT COALESCE(jsonb_object_agg(k.key, k.value), '{}'::jsonb) INTO v_dados
      FROM jsonb_each(v_dados) k
     WHERE k.key !~* '(secret|segredo|token|hash|key|chave|pass|senha|pin|cod|endpoint|auth|p256dh|cred|public|challenge|backup|valu|valor|config)';
  END IF;
  v_empresa := CASE WHEN TG_TABLE_NAME = 'empresas' THEN (v_dados->>'id')::uuid
                    ELSE NULLIF(v_dados->>'empresa_id', '')::uuid END;
  IF v_empresa IS NULL AND v_dados->>'colaborador_id' IS NOT NULL THEN
    SELECT c.empresa_id INTO v_empresa FROM public.colaboradores c
     WHERE c.id::text = v_dados->>'colaborador_id';
  END IF;

  INSERT INTO public.registros_excluidos
    (lote, tabela, registro_id, empresa_id, dados, sem_conteudo, excluido_por, origem)
  VALUES (
    pg_catalog.txid_current(), TG_TABLE_NAME, v_dados->>'id', v_empresa,
    v_dados, v_omitir, auth.uid(),
    jsonb_strip_nulls(jsonb_build_object(
      'papel',   COALESCE(auth.role(), session_user::text),
      'metodo',  NULLIF(current_setting('request.method', true), ''),
      'caminho', NULLIF(current_setting('request.path', true), ''),
      'cascata', CASE WHEN pg_trigger_depth() > 1 THEN true END)));
  RETURN OLD;
END $f$;
REVOKE ALL ON FUNCTION public.arquivar_registro_excluido() FROM PUBLIC, anon, authenticated;

-- Um registro por vez pela API. Funções do servidor (SECURITY DEFINER) e
-- cascatas rodam como dono da tabela e não contam. Por isso é BEFORE: gatilho
-- AFTER de cascata roda com o papel de quem pediu e barraria a exclusão do pai.
-- 'lista_filha' = linhas de detalhe que a própria tela regrava inteiras.
CREATE OR REPLACE FUNCTION public.barrar_exclusao_em_massa()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR (TG_NARGS > 0 AND TG_ARGV[0] = 'lista_filha') THEN
    RETURN CASE WHEN TG_LEVEL = 'ROW' THEN OLD END;
  END IF;
  IF TG_LEVEL = 'STATEMENT' THEN
    PERFORM set_config('app.exclusao_linhas', '0', true);
    RETURN NULL;
  END IF;
  IF COALESCE(NULLIF(current_setting('app.exclusao_linhas', true), ''), '0')::integer >= 1 THEN
    RAISE EXCEPTION 'Exclusão em massa não é permitida: exclua um registro por vez' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('app.exclusao_linhas', '1', true);
  RETURN OLD;
END $f$;
-- Gatilho não é chamado por quem está logado: só pelo próprio banco.
REVOKE ALL ON FUNCTION public.barrar_exclusao_em_massa() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.barrar_truncate()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  RAISE EXCEPTION 'TRUNCATE não é permitido em %: nada é apagado sem trilha', TG_TABLE_NAME USING ERRCODE = '42501';
END $f$;
-- Gatilho não é chamado por quem está logado: só pelo próprio banco.
REVOKE ALL ON FUNCTION public.barrar_truncate() FROM PUBLIC, anon, authenticated;

-- Colaborador e empresa saem por desligamento/encerramento, nunca por exclusão.
CREATE OR REPLACE FUNCTION public.barrar_exclusao_cadastro_principal()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Este cadastro não pode ser excluído: use o desligamento ou o encerramento' USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END $f$;
-- Gatilho não é chamado por quem está logado: só pelo próprio banco.
REVOKE ALL ON FUNCTION public.barrar_exclusao_cadastro_principal() FROM PUBLIC, anon, authenticated;

-- Liga os gatilhos em toda tabela que ainda não tem. Idempotente: migration que
-- cria tabela nova termina com SELECT public.aplicar_trilha_exclusao();
CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  -- Contador/fila técnica sem informação de negócio: o descarte faz parte do uso.
  c_tecnicas CONSTANT text[] := ARRAY['rate_limits','ciencia_rate_limits','login_rate_limits',
    'idempotency_keys','govbr_auth_state','webauthn_challenges','colaboradores_pin_origem',
    'query_telemetry','metricas_processamento',
    'registros_excluidos'];
  -- Credencial: registra que foi excluída, sem guardar o segredo.
  c_segredos CONSTANT text[] := ARRAY['user_mfa','webauthn_credentials','password_history',
    'password_reset_requests','verification_tokens','colaboradores_pin','user_sessions',
    'auth_gov_br_sessions','push_subscriptions','dp_mcp_config'];
  c_listas CONSTANT text[] := ARRAY['jornadas_horarios','verbas_rescisorias','cnab_itens','cargos_substitutos'];
  t record; v_n integer := 0;
BEGIN
  FOR t IN
    SELECT c.oid, c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname <> ALL (c_tecnicas)
       AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica')
     ORDER BY c.relname
  LOOP
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_segredos) THEN quote_literal('sem_conteudo') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_filha') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_filha') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_sem_truncate BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
    IF t.relname IN ('colaboradores','empresas') THEN
      EXECUTE format('CREATE TRIGGER zz_exclusao_logica_barrada BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_cadastro_principal()', t.relname);
    END IF;
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.aplicar_trilha_exclusao() FROM PUBLIC, anon, authenticated;

SELECT public.aplicar_trilha_exclusao();

-- Leitura: só metadados e um rótulo curto, página de até 100, RH da empresa.
-- Tabela de acesso (papéis, vínculos) e linha sem empresa: só administrador.
CREATE OR REPLACE FUNCTION public.listar_registros_excluidos(
  p_empresa_id uuid, p_tabela text DEFAULT NULL, p_antes_de bigint DEFAULT NULL, p_limite integer DEFAULT 50)
RETURNS TABLE (id bigint, tabela text, registro_id text, rotulo text, excluido_em timestamptz,
               excluido_por_nome text, em_cascata boolean, restauravel boolean, restaurado_em timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE v_admin boolean;
BEGIN
  IF auth.uid() IS NULL OR p_empresa_id IS NULL OR NOT public.pode_gerir_rh(p_empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão para ver registros excluídos desta empresa' USING ERRCODE = '42501';
  END IF;
  v_admin := public.is_admin(auth.uid());
  RETURN QUERY
  SELECT r.id, r.tabela, r.registro_id,
         left(COALESCE(r.dados->>'nome_completo', r.dados->>'nome', r.dados->>'titulo',
                       r.dados->>'descricao', r.dados->>'tipo', ''), 120),
         r.excluido_em,
         COALESCE((SELECT c.nome_completo FROM public.colaboradores c WHERE c.user_id = r.excluido_por LIMIT 1)::text,
                  CASE WHEN r.excluido_por IS NULL THEN 'Rotina do sistema' ELSE 'Usuário sem colaborador vinculado' END),
         COALESCE((r.origem->>'cascata')::boolean, false),
         NOT r.sem_conteudo AND r.restaurado_em IS NULL,
         r.restaurado_em
    FROM public.registros_excluidos r
   WHERE (r.empresa_id = p_empresa_id OR (v_admin AND r.empresa_id IS NULL))
     AND (v_admin OR r.tabela NOT IN ('user_roles','user_empresas','role_permissions','dp_user_roles','permissions','permissao_perfis','permissao_recursos','controle_acesso','ninebox_permissoes_homologacao','comissao_percentual_autorizados'))
     AND (p_tabela IS NULL OR r.tabela = p_tabela)
     AND (p_antes_de IS NULL OR r.id < p_antes_de)
   ORDER BY r.id DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 50), 1), 100);
END $f$;
REVOKE ALL ON FUNCTION public.listar_registros_excluidos(uuid, text, bigint, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_registros_excluidos(uuid, text, bigint, integer) TO authenticated;

-- Volta o registro e o que saiu junto com ele (mesma transação de exclusão).
CREATE OR REPLACE FUNCTION public.restaurar_registro_excluido(p_id bigint)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_alvo public.registros_excluidos; r public.registros_excluidos;
  v_cols text; v_n integer := 0; v_passada integer; v_erro text; v_admin boolean;
  c_acesso CONSTANT text[] := ARRAY['user_roles','user_empresas','role_permissions','dp_user_roles',
    'permissions','permissao_perfis','permissao_recursos','controle_acesso',
    'ninebox_permissoes_homologacao','comissao_percentual_autorizados'];
BEGIN
  SELECT * INTO v_alvo FROM public.registros_excluidos WHERE id = p_id FOR UPDATE;
  v_admin := auth.uid() IS NOT NULL AND public.is_admin(auth.uid());
  IF v_alvo.id IS NULL OR auth.uid() IS NULL
     OR NOT (CASE WHEN v_alvo.empresa_id IS NULL THEN v_admin ELSE public.pode_gerir_rh(v_alvo.empresa_id) END)
     OR (v_alvo.tabela = ANY (c_acesso) AND NOT v_admin) THEN
    RAISE EXCEPTION 'Registro não encontrado ou sem permissão para restaurar' USING ERRCODE = '42501';
  END IF;
  IF v_alvo.sem_conteudo THEN
    RAISE EXCEPTION 'Credencial excluída não volta: cadastre uma nova' USING ERRCODE = 'P0001';
  END IF;
  IF v_alvo.restaurado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Este registro já foi restaurado' USING ERRCODE = 'P0001';
  END IF;

  -- Alvo primeiro; depois as cascatas do lote, em até 5 passadas (pai antes de filho).
  FOR v_passada IN 0..5 LOOP
    FOR r IN
      SELECT * FROM public.registros_excluidos e
       WHERE e.restaurado_em IS NULL AND NOT e.sem_conteudo
         AND CASE WHEN v_passada = 0 THEN e.id = p_id
                  ELSE e.lote = v_alvo.lote AND e.origem ? 'cascata' AND NOT (v_alvo.origem ? 'cascata')
                   AND (v_admin OR (e.empresa_id = v_alvo.empresa_id AND e.tabela <> ALL (c_acesso))) END
       ORDER BY e.id FOR UPDATE
    LOOP
      SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum) INTO v_cols
        FROM pg_attribute a
       WHERE a.attrelid = to_regclass(format('public.%I', r.tabela)) AND a.attnum > 0
         AND NOT a.attisdropped AND a.attgenerated = '' AND r.dados ? a.attname::text;
      BEGIN
        EXECUTE format('INSERT INTO public.%1$I (%2$s) OVERRIDING SYSTEM VALUE SELECT %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1)', r.tabela, v_cols)
          USING r.dados;
        UPDATE public.registros_excluidos SET restaurado_em = now(), restaurado_por = auth.uid() WHERE id = r.id;
        v_n := v_n + 1;
      EXCEPTION WHEN foreign_key_violation OR unique_violation OR check_violation OR not_null_violation THEN
        IF v_passada = 0 THEN
          v_erro := CASE SQLSTATE
            WHEN '23503' THEN 'O cadastro ao qual este registro pertence também foi excluído: restaure-o primeiro'
            WHEN '23505' THEN 'Já existe um registro ativo igual a este'
            ELSE 'As regras atuais do cadastro não aceitam mais este registro' END;
          RAISE EXCEPTION '%', v_erro USING ERRCODE = 'P0001';
        END IF;
      END;
    END LOOP;
  END LOOP;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.restaurar_registro_excluido(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurar_registro_excluido(bigint) TO authenticated;

-- Arquivos do cofre: usuário não apaga. Fica só a foto do próprio perfil e a
-- imagem gerada de treinamento, que são substituídas e não são documento.
DO $s$
DECLARE p record;
BEGIN
  IF to_regclass('storage.objects') IS NULL THEN RETURN; END IF;
  FOR p IN SELECT policyname FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd = 'DELETE'
              AND policyname NOT IN ('pol_avatars_delete_owner', 'training_images_delete_admin')
  LOOP EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname); END LOOP;
END $s$;
