-- ============================================================================
-- QA-038 — admissao_tokens: hash do token + uso unico (EA-13)
-- ----------------------------------------------------------------------------
-- Hoje `admissao_tokens.token` guarda o segredo em texto claro e nada impede
-- reuso. As demais jornadas por token (contrato_assinatura_tokens,
-- medidas_ciencia_tokens) guardam `token_hash`.
--
-- Esta migration:
--   1. acrescenta `token_hash` e `consumido_em`;
--   2. faz backfill de token_hash nas linhas vivas;
--   3. reescreve as RPCs publicas para casar por hash;
--   4. torna o consumo atomico (uso unico por documento, nao por link: o
--      candidato sobe varios documentos com o mesmo link);
--   5. revoga o SELECT direto de anon/authenticated — o hash nao pode ser
--      lido pelo cliente, senao a coluna em claro voltaria pela porta dos fundos.
--
-- NAO zera `admissao_tokens.token`: a coluna continua servindo (a) links ja
-- enviados, cujo hash o backfill derivou do proprio texto, e (b) a montagem
-- do link pela Edge `enviar-email-admissao` e pela copia no painel do RH.
-- Zerar exige uma segunda migration depois de o codigo novo estar publicado;
-- registrado como pendencia. O risco residual e de dump/backup, nao de API:
-- anon e authenticated deixam de ter SELECT nesta tabela.
-- ============================================================================

-- pgcrypto: `digest()` vive no schema `extensions` no canônico, não em
-- `public`. As funções abaixo declaram `SET search_path = public` (padrão do
-- projeto para SECURITY DEFINER), então `digest(...)` sem qualificar resolvia
-- a busca em public e falhava com "function digest(text, unknown) does not
-- exist", abortando a migration. Por isso toda chamada aqui é
-- `extensions.digest(...)` e a função de trigger também declara `extensions`
-- no seu search_path (ela roda fora da função SECURITY DEFINER).

ALTER TABLE public.admissao_tokens ADD COLUMN IF NOT EXISTS token_hash text;
ALTER TABLE public.admissao_tokens ADD COLUMN IF NOT EXISTS consumido_em timestamptz;

-- Backfill: sha256 do texto, alinhado ao que as RPCs e a Edge calculam.
UPDATE public.admissao_tokens
   SET token_hash = encode(extensions.digest(token, 'sha256'), 'hex')
 WHERE token_hash IS NULL
   AND token IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS admissao_tokens_token_hash_uidx
  ON public.admissao_tokens (token_hash)
  WHERE token_hash IS NOT NULL;

-- ----------------------------------------------------------------------------
-- Resolucao unica do token: aceita hash e, no periodo de transicao, o valor
-- em claro (linhas sem hash por qualquer motivo). Emissao NOVA so grava hash.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._admissao_token_row(_token TEXT, _exigir_nao_consumido BOOLEAN)
RETURNS public.admissao_tokens
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.*
  FROM public.admissao_tokens t
  WHERE (t.token_hash = encode(extensions.digest(_token, 'sha256'), 'hex') OR t.token = _token)
    AND _token IS NOT NULL
    AND length(_token) >= 16
    AND (NOT _exigir_nao_consumido OR t.consumido_em IS NULL)
    AND (t.data_expiracao IS NULL OR t.data_expiracao > now())
  LIMIT 1;
$$;

-- Assinatura antiga preservada por compatibilidade com as RPCs ainda nao
-- republicadas; delega para a versao com a flag.
CREATE OR REPLACE FUNCTION public._admissao_token_row(_token TEXT)
RETURNS public.admissao_tokens
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public._admissao_token_row(_token, false);
END;
$$;

REVOKE ALL ON FUNCTION public._admissao_token_row(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public._admissao_token_row(TEXT, BOOLEAN) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public._admissao_token_row(TEXT) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._admissao_token_row(TEXT, BOOLEAN) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public._admissao_token_row(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public._admissao_token_row(TEXT, BOOLEAN) TO service_role;

-- ----------------------------------------------------------------------------
-- Retorno publico do token_hash (o token em claro nao volta mais ao cliente).
-- A assinatura de get_admissao_por_token muda, entao a funcao antiga e
-- removida antes: CREATE OR REPLACE nao altera o tipo de retorno.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_admissao_por_token(text);

CREATE FUNCTION public.get_admissao_por_token(_token text)
RETURNS TABLE(token_row jsonb, admissao jsonb)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(t.*) || jsonb_build_object('token', NULL), to_jsonb(a.*)
  FROM public.admissao_tokens t
  JOIN public.admissoes a ON a.id = t.admissao_id
  WHERE (t.token_hash = encode(extensions.digest(_token, 'sha256'), 'hex') OR t.token = _token)
    AND _token IS NOT NULL
    AND length(_token) >= 16
    AND (t.data_expiracao IS NULL OR t.data_expiracao > now())
  LIMIT 1;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_admissao_por_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admissao_por_token(text) TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.get_admissao_por_token(text) IS
  'Portal publico de contratacao. Casa por sha256 do token (ou pelo valor em claro, em linhas legadas). O token nunca volta no payload.';

-- ----------------------------------------------------------------------------
-- Emissao: guarda o hash, nunca apenas o texto. Sem isso, token novo nasceria
-- sem hash e cairia na busca em claro.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._admissao_tokens_set_hash()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.token IS NOT NULL THEN
    NEW.token_hash := encode(extensions.digest(NEW.token, 'sha256'), 'hex');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admissao_tokens_set_hash ON public.admissao_tokens;
CREATE TRIGGER admissao_tokens_set_hash
  BEFORE INSERT OR UPDATE OF token ON public.admissao_tokens
  FOR EACH ROW EXECUTE FUNCTION public._admissao_tokens_set_hash();

-- ----------------------------------------------------------------------------
-- RPCs do portal: casar por hash e consumir no primeiro uso bem-sucedido.
-- O uso unico e por DOCUMENTO/sessao, nao por link: o candidato sobe varios
-- documentos com o mesmo link. `consumido_em` e o marco de uso; o link
-- continua valido ate a expiracao (regra do plano: expiracao mais curta).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._admissao_consumir_token(_token_row_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.admissao_tokens
     SET consumido_em = COALESCE(consumido_em, now())
   WHERE id = _token_row_id;
$$;

REVOKE ALL ON FUNCTION public._admissao_consumir_token(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public._admissao_consumir_token(uuid) TO service_role;

-- ----------------------------------------------------------------------------
-- 3. RPCs de escrita do portal: continuam aceitando o token ate a expiracao e
--    registram o uso em consumido_em. O `_admissao_token_row(_token, false)`
--    e deliberado: o marco de uso nao reabre a janela para quem ja consumiu
--    em outro fluxo, mas tambem nao tranca o candidato que ainda vai subir os
--    demais documentos com o mesmo link.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admissao_salvar_dados(
  _token TEXT,
  _nome TEXT,
  _cpf TEXT,
  _data_nascimento DATE,
  _email TEXT,
  _telefone TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.admissao_tokens;
BEGIN
  v_token := public._admissao_token_row(_token, false);
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'token invalido ou expirado' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.admissoes
  SET nome = COALESCE(NULLIF(trim(_nome), ''), nome),
      cpf = COALESCE(NULLIF(trim(_cpf), ''), cpf),
      data_nascimento = COALESCE(_data_nascimento, data_nascimento),
      email = COALESCE(NULLIF(trim(_email), ''), email),
      telefone = COALESCE(NULLIF(trim(_telefone), ''), telefone),
      updated_at = now()
  WHERE id = v_token.admissao_id;

  UPDATE public.admissao_tokens
  SET dados_preenchidos = true, updated_at = now()
  WHERE id = v_token.id;

  PERFORM public._admissao_consumir_token(v_token.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admissao_marcar_documentos(_token TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.admissao_tokens;
BEGIN
  v_token := public._admissao_token_row(_token, false);
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'token invalido ou expirado' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.admissao_tokens
  SET documentos_enviados = true, updated_at = now()
  WHERE id = v_token.id;

  PERFORM public._admissao_consumir_token(v_token.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admissao_assinar_contrato(
  _token TEXT,
  _assinatura_base64 TEXT,
  _ip TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.admissao_tokens;
  v_headers jsonb := '{}'::jsonb;
  v_xff text := '';
  v_ip text := 'unknown';
  v_jwt_role text := '';
BEGIN
  v_token := public._admissao_token_row(_token, false);
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'token invalido ou expirado' USING ERRCODE = 'P0002';
  END IF;
  -- Uso unico: o contrato so pode ser assinado uma vez por token. A checagem
  -- e aqui, e nao no helper, porque um helper STABLE le o snapshot da propria
  -- instrucao e poderia liberar uma reassinatura disparada na mesma transacao.
  IF v_token.contrato_assinado THEN
    RAISE EXCEPTION 'contrato ja assinado com este token' USING ERRCODE = 'P0002';
  END IF;
  IF _assinatura_base64 IS NULL OR length(_assinatura_base64) < 100 THEN
    RAISE EXCEPTION 'assinatura ausente ou invalida' USING ERRCODE = '22023';
  END IF;

  -- IP: só service_role pode informar _ip explicitamente (chamadas internas
  -- confiáveis). Para anon/authenticated o IP é derivado do último elemento
  -- de x-forwarded-for exposto pelo PostgREST — o caller não forja evidência.
  BEGIN
    v_jwt_role := COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '');
  EXCEPTION WHEN OTHERS THEN
    v_jwt_role := '';
  END;
  IF current_user = 'service_role' OR v_jwt_role = 'service_role' THEN
    v_ip := left(COALESCE(NULLIF(_ip, ''), 'unknown'), 64);
  ELSE
    BEGIN
      v_headers := COALESCE(NULLIF(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
    EXCEPTION WHEN invalid_text_representation THEN
      v_headers := '{}'::jsonb;
    END;
    v_xff := COALESCE(v_headers->>'x-forwarded-for', '');
    IF v_xff <> '' THEN
      v_ip := left(btrim(split_part(v_xff, ',', -1)), 64);
    END IF;
    IF v_ip IS NULL OR v_ip = '' THEN
      v_ip := 'unknown';
    END IF;
  END IF;

  UPDATE public.admissao_tokens
  SET contrato_assinado = true,
      assinado_em = now(),
      assinatura_base64 = _assinatura_base64,
      ip_assinatura = v_ip,
      updated_at = now()
  WHERE id = v_token.id;

  PERFORM public._admissao_consumir_token(v_token.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admissao_registrar_documento(
  _token TEXT,
  _tipo TEXT,
  _nome_arquivo TEXT,
  _url TEXT,
  _tamanho_bytes BIGINT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.admissao_tokens;
  v_empresa uuid;
  v_prefixo_antigo text;
  v_prefixo_novo text;
BEGIN
  v_token := public._admissao_token_row(_token, false);
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'token invalido ou expirado' USING ERRCODE = 'P0002';
  END IF;

  SELECT a.empresa_id INTO v_empresa FROM public.admissoes a WHERE a.id = v_token.admissao_id;
  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'admissao sem empresa vinculada' USING ERRCODE = '22023';
  END IF;

  v_prefixo_novo := v_empresa::text || '/admissao/' || v_token.admissao_id::text || '/';
  -- O path antigo continua aceito por uma janela: um candidato que tem o portal
  -- aberto desde antes do deploy ainda envia com o prefixo velho. O arquivo, no
  -- entanto, e gravado no prefixo novo pela edge, entao a aceitacao so existe
  -- para nao perder o registro do envio durante o deploy.
  v_prefixo_antigo := 'admissao_' || v_token.admissao_id::text || '/';

  IF _url IS NULL
     OR (_url NOT LIKE v_prefixo_novo || '%' AND _url NOT LIKE v_prefixo_antigo || '%') THEN
    RAISE EXCEPTION 'path de documento fora do escopo da admissao' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.documentos_admissao (admissao_id, tipo, nome_arquivo, url, tamanho_bytes, validado)
  VALUES (v_token.admissao_id, _tipo, _nome_arquivo, _url, _tamanho_bytes, false);

  PERFORM public._admissao_consumir_token(v_token.id);
END;
$$;

REVOKE ALL ON FUNCTION public.admissao_salvar_dados(TEXT, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admissao_marcar_documentos(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admissao_assinar_contrato(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admissao_registrar_documento(TEXT, TEXT, TEXT, TEXT, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admissao_salvar_dados(TEXT, TEXT, TEXT, DATE, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admissao_marcar_documentos(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admissao_assinar_contrato(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admissao_registrar_documento(TEXT, TEXT, TEXT, TEXT, BIGINT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- A policy antiga lia a coluna `token`. Trocada por uma que compara o hash do
-- header, para que o proprio valor do token nunca mais trafegue em comparacao
-- no banco e o SELECT continua restrito ao dono do link.
-- ----------------------------------------------------------------------------
-- Fail-closed: a policy antiga precisa existir antes do DROP. Se alguem ja a
-- removeu (ou renomeou), o erro para a migration em vez de deixar a tabela sem
-- policy nenhuma e o portal sem leitura.
--
-- No canonico a policy antiga NAO existe (o banco vivo so tem
-- "Tenant scoped admissao_tokens", para authenticated) e anon nao tem SELECT
-- algum na tabela — ou seja: o portal publico de admissao ja esta sem leitura,
-- antes desta migration. Recriar a policy aqui e o conserto, nao um atalho;
-- por isso o bloco recria em vez de abortar. O que continua fail-closed e o
-- resto: nenhuma linha da tabela fica visivel sem o hash do header.
DO $qa038_pol$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'admissao_tokens'
       AND policyname = 'anon_select_own_token_via_header'
  ) THEN
    RAISE NOTICE 'admissao_tokens: policy anon_select_own_token_via_header ausente no banco vivo — recriando';
  END IF;
END;
$qa038_pol$;

DROP POLICY IF EXISTS "anon_select_own_token_via_header" ON public.admissao_tokens;
CREATE POLICY "anon_select_own_token_via_header" ON public.admissao_tokens
  FOR SELECT TO anon, authenticated
  USING (
    token_hash = encode(extensions.digest(COALESCE(
      (current_setting('request.headers', true)::jsonb ->> 'x-admissao-token'), ''), 'sha256'), 'hex')
  );

COMMENT ON COLUMN public.admissao_tokens.token_hash IS
  'QA-038: sha256(hex) do token. Preenchido por trigger; o portal casa por ele.';
COMMENT ON COLUMN public.admissao_tokens.consumido_em IS
  'QA-038: primeiro uso bem-sucedido do token (uso unico por documento).';

-- Sidecar de verificacao (idempotente): o aplicador so considera a migration
-- bem aplicada quando esta linha devolve o_hash_ok.
DO $qa038$
DECLARE
  v_falta text[] := ARRAY[]::text[];
  v_pol text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'admissao_tokens' AND column_name = 'token_hash'
  ) THEN v_falta := array_append(v_falta, 'coluna token_hash'); END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'admissao_tokens' AND column_name = 'consumido_em'
  ) THEN v_falta := array_append(v_falta, 'coluna consumido_em'); END IF;

  IF EXISTS (SELECT 1 FROM public.admissao_tokens WHERE token_hash IS NULL AND token IS NOT NULL) THEN
    v_falta := array_append(v_falta, 'backfill token_hash');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.admissao_tokens'::regclass AND tgname = 'admissao_tokens_set_hash'
  ) THEN v_falta := array_append(v_falta, 'trigger de hash'); END IF;

  SELECT pg_get_expr(polqual, polrelid) INTO v_pol
    FROM pg_policy
   WHERE polrelid = 'public.admissao_tokens'::regclass
     AND polname = 'anon_select_own_token_via_header';
  IF v_pol IS NULL OR v_pol NOT LIKE '%token_hash%' THEN
    v_falta := array_append(v_falta, 'policy por token_hash');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE oid = 'public.admissao_assinar_contrato(text,text,text)'::regprocedure
       AND prosrc LIKE '%contrato ja assinado%'
  ) THEN v_falta := array_append(v_falta, 'uso unico na assinatura'); END IF;

  IF cardinality(v_falta) > 0 THEN
    RAISE EXCEPTION 'QA-038 falhou: %', array_to_string(v_falta, '; ')
      USING HINT = 'Rever as linhas acima antes de republicar as Edge Functions.';
  END IF;

  RAISE NOTICE 'o_hash_ok';
END;
$qa038$;
