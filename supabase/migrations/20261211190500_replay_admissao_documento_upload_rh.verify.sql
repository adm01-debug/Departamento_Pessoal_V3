-- Sidecar da 20261211190500_replay_admissao_documento_upload_rh.sql. SO
-- LEITURA.
WITH f AS (
  SELECT to_regprocedure('public.admissao_anexar_documento_rh(uuid,text,text,text,bigint)') AS rpc
), d AS (
  SELECT f.rpc
  FROM f
)
SELECT CASE
  WHEN rpc IS NULL
    THEN 'replay-admissao-upload-rh: falta a funcao public.admissao_anexar_documento_rh'
  WHEN has_function_privilege('anon', rpc, 'EXECUTE')
    THEN 'replay-admissao-upload-rh: anon consegue executar a RPC'
  WHEN NOT has_function_privilege('authenticated', rpc, 'EXECUTE')
    THEN 'replay-admissao-upload-rh: authenticated perdeu o EXECUTE da RPC'
  ELSE 'ok'
END
FROM d;