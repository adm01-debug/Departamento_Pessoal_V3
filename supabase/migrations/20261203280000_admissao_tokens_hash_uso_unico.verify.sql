-- Sidecar de verificacao da 20261203280000 (rodar depois de aplicar).
SELECT 'admissao_tokens_colunas' AS checagem,
       count(*) FILTER (WHERE column_name = 'token_hash') AS hash,
       count(*) FILTER (WHERE column_name = 'consumido_em') AS consumido
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'admissao_tokens';

SELECT 'admissao_tokens_sem_hash' AS checagem, count(*) AS linhas
  FROM public.admissao_tokens
 WHERE token_hash IS NULL AND token IS NOT NULL;

SELECT 'admissao_tokens_hash_ok' AS checagem,
       CASE
         WHEN EXISTS (
           SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'admissao_tokens'
              AND column_name = 'token_hash'
         )
         AND EXISTS (
           SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'admissao_tokens'
              AND column_name = 'consumido_em'
         )
         AND NOT EXISTS (
           SELECT 1 FROM public.admissao_tokens WHERE token_hash IS NULL AND token IS NOT NULL
         )
         AND EXISTS (
           SELECT 1 FROM pg_trigger
            WHERE tgrelid = 'public.admissao_tokens'::regclass
              AND tgname = 'admissao_tokens_set_hash'
         )
         AND EXISTS (
           SELECT 1 FROM pg_policy
            WHERE polrelid = 'public.admissao_tokens'::regclass
              AND polname = 'anon_select_own_token_via_header'
              AND pg_get_expr(polqual, polrelid) LIKE '%token_hash%'
         )
         AND EXISTS (
           SELECT 1 FROM pg_proc
            WHERE oid = 'public.admissao_assinar_contrato(text,text,text)'::regprocedure
              AND prosrc LIKE '%contrato ja assinado%'
         )
         THEN 'ok'
         ELSE 'FALHOU'
       END;
