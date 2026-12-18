-- Conserta public.medida_verificar_ciencia_hash(text).
--
-- CAUSA: o corpo da função procura `mct.hash_comprovante` em
-- public.medidas_ciencia_tokens, coluna que não existe nessa tabela. O hash
-- SHA-256 da ciência é gravado por medida_registrar_ciencia_publica em
-- `assinatura_hash`. Como o corpo de uma função PL/pgSQL só é planejado na
-- execução, a função foi criada sem erro e falha em TODA chamada com
-- 42703 (column mct.hash_comprovante does not exist).
--
-- EFEITO EM PRODUÇÃO: a tela pública /ciencia-medida/:token entrega ao
-- colaborador o hash e manda "guarde este código, ele comprova a integridade
-- do registro nos termos da MP 2.200-2/2001" — e não havia como verificar
-- esse código em lugar nenhum: a única RPC de verificação estava quebrada.
--
-- Esta migration só troca o nome da coluna no SELECT. Assinatura, retorno,
-- SECURITY DEFINER, search_path e grants (anon, authenticated, service_role)
-- seguem iguais — CREATE OR REPLACE preserva os grants existentes.

DO $migration$
BEGIN
  -- Fail-closed: confirma o estado vivo antes de reescrever. Se a tabela já
  -- tiver ganhado `hash_comprovante`, a premissa desta migration está errada
  -- e é melhor falhar do que trocar a coluna certa pela errada.
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'medidas_ciencia_tokens'
      AND column_name = 'assinatura_hash'
  ) THEN
    RAISE EXCEPTION
      'Migration esperava public.medidas_ciencia_tokens.assinatura_hash e não encontrou -- confirmar ao vivo antes de reaplicar.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'medidas_ciencia_tokens'
      AND column_name = 'hash_comprovante'
  ) THEN
    RAISE EXCEPTION
      'public.medidas_ciencia_tokens agora tem hash_comprovante -- a premissa desta migration mudou, revisar antes de reaplicar.';
  END IF;
END
$migration$;

CREATE OR REPLACE FUNCTION public.medida_verificar_ciencia_hash(p_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT public.check_ciencia_rate_limit('medida_verificar_ciencia_hash', left(p_hash, 12)) THEN
    RAISE EXCEPTION 'rate_limit_exceeded'
      USING HINT = 'Muitas tentativas. Aguarde 10 minutos.';
  END IF;

  SELECT jsonb_build_object(
    'valid', true,
    'medida_id', md.id,
    'tipo', md.tipo,
    'data_ocorrencia', md.data_ocorrencia,
    'empresa_nome', e.nome_fantasia,
    'acao', mct.acao,
    'data_ciencia', mct.used_at,
    'ip_mascarado', host(set_masklen(mct.ip_address::CIDR, 24))
  ) INTO v_result
  FROM public.medidas_ciencia_tokens mct
  JOIN public.medidas_disciplinares md ON md.id = mct.medida_id
  JOIN public.empresas e ON e.id = md.empresa_id
  WHERE mct.assinatura_hash = p_hash
    AND mct.used_at IS NOT NULL;

  IF v_result IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'hash_not_found');
  END IF;

  RETURN v_result;
END;
$function$;
