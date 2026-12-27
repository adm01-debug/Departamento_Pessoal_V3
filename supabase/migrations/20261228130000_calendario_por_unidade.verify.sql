-- audit-migration-style: ephemeral-test
-- Sidecar de verificacao da 20261228130000_calendario_por_unidade.

SELECT CASE WHEN count(*) <> 5 THEN 'FALHOU: calendario com versao antiga ou repetida' ELSE 'ok' END
  FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
   AND p.proname IN ('calendario_eh_dia_util', 'calendario_feriados', 'calendario_horas_uteis_entre', 'calendario_somar_horas_uteis', 'eh_dia_valido_inicio_ferias')
   AND 'p_cidade' = ANY (p.proargnames);

SELECT CASE WHEN count(*) <> 5 THEN 'FALHOU: sobrou versao sem lugar' ELSE 'ok' END
  FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
   AND p.proname IN ('calendario_eh_dia_util', 'calendario_feriados', 'calendario_horas_uteis_entre', 'calendario_somar_horas_uteis', 'eh_dia_valido_inicio_ferias');

SELECT CASE WHEN bool_or(has_function_privilege('anon', p.oid, 'EXECUTE')) THEN 'FALHOU: anon le o calendario'
            WHEN NOT bool_and(has_function_privilege('service_role', p.oid, 'EXECUTE')) THEN 'FALHOU: calendario-api sem acesso' ELSE 'ok' END
  FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
   AND p.proname IN ('feriado_vale_em', 'calendario_lugar', 'local_do_colaborador', 'calendario_eh_dia_util', 'calendario_feriados', 'calendario_horas_uteis_entre', 'calendario_somar_horas_uteis', 'eh_dia_valido_inicio_ferias');

SELECT CASE WHEN EXISTS (SELECT 1 FROM public.feriados WHERE (tipo = 'nacional' AND descricao ILIKE 'Corpus Christi%')
                            OR (tipo = 'facultativo' AND to_char(data, 'MM-DD') = '11-20' AND data >= DATE '2024-01-01')) THEN 'FALHOU: data com tipo errado' ELSE 'ok' END;

SELECT CASE WHEN EXISTS (SELECT 1 FROM public.empresas e WHERE e.prazo_cidade IS NULL AND EXISTS (SELECT 1 FROM public.feriados f WHERE f.empresa_id = e.id AND f.cidade = 'São Paulo'))
            THEN 'FALHOU: prazo sem cidade padrao ganharia os feriados novos' ELSE 'ok' END;
