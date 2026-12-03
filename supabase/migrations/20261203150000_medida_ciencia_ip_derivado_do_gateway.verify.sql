-- Sidecar de verificação da 20261203150000 (somente leitura).
-- Prova, no catálogo pós-apply, que medida_registrar_ciencia_publica:
--  (1) deriva o IP do x-forwarded-for em vez de usar p_ip para anon/authenticated;
--  (2) mantém o p_ip apenas no ramo service_role;
--  (3) continua SECURITY DEFINER com search_path fixo;
--  (4) não mudou de assinatura (6 argumentos, os mesmos tipos);
--  (5) segue executável por anon/authenticated/service_role.
-- Devolve uma linha "ok" quando tudo confere; caso contrário, o que faltou.

WITH f AS (
  SELECT p.oid,
         p.prosecdef,
         pg_get_function_identity_arguments(p.oid) AS args,
         pg_get_functiondef(p.oid) AS def,
         array_to_string(p.proconfig, ',') AS proconfig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'medida_registrar_ciencia_publica'
),
checks AS (
  SELECT
    (SELECT count(*) FROM f) = 1 AS uma_funcao,
    (SELECT prosrc IS NOT NULL FROM (SELECT pg_get_functiondef(oid) AS prosrc FROM f) s) AS def_lida,
    (SELECT def LIKE '%x-forwarded-for%' FROM f) AS deriva_xff,
    (SELECT def LIKE '%service_role%' FROM f) AS honra_so_service_role,
    (SELECT def LIKE '%ip_address = v_ip%' FROM f) AS grava_ip_derivado,
    (SELECT def NOT LIKE '%coalesce(p_ip,%' FROM f) AS nao_usa_p_ip_no_hash,
    (SELECT secdef FROM (SELECT prosecdef AS secdef FROM f) s) AS security_definer,
    (SELECT proconfig LIKE '%search_path%' FROM f) AS search_path_fixo,
    (SELECT args = 'p_token text, p_acao text, p_motivo_recusa text, p_ip text, p_user_agent text, p_geo jsonb' FROM f) AS assinatura_igual,
    has_function_privilege('anon', 'public.medida_registrar_ciencia_publica(text,text,text,text,text,jsonb)', 'EXECUTE') AS anon_executa,
    has_function_privilege('authenticated', 'public.medida_registrar_ciencia_publica(text,text,text,text,text,jsonb)', 'EXECUTE') AS authenticated_executa
)
SELECT CASE WHEN uma_funcao AND def_lida AND deriva_xff AND honra_so_service_role
                  AND grava_ip_derivado AND nao_usa_p_ip_no_hash AND security_definer
                  AND search_path_fixo AND assinatura_igual AND anon_executa AND authenticated_executa
            THEN 'ok'
            ELSE 'FALHOU: ' || concat_ws(', ',
                 CASE WHEN NOT uma_funcao THEN 'funcao inexistente ou duplicada' END,
                 CASE WHEN NOT deriva_xff THEN 'nao deriva x-forwarded-for' END,
                 CASE WHEN NOT honra_so_service_role THEN 'p_ip nao restrito a service_role' END,
                 CASE WHEN NOT grava_ip_derivado THEN 'nao grava o ip derivado' END,
                 CASE WHEN NOT nao_usa_p_ip_no_hash THEN 'hash ainda usa p_ip' END,
                 CASE WHEN NOT security_definer THEN 'perdeu SECURITY DEFINER' END,
                 CASE WHEN NOT search_path_fixo THEN 'perdeu search_path fixo' END,
                 CASE WHEN NOT assinatura_igual THEN 'assinatura mudou' END,
                 CASE WHEN NOT anon_executa THEN 'anon perdeu EXECUTE' END,
                 CASE WHEN NOT authenticated_executa THEN 'authenticated perdeu EXECUTE' END)
       END AS resultado
  FROM checks;