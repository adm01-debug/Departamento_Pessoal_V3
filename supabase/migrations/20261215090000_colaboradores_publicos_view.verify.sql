-- Sidecar da QA-153. Afirma o contrato da view: existe, e invoker, nao expoe
-- coluna sensivel, e so authenticated/service_role leem.
WITH v AS (
  SELECT c.oid, c.reloptions
  FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace
    AND c.relname = 'colaboradores_publicos'
    AND c.relkind IN ('v', 'm')
)
-- 1. A view existe.
SELECT CASE
         WHEN count(*) = 1 THEN 'ok'
         ELSE 'FALHOU: view public.colaboradores_publicos ausente'
       END
FROM v;

-- 2. security_invoker = true (sem isso a view roda como o dono e ignora RLS).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         WHEN count(*) FILTER (WHERE reloptions @> ARRAY['security_invoker=true']) = 1 THEN 'ok'
         ELSE 'FALHOU: colaboradores_publicos sem security_invoker=true — a view bypassaria a RLS'
       END
FROM pg_class
WHERE relnamespace = 'public'::regnamespace
  AND relname = 'colaboradores_publicos';

-- 3. Nenhuma coluna sensivel exposta. Lista fechada: o que NAO pode aparecer.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: coluna sensivel exposta na view: ' || string_agg(column_name, ', ' ORDER BY column_name)
       END
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'colaboradores_publicos'
  AND column_name IN (
    'cpf', 'salario_base', 'pis', 'data_nascimento', 'rg', 'ctps',
    'titulo_eleitor', 'email_pessoal', 'telefone', 'conta_salario'
  );

-- 4. `anon` nao le.
SELECT CASE
         WHEN has_table_privilege('anon', 'public.colaboradores_publicos', 'SELECT')
           THEN 'FALHOU: anon le colaboradores_publicos'
         ELSE 'ok'
       END;

-- 5. `authenticated` le (a RLS da tabela base decide as linhas).
SELECT CASE
         WHEN has_table_privilege('authenticated', 'public.colaboradores_publicos', 'SELECT') THEN 'ok'
         ELSE 'FALHOU: authenticated perdeu SELECT em colaboradores_publicos'
       END;

SELECT 'ok';