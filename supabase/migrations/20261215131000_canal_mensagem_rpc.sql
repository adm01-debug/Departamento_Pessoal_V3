-- Superficie da tela para o canal de mensagem (decisao do dono, 14/12/2026):
-- Zapp Web V2 e o canal de toda mensagem a colaborador; o WhatsApp pessoal
-- fica como reserva autorizada.
--
-- Por que RPC e nao SELECT direto: a tela le o estado de whatsapp_config por
-- `whatsapp_config_publica()` (coluna secreta fora do alcance do navegador) e
-- grava por `salvar_whatsapp_config()` (cifra no servidor). As colunas novas
-- entram pelo mesmo caminho, em vez de abrir a tabela para o browser.
--
-- Toda assinatura antiga e mantida por padrao NULL para nao quebrar quem ja
-- chama as RPCs (a edge whatsapp-config envia os parametros novos; qualquer
-- outro chamador pode omiti-los e a configuracao anterior segue valendo).

-- DROP antes do CREATE: 20261215131000 muda o RETURNS TABLE (acrescenta
-- canal_mensagem e permitir_whatsapp_pessoal), e CREATE OR REPLACE nao
-- aceita troca de tipo de retorno. Falhou no validate 50121097777:
--   ERROR: cannot change return type of existing function
--   HINT: Use DROP FUNCTION whatsapp_config_publica() first.
-- O DROP e idempotente e o GRANT volta abaixo.
DROP FUNCTION IF EXISTS public.whatsapp_config_publica();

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
  canal_mensagem text,
  permitir_whatsapp_pessoal boolean,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $fn$
  -- SECURITY INVOKER de proposito: a RLS de whatsapp_config continua decidindo
  -- quais linhas o chamador enxerga. Esta funcao so evita a coluna secreta.
  SELECT c.id, c.empresa_id, c.instancia_url, c.instancia_nome, c.status,
         c.notificar_ponto, c.notificar_ferias, c.notificar_holerite,
         (COALESCE(c.api_key_encrypted, c.api_key) IS NOT NULL) AS chave_configurada,
         c.canal_mensagem,
         c.permitir_whatsapp_pessoal,
         c.updated_at
    FROM public.whatsapp_config c;
$fn$;

REVOKE ALL ON FUNCTION public.whatsapp_config_publica() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.whatsapp_config_publica() TO authenticated, service_role;

-- Troca de assinatura: o PostgREST resolve por nome + argumentos, entao a
-- versao de 8 parametros precisa sair explicitamente, senao convivem duas.
DROP FUNCTION IF EXISTS public.salvar_whatsapp_config(uuid, text, text, text, boolean, boolean, boolean, boolean);

CREATE OR REPLACE FUNCTION public.salvar_whatsapp_config(
  _empresa_id uuid,
  _instancia_url text,
  _instancia_nome text,
  _api_key text DEFAULT NULL,
  _habilitado boolean DEFAULT true,
  _notificar_ponto boolean DEFAULT false,
  _notificar_ferias boolean DEFAULT false,
  _notificar_holerite boolean DEFAULT false,
  _canal_mensagem text DEFAULT NULL,
  _permitir_whatsapp_pessoal boolean DEFAULT NULL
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
  IF _canal_mensagem IS NOT NULL AND _canal_mensagem NOT IN ('zapp', 'evolution', 'auto') THEN
    RAISE EXCEPTION 'canal de mensagem invalido: %', _canal_mensagem USING ERRCODE = '22023';
  END IF;

  IF _api_key IS NOT NULL AND length(btrim(_api_key)) > 0 THEN
    v_chave_enc := public.encrypt_dados_bancarios(btrim(_api_key));
  END IF;

  INSERT INTO public.whatsapp_config AS c (
    empresa_id, instancia_url, instancia_nome, api_key, api_key_encrypted, status,
    notificar_ponto, notificar_ferias, notificar_holerite,
    canal_mensagem, permitir_whatsapp_pessoal
  )
  VALUES (
    _empresa_id, _instancia_url, _instancia_nome, NULL, v_chave_enc,
    CASE WHEN _habilitado THEN 'desconectado' ELSE 'desabilitado' END,
    _notificar_ponto, _notificar_ferias, _notificar_holerite,
    COALESCE(_canal_mensagem, 'auto'),
    COALESCE(_permitir_whatsapp_pessoal, true)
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
         canal_mensagem       = EXCLUDED.canal_mensagem,
         permitir_whatsapp_pessoal = EXCLUDED.permitir_whatsapp_pessoal,
         updated_at           = now();

  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.salvar_whatsapp_config(uuid, text, text, text, boolean, boolean, boolean, boolean, text, boolean)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_whatsapp_config(uuid, text, text, text, boolean, boolean, boolean, boolean, text, boolean)
  TO authenticated, service_role;
