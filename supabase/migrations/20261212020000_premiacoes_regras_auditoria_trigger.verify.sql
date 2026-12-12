DO $$
DECLARE
  v_tgname text;
BEGIN
  SELECT t.tgname INTO v_tgname
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
   WHERE NOT t.tgisinternal
     AND c.relname = 'premiacoes_regras'
     AND t.tgname = 'tr_auditoria_premiacoes_regras';

  IF v_tgname IS NULL THEN
    RAISE EXCEPTION 'trigger tr_auditoria_premiacoes_regras não foi criado em premiacoes_regras';
  END IF;
END $$;
