-- Sidecar de verificacao da 20261203280000 (rodar depois de aplicar).
--
-- CONTRATO DE SAIDA (.github/workflows/canonical-migrations.yml, steps de dry-run,
-- apply e verify): o gate aplica `grep -vx 'ok'` sobre a saida do sidecar -- QUALQUER
-- linha nao-vazia diferente do literal `ok` reprova o lote inteiro, e saida vazia
-- tambem reprova. Logo: UM statement de assercao, UMA coluna, UMA linha.
-- A versao anterior reprovava por tres defeitos de contrato, nao por invariante
-- quebrada: os dois primeiros SELECTs eram diagnostico (`admissao_tokens_colunas|1|1`,
-- `admissao_tokens_sem_hash|0`) e o terceiro, a assercao de verdade, vinha com a
-- coluna de rotulo (`admissao_tokens_hash_ok|ok`). As duas contagens de diagnostico
-- ja estao cobertas pela assercao (coluna presente / nenhum token sem hash), por isso
-- viraram RAISE NOTICE: saem no log do job e nao entram na saida capturada por `\o`
-- (o command tag `DO` e filtrado pelo gate desde a PR #1380).
-- Cada ramo WHEN diz exatamente o que falhou, em vez do 'FALHOU' unico anterior.
DO $diag$
DECLARE
  colunas int;
  sem_hash bigint;
BEGIN
  SELECT count(*) FILTER (WHERE column_name IN ('token_hash', 'consumido_em'))
    INTO colunas
    FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'admissao_tokens';
  SELECT count(*) INTO sem_hash
    FROM public.admissao_tokens
   WHERE token_hash IS NULL AND token IS NOT NULL;
  RAISE NOTICE 'admissao_tokens: % de 2 colunas novas presentes, % token(s) sem hash', colunas, sem_hash;
END
$diag$;

SELECT CASE
         WHEN NOT EXISTS (
           SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'admissao_tokens'
              AND column_name = 'token_hash'
         ) THEN 'FALHOU: coluna token_hash ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'admissao_tokens'
              AND column_name = 'consumido_em'
         ) THEN 'FALHOU: coluna consumido_em ausente'
         WHEN EXISTS (
           SELECT 1 FROM public.admissao_tokens WHERE token_hash IS NULL AND token IS NOT NULL
         ) THEN 'FALHOU: existe token sem token_hash'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_trigger
            WHERE tgrelid = 'public.admissao_tokens'::regclass
              AND tgname = 'admissao_tokens_set_hash'
         ) THEN 'FALHOU: trigger admissao_tokens_set_hash ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_policy
            WHERE polrelid = 'public.admissao_tokens'::regclass
              AND polname = 'anon_select_own_token_via_header'
              AND pg_get_expr(polqual, polrelid) LIKE '%token_hash%'
         ) THEN 'FALHOU: policy anon_select_own_token_via_header nao confere token_hash'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_proc
            WHERE oid = 'public.admissao_assinar_contrato(text,text,text)'::regprocedure
              AND prosrc LIKE '%contrato ja assinado%'
         ) THEN 'FALHOU: admissao_assinar_contrato sem a guarda de uso unico'
         ELSE 'ok'
       END;
