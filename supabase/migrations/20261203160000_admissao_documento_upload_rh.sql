-- Etapa 011 do QA (docs/qa/04-PLANO.md), parte 2: o RH passa a poder anexar
-- documento a uma admissao.
--
-- Por que existe: o portal de admissao e anonimo por desenho, entao o candidato
-- so consegue enviar pelo token. Documento que chega por outro caminho (e-mail,
-- WhatsApp, presencial) nao tinha onde ser gravado: a tabela aceita INSERT, mas
-- nenhuma tela oferecia o envio. A RPC faz a escrita no mesmo formato do portal
-- e SO aceita admissao da empresa do usuario.
--
-- Seguranca: SECURITY DEFINER com search_path fixo, exige sessao
-- (`auth.uid()` nao nulo), exige `user_belongs_to_empresa` na empresa da
-- admissao, e valida o path `<empresa_id>/admissao/<admissao_id>/...` — o mesmo
-- contrato que as policies do bucket `documentos` exigem.

CREATE OR REPLACE FUNCTION public.admissao_anexar_documento_rh(
  _admissao_id uuid,
  _tipo text,
  _nome_arquivo text,
  _url text,
  _tamanho_bytes bigint DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_empresa uuid;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'sessao obrigatoria' USING ERRCODE = '42501';
  END IF;
  IF _tipo IS NULL OR _tipo !~ '^[a-zA-Z0-9_]{1,40}$' THEN
    RAISE EXCEPTION 'tipo de documento invalido' USING ERRCODE = '22023';
  END IF;

  SELECT a.empresa_id INTO v_empresa FROM public.admissoes a WHERE a.id = _admissao_id;
  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'admissao inexistente' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), v_empresa) THEN
    RAISE EXCEPTION 'sem acesso a admissao' USING ERRCODE = '42501';
  END IF;
  IF _url IS NULL
     OR _url NOT LIKE v_empresa::text || '/admissao/' || _admissao_id::text || '/%' THEN
    RAISE EXCEPTION 'path de documento fora do escopo da admissao' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.documentos_admissao (admissao_id, tipo, nome_arquivo, url, tamanho_bytes, validado)
  VALUES (_admissao_id, _tipo, _nome_arquivo, _url, _tamanho_bytes, false)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admissao_anexar_documento_rh(uuid, text, text, text, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admissao_anexar_documento_rh(uuid, text, text, text, bigint) TO authenticated;
