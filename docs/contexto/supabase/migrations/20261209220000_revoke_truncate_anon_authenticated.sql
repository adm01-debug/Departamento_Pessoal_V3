-- ============================================================================
-- REVOGA TRUNCATE DE anon E authenticated EM TODAS AS TABELAS DE public
--
-- Esta migration fecha uma falha explorável com a chave anon, que é pública por
-- construção (vai no bundle do front).
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ O DEFEITO — medido no canônico frjbfeamybqsejlvmqbl em 09/12/2026        ║
-- ║                                                                          ║
-- ║   tabelas em public .................................... 404             ║
-- ║   com TRUNCATE concedido a anon ........................ 337             ║
-- ║   com TRUNCATE concedido a authenticated ............... 397             ║
-- ║   tabelas em public SEM RLS ............................   0             ║
-- ║                                                                          ║
-- ║ Todas as 404 tabelas têm RLS habilitado, e é daí que vem a armadilha:    ║
-- ║ no PostgreSQL o RLS NÃO se aplica a TRUNCATE. O privilégio de TRUNCATE   ║
-- ║ é verificado direto, sem consultar policy nenhuma. Logo quem tem a chave ║
-- ║ anon pode esvaziar 337 tabelas deste sistema — colaboradores, folha,     ║
-- ║ ponto, férias — e nenhuma das policies existentes impede.                ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ PROVA EMPÍRICA, não dedução — Postgres 16.15, banco de sombra            ║
-- ║                                                                          ║
-- ║   create table prova_rls(id int);                                        ║
-- ║   insert into prova_rls values (1),(2),(3);                              ║
-- ║   alter table prova_rls enable row level security;                       ║
-- ║   create policy so_service on prova_rls to service_role using (true);    ║
-- ║   grant select, insert, update, delete, truncate on prova_rls to anon;   ║
-- ║                                                                          ║
-- ║   set role anon; delete   from prova_rls;  -->  DELETE 0    (3 linhas    ║
-- ║                                                  continuam: RLS barrou)  ║
-- ║   set role anon; truncate table prova_rls; -->  TRUNCATE TABLE           ║
-- ║                                                 (0 linhas: RLS NÃO       ║
-- ║                                                  barrou)                 ║
-- ║                                                                          ║
-- ║ O canônico roda PostgreSQL 17.12 e a semântica é a mesma nas duas.      ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ POR QUE REVOGAR TRUNCATE NÃO QUEBRA NADA — medido, não suposto           ║
-- ║                                                                          ║
-- ║ 1. Nenhum caminho de cliente Supabase emite TRUNCATE. PostgREST não tem  ║
-- ║    verbo para isso; o supabase-js tampouco. Só SQL direto emite, e SQL   ║
-- ║    direto neste projeto roda como postgres ou service_role, que esta     ║
-- ║    migration não toca.                                                   ║
-- ║ 2. Dois sistemas irmãos do mesmo ecossistema já rodam com ZERO:          ║
-- ║      promo_gifts_v4 ..... 408 tabelas, TRUNCATE a anon em 0, a           ║
-- ║                           authenticated em 0                             ║
-- ║      promo_finance_v2 ... 290 tabelas, 0 e 0                             ║
-- ║    Ou seja: a linha de base do ecossistema é zero, e o DP é o fora-de-   ║
-- ║    curva. Não é o DP que precisa do privilégio; é o DP que o acumulou.   ║
-- ║ 3. Em promo_gifts_v4 os papéis anon e authenticated têm REFERENCES e     ║
-- ║    TRIGGER (40 e 355 tabelas). Esses dois vêm do default do Supabase e   ║
-- ║    NÃO são anomalia — por isso esta migration deliberadamente NÃO os     ║
-- ║    revoga: não se conserta um buraco criando churn em cima do padrão.    ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ POR QUE UM REVOKE ÚNICO BASTA — o default já foi consertado              ║
-- ║                                                                          ║
-- ║ pg_default_acl, dono postgres, schema public, objeto tabela:             ║
-- ║   postgres=arwdDxtm/postgres | service_role=arwdDxtm/postgres |          ║
-- ║   dp_mcp_role=r/postgres                                                 ║
-- ║ Não há anon nem authenticated. Toda tabela nova criada por postgres (é   ║
-- ║ como as migrations rodam) já nasce limpa — e é por isso que são 337 de   ║
-- ║ 404, e não 404: as 67 mais novas já estão certas. As 337 são legado      ║
-- ║ anterior à correção do default. Revogar uma vez resolve de forma         ║
-- ║ durável; nada re-concede.                                                ║
-- ║                                                                          ║
-- ║ Resta um default de supabase_admin para public que ainda lista           ║
-- ║ anon=arwdDxtm e authenticated=arwdDxtm. Ele só vale para tabela criada   ║
-- ║ PELO papel supabase_admin, o que não acontece em migration deste repo, e ║
-- ║ alterá-lo exige ser supabase_admin — fora do alcance desta migration.    ║
-- ║ O sidecar vigia o estado real das tabelas, que é o que importa.          ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ESCOPO DELIBERADAMENTE ESTREITO: só TRUNCATE, só de anon e authenticated.
-- NÃO mexe em SELECT/INSERT/UPDATE/DELETE: para esses o RLS funciona de fato
-- (provado acima, DELETE 0), então revogá-los aqui seria juntar um risco de
-- quebra a uma correção que precisa entrar sem discussão. O excesso de DML de
-- anon (336 tabelas com DELETE, contra 0 em promo_gifts_v4) está medido e fica
-- para migration própria, depois de levantar quais fluxos públicos existem.
-- NÃO mexe em service_role, postgres nem dp_mcp_role.
--
-- Idempotente: REVOKE de privilégio ausente é no-op silencioso no PostgreSQL.
-- ============================================================================

-- As tabelas e views de public. REVOKE ... ON ALL TABLES IN SCHEMA alcança as
-- duas; em view TRUNCATE não é aplicável e a revogação é inócua.
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Reforça o default para tabela futura criada por postgres. Hoje já não lista
-- anon nem authenticated; este comando deixa a intenção escrita no versionado,
-- de modo que um GRANT amplo futuro não volte calado.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE ON TABLES FROM authenticated;

COMMENT ON SCHEMA public IS
  'Schema da aplicação. TRUNCATE é negado a anon e authenticated: o RLS não '
  'cobre TRUNCATE, então o privilégio é a única barreira. Ver '
  '20261209220000_revoke_truncate_anon_authenticated.sql.';
