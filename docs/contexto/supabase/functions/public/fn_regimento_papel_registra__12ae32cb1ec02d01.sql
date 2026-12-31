CREATE OR REPLACE FUNCTION public.fn_regimento_papel_registra()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  -- antes de conferir a pessoa e o documento, para nao dizer a quem nao e do RH o que existe na empresa
  IF auth.uid() IS NOT NULL AND NOT COALESCE(public.pode_gerir_rh(NEW.empresa_id), false) THEN
    RAISE EXCEPTION 'Só o RH registra o regimento assinado em papel.' USING ERRCODE = '42501';
  END IF;
  -- quem registrou e quando saem do banco, nao da tela
  NEW.registrado_por := COALESCE(auth.uid(), NEW.registrado_por);
  NEW.registrado_em := now();
  IF NEW.assinado_em > (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'A data da assinatura em papel não pode ser futura.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = NEW.colaborador_id AND c.empresa_id = NEW.empresa_id)
     OR NOT EXISTS (SELECT 1 FROM public.sst_regimento_documentos d WHERE d.id = NEW.documento_id AND d.empresa_id = NEW.empresa_id AND d.status = 'PUBLICADO') THEN
    RAISE EXCEPTION 'Pessoa ou regimento vigente não encontrado nesta empresa.' USING ERRCODE = '22023';
  END IF;
  -- o anexo fica na pasta da pessoa, onde so ela e o RH abrem
  IF strpos(NEW.anexo, NEW.empresa_id::text || '/' || NEW.colaborador_id::text || '/regimento/') <> 1
     OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'documentos' AND o.name = NEW.anexo) THEN
    RAISE EXCEPTION 'Anexe o regimento assinado em papel.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END
$function$
