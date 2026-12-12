-- ok so se as duas colunas existem com o dominio certo e a RLS da tabela
-- continua igual: o apply nao e prova, porque ADD COLUMN com nome errado ou
-- CHECK ausente nao falham.
SELECT CASE
  WHEN count(*) FILTER (WHERE column_name = 'insalubridade_grau' AND data_type = 'text') = 1
   AND count(*) FILTER (
         WHERE column_name = 'periculosidade'
           AND data_type = 'boolean'
           AND is_nullable = 'NO'
           AND column_default = 'false'
       ) = 1
  THEN 'ok'
  ELSE 'FALHOU: colunas de adicional de risco ausentes ou com tipo/default errado'
END
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'colaboradores';

SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: CHECK de insalubridade_grau ausente (esperado colaboradores_insalubridade_grau_check)'
END
FROM pg_constraint
WHERE conrelid = 'public.colaboradores'::regclass
  AND conname = 'colaboradores_insalubridade_grau_check'
  AND contype = 'c';

SELECT CASE
  WHEN relrowsecurity THEN 'ok'
  ELSE 'FALHOU: RLS desligada em colaboradores'
END
FROM pg_class
WHERE oid = 'public.colaboradores'::regclass;

SELECT CASE
  WHEN count(*) = 4 THEN 'ok'
  ELSE 'FALHOU: policies de colaboradores mudaram (esperado 4)'
END
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'colaboradores';