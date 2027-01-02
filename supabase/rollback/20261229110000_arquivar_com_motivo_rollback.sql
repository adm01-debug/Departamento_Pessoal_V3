-- Desfaz 20261229110000_arquivar_com_motivo.sql: o DELETE nas telas volta a nao pedir motivo, e a
-- lista de excluidos volta sem a coluna motivo.
--
-- O QUE PERDE: a exigencia de motivo ao excluir pelas telas (arquivar_registro, tabelas_que_pedem_motivo
-- e o gatilho aa_motivo_ao_arquivar) e a coluna motivo na lista de excluidos.
--
-- O QUE NAO TOCA: A COLUNA registros_excluidos.motivo FICA, COM O QUE JA FOI GRAVADO. Nenhuma linha e
-- apagada. A trilha da 20261226230000 continua inteira (quem excluiu, a linha, a cascata, a volta).
--
-- AS FUNCOES arquivar_registro_excluido() E listar_registros_excluidos(uuid,text,bigint,integer)
-- VOLTAM AO CORPO DA 20261226230000 (lido da main em 01/01/2027), inclusive o retorno sem motivo:
-- o Postgres nao tira coluna de retorno com CREATE OR REPLACE, por isso a lista e recriada.

-- Primeiro a guarda: se ja houver motivo gravado, nada e desfeito. Recusa e pede para restaurar/limpar antes.
DO $c$
BEGIN
  IF EXISTS (SELECT 1 FROM public.registros_excluidos WHERE motivo IS NOT NULL) THEN
    RAISE EXCEPTION 'Ha registros_excluidos com motivo gravado; preserve-os antes de tirar a coluna motivo';
  END IF;
END $c$;

DROP FUNCTION IF EXISTS public.arquivar_registro(text, uuid, text);

-- Primeiro os gatilhos (dependem de exigir_motivo_ao_arquivar): em qualquer tabela de public que ainda
-- os tenha, sem precisar listar uma a uma.
DO $r$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.oid::regclass AS rel
             FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND g.tgname = 'aa_motivo_ao_arquivar' AND NOT g.tgisinternal
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS aa_motivo_ao_arquivar ON %s', t.rel);
  END LOOP;
END $r$;

DROP FUNCTION IF EXISTS public.exigir_motivo_ao_arquivar();
DROP FUNCTION IF EXISTS public.tabelas_que_pedem_motivo();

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

DROP FUNCTION IF EXISTS public.listar_registros_excluidos(uuid, text, bigint, integer);
CREATE FUNCTION public.listar_registros_excluidos(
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

ALTER TABLE public.registros_excluidos DROP COLUMN IF EXISTS motivo;
