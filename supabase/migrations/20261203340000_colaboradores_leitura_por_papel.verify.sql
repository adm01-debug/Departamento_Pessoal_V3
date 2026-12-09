-- Verificacao da etapa 053. Falha ruidosamente se o cadastro de pessoal voltar
-- a ser legivel por todos da empresa.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml): o sidecar roda
-- com `psql -At`, SEM -q, e o gate reprova se QUALQUER linha nao vazia for
-- diferente de `ok` E tambem se a saida for VAZIA. Um bloco DO/PL-pgSQL imprime
-- o rotulo de comando `DO` no stdout, o que por si so reprova o deploy; por isso
-- este arquivo e so SELECT e comentario, sem bloco DO e sem meta-comando de psql.
--
-- Cada asercao do bloco original virou UM SELECT que devolve SEMPRE exatamente
-- uma linha e uma coluna: `ok` quando passa, a mensagem do autor original quando
-- falha. Nunca devolve NULL nem zero linhas (NULL e linha vazia seriam filtrados
-- pelo gate e a falha passaria calada), por isso toda asercao e count(*) ou um
-- CASE sobre EXISTS. As 5 asercoes do bloco DO original estao todas aqui, com o
-- mesmo texto de falha; nenhuma foi afrouxada, reescrita ou removida.

-- 1. Nenhuma policy de SELECT pode ficar no papel PUBLIC. A agregada cobre a
--    lista inteira e nomeia TODAS as policies abertas (o original mostrava o
--    mesmo string_agg).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'VERIFY_053: policy de SELECT aberta ao PUBLIC: '
              || string_agg(format('%s (%s)', policyname, array_to_string(roles, ',')), '; '
                            ORDER BY policyname)
       END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename = 'colaboradores'
   AND cmd = 'SELECT'
   AND 'public' = ANY (roles);

-- 2. A leitura legitima (titular, RH e gestor) continua de pe. Os tres
--    contadores do DECLARE original viraram subconsultas da CTE.
WITH leitura AS (
  SELECT
    (SELECT count(*) FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'colaboradores'
        AND policyname = 'colaboradores_self_read')        AS ok_titular,
    (SELECT count(*) FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'colaboradores'
        AND policyname = 'colaboradores_rh_manage')        AS ok_rh,
    (SELECT count(*) FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'colaboradores'
        AND qual LIKE '%pode_gerir_pessoas%')              AS ok_gestor
)
SELECT CASE
         WHEN ok_titular <> 0 AND ok_rh <> 0 AND ok_gestor <> 0 THEN 'ok'
         ELSE format('VERIFY_053: saiu leitura legitima (titular=%s, rh=%s, gestor=%s)',
                     ok_titular, ok_rh, ok_gestor)
       END
  FROM leitura;

-- 3. A escrita do RH continua de pe (nao regride).
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM pg_policies
            WHERE schemaname='public' AND tablename='colaboradores'
              AND policyname='colaboradores_rh_manage' AND cmd='ALL'
         ) THEN 'ok'
         ELSE 'VERIFY_053: colaboradores_rh_manage sumiu — o RH perdeu a escrita'
       END;

-- 4. A matriz nao pode reabrir a area de pessoal para o papel `user`.
SELECT CASE
         WHEN NOT EXISTS (
           SELECT 1 FROM public.permissions
            WHERE role = 'user'::public.app_role
              AND resource = 'colaboradores'
              AND action = 'read'
              AND allowed = true
         ) THEN 'ok'
         ELSE 'VERIFY_053: matriz ainda concede colaboradores.read ao papel user'
       END;

-- 5. E nao pode ter fechado a area para quem cuida de pessoas.
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM public.permissions
            WHERE role = 'rh'::public.app_role AND resource = 'colaboradores'
              AND action = 'read' AND allowed = true
         ) THEN 'ok'
         ELSE 'VERIFY_053: papel rh perdeu colaboradores.read'
       END;

-- VERIFY OK 053: leitura de colaboradores restrita a titular, RH e gestor.
SELECT 'ok';
