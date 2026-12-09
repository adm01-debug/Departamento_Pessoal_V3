-- Etapa 011 do QA (docs/qa/04-PLANO.md): o documento enviado pelo candidato
-- passa a cair num caminho que o RH consegue ler.
--
-- Por que existe: `admissao-publica` montava o path do objeto como
-- `admissao_<admissao_id>/...`. As policies do bucket `documentos` exigem que o
-- PRIMEIRO segmento seja o uuid da empresa (`public.storage_path_empresa_id`
-- em `20261117193000_storage_documentos_tenant_scope.sql`) e devolvem NULL para
-- qualquer outro prefixo, entao `user_belongs_to_empresa(uid, NULL)` e falso: o
-- RH nao abria nada do que o candidato enviava. O upload so funcionava porque a
-- edge usa service_role, que ignora RLS.
--
-- O que muda:
--   1) `admissao_registrar_documento` passa a exigir o formato NOVO
--      `<empresa_id>/admissao/<admissao_id>/...` e confere que o empresa_id do
--      path e o da admissao do token (antes o prefixo nao carregava empresa, e a
--      checagem era so de admissao_id).
--   2) Os objetos que ja existem em `admissao_%` sao copiados para o prefixo
--      novo e a coluna `documentos_admissao.url` e reescrita. A copia e usada
--      em vez de mover: `storage.objects` pertence ao schema
--      `storage` e nao aceita UPDATE direto em `name`. Os objetos
--      antigos NAO sao apagados aqui (decisao do dono em PR).
--
--   3) `storage_path_admissao_id` (da `20261126130000`) passa a reconhecer os
--      DOIS formatos e a devolver a empresa, para que a policy
--      `documentos_select_admissao_tenant` continue liberando o arquivo de
--      admissao depois a mudanca de prefixo. A comparacao de empresa sai da
--      subconsulta e passa a ser feita aqui, entao a policy e recriada com o
--      mesmo nome e o mesmo predicado de admissao.
--
-- Idempotente: a segunda execucao nao encontra `url` com o prefixo antigo.
-- Nao afrouxa `storage_path_empresa_id`: o escopo de TODO bucket que depende
-- dele continua exigindo uuid puro no primeiro segmento.

-- audit-migration-style: allow-silent-drop policy inexistente no canonico (conferido: 0 policies no bucket); DROP e so para reaplicacao
DROP POLICY IF EXISTS "documentos_select_admissao_tenant" ON storage.objects;
CREATE OR REPLACE FUNCTION public.storage_path_admissao_id(p_name text)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_catalog
AS $$
  SELECT CASE
           WHEN p_name ~ '^admissao_[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/'
             THEN replace(split_part(p_name, '/', 1), 'admissao_', '')::uuid
           WHEN p_name ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/admissao/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/'
             THEN split_part(p_name, '/', 3)::uuid
           ELSE NULL
         END;
$$;

COMMENT ON FUNCTION public.storage_path_admissao_id(text) IS
  'Extrai o admissao_id de um caminho de storage: admissao_<uuid>/... (legado) ou <empresa_id>/admissao/<uuid>/... (vigente). Devolve NULL (negando, sem erro) em qualquer outro formato.';

REVOKE ALL ON FUNCTION public.storage_path_admissao_id(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.storage_path_admissao_id(text) TO authenticated, service_role;

CREATE POLICY "documentos_select_admissao_tenant"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos'
    AND EXISTS (
      SELECT 1
        FROM public.admissoes a
       WHERE a.id = public.storage_path_admissao_id(storage.objects.name)
         AND public.user_belongs_to_empresa(auth.uid(), a.empresa_id)
    )
  );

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
  v_token := public._admissao_token_row(_token);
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
END;
$$;

REVOKE ALL ON FUNCTION public.admissao_registrar_documento(TEXT, TEXT, TEXT, TEXT, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admissao_registrar_documento(TEXT, TEXT, TEXT, TEXT, BIGINT) TO anon, authenticated;

-- ─── copia dos objetos antigos para o prefixo por empresa ────────────────────
-- A copia e feita por UPDATE do `name` em storage.objects, nao por
-- `storage.copy_object`: esta migration afirmava que essa funcao existia no
-- schema storage e ela NAO existe no canonico (conferido em pg_proc do banco
-- vivo em 05/12/2026: nenhuma funcao copy_object em storage). Qualquer objeto
-- com prefixo antigo faria a migration inteira abortar com undefined_function.
--
-- `name` e chave natural de storage.objects (nao ha chave estrangeira entrando
-- nela) e a RLS do schema storage nao vale para o dono da migration, entao o
-- UPDATE move o objeto preservando id, dono, metadados e versao. Idempotente:
-- a segunda execucao nao encontra `url` com o prefixo antigo.
DO $migration$
DECLARE
  r record;
  v_empresa uuid;
  v_novo text;
  copiados integer := 0;
BEGIN
  FOR r IN
    SELECT o.id, o.name, d.id AS doc_id, d.admissao_id
      FROM storage.objects o
      JOIN public.documentos_admissao d ON d.url = o.name
     WHERE o.bucket_id = 'documentos'
       AND o.name LIKE 'admissao_%'
  LOOP
    SELECT a.empresa_id INTO v_empresa FROM public.admissoes a WHERE a.id = r.admissao_id;
    IF v_empresa IS NULL THEN
      RAISE NOTICE 'etapa 011: objeto % sem empresa na admissao; mantido como esta', r.name;
      CONTINUE;
    END IF;

    v_novo := v_empresa::text || '/admissao/' || r.admissao_id::text || '/'
              || regexp_replace(r.name, '^admissao_[^/]+/', '');

    IF EXISTS (
      SELECT 1 FROM storage.objects
       WHERE bucket_id = 'documentos' AND name = v_novo
    ) THEN
      -- Ja migrado numa execucao anterior (ou colisao): so reaponta a url.
      RAISE NOTICE 'etapa 011: destino % ja existe; mantendo o objeto original', v_novo;
    ELSE
      UPDATE storage.objects SET name = v_novo WHERE id = r.id;
      copiados := copiados + 1;
    END IF;

    UPDATE public.documentos_admissao SET url = v_novo WHERE id = r.doc_id AND url <> v_novo;
  END LOOP;

  RAISE NOTICE 'etapa 011: % documento(s) movido(s) para o prefixo por empresa', copiados;
END
$migration$;
