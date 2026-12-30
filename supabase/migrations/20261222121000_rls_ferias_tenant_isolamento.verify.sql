-- Prova de que ferias esta isolada por empresa.
--
-- O que vale aqui nao e o TEXTO da policy, e a regra: a tabela so entrega linha
-- a quem tem papel autorizado. As policies que realmente bloqueiam em ferias
-- sao RESTRICTIVE (acesso_por_papel_*), e o PostgreSQL soma restritivas com E:
-- nenhuma linha passa sem satisfazer todas. Por isso a prova confere
--   1) RLS ligado na tabela;
--   2) existe uma restritiva por comando (SELECT/INSERT/UPDATE/DELETE), so para
--      authenticated, que cita um dos guardas reais do sistema (is_admin,
--      has_role, sou_o_colaborador) — sem ela o comando fica sem trava de papel;
--   3) nenhuma restritiva ficou com corpo vazio ou "true", que deixaria o
--      comando passar direto para a permissiva.
-- Guardas escritos aqui de proposito: se alguem trocar a regra por "true", a
-- prova acusa.
SELECT CASE WHEN (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid = 'public.ferias'::regclass)
            THEN 'ok' ELSE 'FALHOU: RLS desligado em ferias' END;

SELECT CASE WHEN count(*) = 4 AND bool_and(trava >= 1)
            THEN 'ok'
            ELSE 'FALHOU: ferias sem trava de papel em '
                 || coalesce(string_agg(cmd, ', ') FILTER (WHERE trava = 0), '(nenhum comando com restritiva)')
       END
  FROM (
    SELECT c.cmd,
           count(*) FILTER (
             WHERE p.permissive = 'RESTRICTIVE'
               AND p.roles = '{authenticated}'::name[]
               -- INSERT nao tem USING: o corpo pode estar so no WITH CHECK.
               AND coalesce(p.qual, '') || ' ' || coalesce(p.with_check, '')
                   ~ '(is_admin|has_role|sou_o_colaborador)'
           ) AS trava
      FROM (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) AS c(cmd)
      LEFT JOIN pg_policies p
        ON p.schemaname = 'public' AND p.tablename = 'ferias' AND p.cmd = c.cmd
     GROUP BY c.cmd) t;

SELECT CASE WHEN count(*) = 0
            THEN 'ok'
            ELSE 'FALHOU: restritiva de ferias sem trava de papel (' || string_agg(policyname, ', ') || ')'
       END
  FROM (
    SELECT p.policyname,
           coalesce(p.qual, '') || ' ' || coalesce(p.with_check, '') AS corpo
      FROM pg_policies p
     WHERE p.schemaname = 'public' AND p.tablename = 'ferias' AND p.permissive = 'RESTRICTIVE') r
 WHERE btrim(coalesce(corpo, '')) = ''
    OR corpo !~ '(is_admin|has_role|sou_o_colaborador)';
