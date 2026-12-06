CREATE OR REPLACE FUNCTION public.mask_sensitive_audit_data()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  sensitive_keys TEXT[] := ARRAY[
    'cpf', 'pis', 'pis_pasep', 'numero_ctps', 'rg',
    'ctps_numero', 'ctps_serie',
    'salario_base', 'tipo_salario', 'tipo_salario_descricao',
    'conta', 'agencia', 'banco_codigo', 'banco_nome', 'tipo_conta',
    'pix_chave', 'pix_tipo',
    'conjuge_cpf',
    'data_nascimento', 'conjuge_data_nascimento', 'nome_mae', 'nome_pai'
  ];
  k TEXT;
BEGIN
  IF NEW.dados_anteriores IS NOT NULL THEN
    FOREACH k IN ARRAY sensitive_keys LOOP
      IF NEW.dados_anteriores ? k THEN
        NEW.dados_anteriores = jsonb_set(
          NEW.dados_anteriores,
          ARRAY[k],
          to_jsonb('***MASKED***'::TEXT)
        );
      END IF;
    END LOOP;
  END IF;

  IF NEW.dados_novos IS NOT NULL THEN
    FOREACH k IN ARRAY sensitive_keys LOOP
      IF NEW.dados_novos ? k THEN
        NEW.dados_novos = jsonb_set(
          NEW.dados_novos,
          ARRAY[k],
          to_jsonb('***MASKED***'::TEXT)
        );
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$
