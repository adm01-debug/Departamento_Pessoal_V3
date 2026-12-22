-- QA-042 — a api_key da Evolution API sai do texto puro e do navegador.
--
-- Hoje a credencial da instância de WhatsApp de cada empresa mora em
-- `whatsapp_config.api_key` em claro, a policy libera SELECT para admin/RH e a
-- tela lê com `select('*')`: qualquer admin/RH abre o DevTools e leva a chave.
-- Isso contradiz o que o próprio código promete ("a chave nunca sai do
-- servidor") e deixa o segredo legível em backup/dump.
--
-- Esta migration (parte 1 de 2 — a parte 2, `SET api_key = NULL`, só entra
-- depois de confirmado que nada mais lê a coluna em claro):
--   (a) acrescenta `api_key_encrypted` e copia para lá o valor existente,
--       cifrado com o MESMO cofre dos dados bancários
--       (`encrypt_dados_bancarios`, chave em vault `dados_bancarios_key`);
--   (b) tira SELECT de `api_key`/`api_key_encrypted` do navegador no nível da
--       tabela (grant por coluna) — a policy continua decidindo QUAIS linhas,
--       o grant decide QUAIS colunas. O formulário passa a ler por
--       `whatsapp_config_publica()`, que devolve só o booleano "chave
--       configurada";
--   (c) cria `salvar_whatsapp_config(...)`, SECURITY DEFINER, que cifra no
--       servidor e só grava a chave quando o chamador manda uma nova;
--   (d) bloqueia escrita direta de `api_key`/`api_key_encrypted` por
--       anon/authenticated via trigger (o PostgREST não respeita grant de
--       coluna em INSERT/UPDATE junto com DEFAULT, então a trava vai no trigger);
--   (e) inclui as duas colunas em `SECRET_COLUMNS` da ponte externa.
--
-- Idempotente: `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE` e backfill só
-- para quem ainda não tem cifra. Fail-closed em bloco DO.

BEGIN;

ALTER TABLE public.whatsapp_config
  ADD COLUMN IF NOT EXISTS api_key_encrypted text;

COMMENT ON COLUMN public.whatsapp_config.api_key_encrypted IS
  'api_key da Evolution API cifrada (QA-042). A coluna legada api_key fica NULL depois da parte 2 da migração.';

-- Backfill: só quem tem chave em claro e ainda não tem cifra. Se o cofre não
-- estiver configurado, a migration aborta de propósito (nada de deixar a chave
-- em claro "até depois").
UPDATE public.whatsapp_config
   SET api_key_encrypted = public.encrypt_dados_bancarios(api_key)
 WHERE api_key IS NOT NULL
   AND length(api_key) > 0
   AND api_key_encrypted IS NULL;

-- (b) Colunas do segredo fora do alcance de anon/authenticated.
-- REVOKE de coluna NÃO anula o privilégio herdado da tabela inteira (o
-- `GRANT ALL ... TO anon, authenticated` do canônico): é preciso revogar o
-- privilégio de tabela e devolver só as colunas não secretas.
REVOKE SELECT, INSERT, UPDATE ON public.whatsapp_config FROM anon;
REVOKE SELECT, INSERT, UPDATE ON public.whatsapp_config FROM authenticated;
-- `id` e `updated_at` ficam de fora do GRANT de coluna de propósito: a versão
-- com `id` também precisa sair, então o SELECT é concedido coluna a coluna
-- abaixo. `updated_at` entra porque o formulário mostra o "atualizado em".
GRANT SELECT (id, empresa_id, instancia_url, instancia_nome, status,
              notificar_ponto, notificar_ferias, notificar_holerite,
              created_at, updated_at)
  ON public.whatsapp_config TO authenticated;
-- Escrita de coluna solta é concedida, mas quem manda no conteúdo secreto é o
-- trigger da parte (d); a via suportada é `salvar_whatsapp_config`.
GRANT UPDATE (instancia_url, instancia_nome, status,
              notificar_ponto, notificar_ferias, notificar_holerite)
  ON public.whatsapp_config TO authenticated;

-- (c) Leitura segura para a tela: nunca devolve o segredo.
CREATE OR REPLACE FUNCTION public.whatsapp_config_publica()
RETURNS TABLE (
  id uuid,
  empresa_id uuid,
  instancia_url text,
  instancia_nome text,
  status text,
  notificar_ponto boolean,
  notificar_ferias boolean,
  notificar_holerite boolean,
  chave_configurada boolean,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $fn$
  -- SECURITY INVOKER de propósito: a RLS de whatsapp_config continua decidindo
  -- quais linhas o chamador enxerga. Esta função só evita a coluna secreta.
  SELECT c.id, c.empresa_id, c.instancia_url, c.instancia_nome, c.status,
         c.notificar_ponto, c.notificar_ferias, c.notificar_holerite,
         (COALESCE(c.api_key_encrypted, c.api_key) IS NOT NULL) AS chave_configurada,
         c.updated_at
    FROM public.whatsapp_config c;
$fn$;

REVOKE ALL ON FUNCTION public.whatsapp_config_publica() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.whatsapp_config_publica() TO authenticated, service_role;

-- (c) Gravação com cifra no servidor. `_api_key` NULL/vazio = "manter a chave
-- atual" (o upsert antigo gravava string vazia e derrubava o envio — QA-041).
CREATE OR REPLACE FUNCTION public.salvar_whatsapp_config(
  _empresa_id uuid,
  _instancia_url text,
  _instancia_nome text,
  _api_key text DEFAULT NULL,
  _habilitado boolean DEFAULT true,
  _notificar_ponto boolean DEFAULT false,
  _notificar_ferias boolean DEFAULT false,
  _notificar_holerite boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_chave_enc text;
BEGIN
  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'empresa obrigatoria' USING ERRCODE = '22023';
  END IF;
  IF NOT public.pode_gerir_rh(_empresa_id) THEN
    RAISE EXCEPTION 'sem permissao para gerir a configuracao de WhatsApp desta empresa'
      USING ERRCODE = '42501';
  END IF;

  IF _api_key IS NOT NULL AND length(btrim(_api_key)) > 0 THEN
    v_chave_enc := public.encrypt_dados_bancarios(btrim(_api_key));
  END IF;

  INSERT INTO public.whatsapp_config AS c (
    empresa_id, instancia_url, instancia_nome, api_key, api_key_encrypted, status,
    notificar_ponto, notificar_ferias, notificar_holerite
  )
  VALUES (
    _empresa_id, _instancia_url, _instancia_nome, NULL, v_chave_enc,
    CASE WHEN _habilitado THEN 'desconectado' ELSE 'desabilitado' END,
    _notificar_ponto, _notificar_ferias, _notificar_holerite
  )
  ON CONFLICT (empresa_id) DO UPDATE
     SET instancia_url        = COALESCE(EXCLUDED.instancia_url, c.instancia_url),
         instancia_nome       = COALESCE(EXCLUDED.instancia_nome, c.instancia_nome),
         -- Sem chave nova, o valor cifrado anterior fica intacto.
         api_key_encrypted    = COALESCE(EXCLUDED.api_key_encrypted, c.api_key_encrypted),
         status               = CASE WHEN COALESCE(EXCLUDED.instancia_url, c.instancia_url) IS NULL
                                     THEN c.status ELSE EXCLUDED.status END,
         notificar_ponto      = EXCLUDED.notificar_ponto,
         notificar_ferias     = EXCLUDED.notificar_ferias,
         notificar_holerite   = EXCLUDED.notificar_holerite,
         updated_at           = now();

  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.salvar_whatsapp_config(uuid, text, text, text, boolean, boolean, boolean, boolean)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_whatsapp_config(uuid, text, text, text, boolean, boolean, boolean, boolean)
  TO authenticated, service_role;

-- (d) Espelho de serviço: quem atende o browser é a edge `whatsapp-config`;
-- ela lê a chave cifrada pelo `service_role` e decifra no servidor.
CREATE OR REPLACE FUNCTION public.whatsapp_config_chave(_empresa_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_enc text;
  v_plain text;
BEGIN
  SELECT c.api_key_encrypted, c.api_key INTO v_enc, v_plain
    FROM public.whatsapp_config c
   WHERE c.empresa_id = _empresa_id;

  IF v_enc IS NOT NULL THEN
    RETURN public.decrypt_dados_bancarios(v_enc);
  END IF;
  -- Janela da migração: empresas que ainda não foram cifradas.
  RETURN v_plain;
END;
$fn$;

REVOKE ALL ON FUNCTION public.whatsapp_config_chave(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_config_chave(uuid) TO service_role;

-- (d) Bloqueio de escrita direta das colunas secretas pelo PostgREST.
CREATE OR REPLACE FUNCTION public.whatsapp_config_protege_segredo()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  -- service_role e chamadas sem JWT (cron, migrations) passam direto.
  IF current_setting('request.jwt.claim.role', true) IN ('service_role')
     OR current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.api_key IS NOT NULL OR NEW.api_key_encrypted IS NOT NULL THEN
      RAISE EXCEPTION 'api_key de whatsapp_config so e gravavel por salvar_whatsapp_config()'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.api_key IS DISTINCT FROM OLD.api_key
     OR NEW.api_key_encrypted IS DISTINCT FROM OLD.api_key_encrypted THEN
    RAISE EXCEPTION 'api_key de whatsapp_config so e gravavel por salvar_whatsapp_config()'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS whatsapp_config_protege_segredo ON public.whatsapp_config;
CREATE TRIGGER whatsapp_config_protege_segredo
  BEFORE INSERT OR UPDATE ON public.whatsapp_config
  FOR EACH ROW EXECUTE FUNCTION public.whatsapp_config_protege_segredo();

-- (e) Verificação fail-closed.
DO $qa042$
DECLARE
  v_cols int;
  v_abertas int;
BEGIN
  SELECT count(*) INTO v_cols
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'whatsapp_config'
     AND column_name IN ('api_key', 'api_key_encrypted');
  IF v_cols <> 2 THEN
    RAISE EXCEPTION 'QA-042: colunas de api_key ausentes em whatsapp_config (achou %)', v_cols;
  END IF;

  SELECT count(*) INTO v_abertas
    FROM information_schema.column_privileges
   WHERE table_schema = 'public'
     AND table_name = 'whatsapp_config'
     AND column_name IN ('api_key', 'api_key_encrypted')
     AND grantee IN ('anon', 'authenticated')
     AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE');
  IF v_abertas > 0 THEN
    RAISE EXCEPTION 'QA-042: api_key ainda exposta ao browser (% privilegio(s) de coluna)', v_abertas;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgname = 'whatsapp_config_protege_segredo'
       AND tgrelid = 'public.whatsapp_config'::regclass
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'QA-042: trigger de protecao da api_key nao criada';
  END IF;

  IF has_function_privilege('anon', 'public.salvar_whatsapp_config(uuid, text, text, text, boolean, boolean, boolean, boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-042: salvar_whatsapp_config executavel por anon';
  END IF;
  IF has_function_privilege('authenticated', 'public.whatsapp_config_chave(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-042: whatsapp_config_chave executavel por authenticated';
  END IF;
END;
$qa042$;

COMMIT;
