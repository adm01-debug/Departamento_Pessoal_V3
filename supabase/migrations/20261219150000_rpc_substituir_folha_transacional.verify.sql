DO $verify$
DECLARE
  v_sig text;
  v_secdef boolean;
BEGIN
  FOREACH v_sig IN ARRAY ARRAY[
    'public.qa198_folha_cabecalho(uuid,text,text,jsonb,integer,uuid)',
    'public.qa198_folha_itens(uuid,jsonb,uuid[])',
    'public.qa198_folha_consolidar(uuid,jsonb,integer,integer,uuid,jsonb)',
    'public.qa198_folha_esta_completa(uuid)'
  ] LOOP
    IF to_regprocedure(v_sig) IS NULL THEN
      RAISE EXCEPTION 'QA-198: funcao ausente: %', v_sig;
    END IF;
    SELECT prosecdef INTO v_secdef
      FROM pg_proc
     WHERE oid = to_regprocedure(v_sig)::oid;
    IF NOT v_secdef THEN
      RAISE EXCEPTION 'QA-198: % deveria ser SECURITY DEFINER', v_sig;
    END IF;
    IF has_function_privilege('anon', v_sig, 'EXECUTE')
       OR has_function_privilege('authenticated', v_sig, 'EXECUTE') THEN
      RAISE EXCEPTION 'QA-198: % nao deveria ser executavel por anon/authenticated', v_sig;
    END IF;
  END LOOP;

  IF NOT has_function_privilege('service_role', 'public.qa198_folha_consolidar(uuid,jsonb,integer,integer,uuid,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-198: service_role sem EXECUTE na consolidacao';
  END IF;
END
$verify$;

DO $verify_metadata$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'public.folhas_pagamento'::regclass
       AND attname = 'metadata'
       AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'QA-198: coluna public.folhas_pagamento.metadata ausente';
  END IF;
END
$verify_metadata$;
