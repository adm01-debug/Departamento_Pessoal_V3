-- QA-051: prova o estado final depois da migration. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, step "Verificar
-- sidecars das migracoes"): a saida roda com `psql -At` e reprova se QUALQUER
-- linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a saida for
-- VAZIA. Um bloco `DO` imprime o rotulo `DO` no stdout (o psql roda sem `-q`),
-- entao o sidecar CORRETO reprovava o deploy. Por isso cada asercao aqui e um
-- `SELECT` puro que SEMPRE emite exatamente uma linha de uma coluna, e o arquivo
-- termina com `SELECT 'ok';`.
--
-- As 10 asercoes abaixo sao, uma a uma, as 10 do bloco `DO` original, com a
-- mesma mensagem de falha. Nenhuma foi reescrita, enfraquecida nem removida.
--
-- Todo lookup usa `to_regprocedure`/`to_regclass` (que devolvem NULL) e nao o
-- cast direto `::regprocedure` do bloco original: objeto ausente tem de virar
-- linha de falha legivel e nao erro de psql no meio do lote. Nas duas asercoes
-- NEGATIVAS (o papel NAO pode ter o privilegio) o caso "objeto ausente" ganhou
-- um ramo proprio na mensagem, porque ali um `has_*_privilege` nulo nao prova
-- nada -- e dizer "anon consegue executar" seria falso.

-- (a) 1/3: verificar_pin_quiosque tem de citar o escopo por empresa.
SELECT CASE
         WHEN position('get_user_empresas' IN
                pg_get_functiondef(to_regprocedure('public.verificar_pin_quiosque(uuid,text)'))) > 0
           THEN 'ok'
         ELSE 'QA-051: verificar_pin_quiosque nao consulta get_user_empresas'
       END;

-- (a) 2/3: e recusar colaborador fora do escopo.
SELECT CASE
         WHEN position('SEM_ACESSO_AO_COLABORADOR' IN
                pg_get_functiondef(to_regprocedure('public.verificar_pin_quiosque(uuid,text)'))) > 0
           THEN 'ok'
         ELSE 'QA-051: verificar_pin_quiosque nao recusa colaborador fora do escopo'
       END;

-- (a) 3/3: e usar o lockout por origem (nao o contador global, que permitia
--          negacao de servico contra o colaborador legitimo).
SELECT CASE
         WHEN position('colaboradores_pin_origem' IN
                pg_get_functiondef(to_regprocedure('public.verificar_pin_quiosque(uuid,text)'))) > 0
           THEN 'ok'
         ELSE 'QA-051: verificar_pin_quiosque nao usa o lockout por origem'
       END;

-- A RPC continua executavel por quem usa o quiosque...
WITH f AS (SELECT to_regprocedure('public.verificar_pin_quiosque(uuid,text)') AS oid)
SELECT CASE
         WHEN oid IS NOT NULL AND has_function_privilege('authenticated', oid, 'EXECUTE')
           THEN 'ok'
         ELSE 'QA-051: authenticated perdeu EXECUTE em verificar_pin_quiosque'
       END
FROM f;

-- ... e nao por anon.
WITH f AS (SELECT to_regprocedure('public.verificar_pin_quiosque(uuid,text)') AS oid)
SELECT CASE
         WHEN oid IS NULL
           THEN 'QA-051: verificar_pin_quiosque(uuid,text) nao existe — o privilegio de anon nao pode ser provado'
         WHEN NOT has_function_privilege('anon', oid, 'EXECUTE') THEN 'ok'
         ELSE 'QA-051: anon consegue executar verificar_pin_quiosque'
       END
FROM f;

-- A tabela nova guarda hash de PIN? Nao pode: so origem (texto) e contadores.
-- A mensagem agora diz QUAIS colunas furaram a regra, em vez de so acusar.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'QA-051: colaboradores_pin_origem expoe coluna de PIN: '
              || string_agg(column_name::text, ', ' ORDER BY column_name::text)
       END
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'colaboradores_pin_origem'
  AND column_name ILIKE '%pin%';

-- Os contadores so sao tocados pelas RPCs SECURITY DEFINER.
WITH t AS (SELECT to_regclass('public.colaboradores_pin_origem') AS rel)
SELECT CASE
         WHEN rel IS NULL
           THEN 'QA-051: public.colaboradores_pin_origem nao existe — o privilegio de authenticated nao pode ser provado'
         WHEN NOT has_table_privilege('authenticated', rel, 'SELECT') THEN 'ok'
         ELSE 'QA-051: authenticated consegue ler colaboradores_pin_origem'
       END
FROM t;

-- (b) o encaminhamento nao pode mais engolir a falha sem avisar.
SELECT CASE
         WHEN position('FWD_AUDIT_UNIFIED_FALHOU' IN
                pg_get_functiondef(to_regprocedure('public.fwd_to_audit_unified()'))) > 0
           THEN 'ok'
         ELSE 'QA-051: fwd_to_audit_unified continua silencioso na falha'
       END;

SELECT CASE
         WHEN position('audit_log_unified_falhas' IN
                pg_get_functiondef(to_regprocedure('public.fwd_to_audit_unified()'))) > 0
           THEN 'ok'
         ELSE 'QA-051: fwd_to_audit_unified nao registra a falha'
       END;

-- E a falha registrada tem de ser legivel por quem opera.
WITH t AS (SELECT to_regclass('public.audit_log_unified_falhas') AS rel)
SELECT CASE
         WHEN rel IS NOT NULL AND has_table_privilege('service_role', rel, 'SELECT')
           THEN 'ok'
         ELSE 'QA-051: service_role sem acesso ao registro de falhas'
       END
FROM t;

SELECT 'ok';
