-- =============================================================================
-- Sidecar de verificacao da 20261215180000_ponto_geofence_no_servidor.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. A funcao de distancia existe e devolve o valor conhecido (1 grau de latitude ~ 111,19 km).
SELECT CASE
  WHEN public.ponto_distancia_metros(0, 0, 1, 0) BETWEEN 111000 AND 111400 THEN 'ok'
  ELSE 'FALHOU: ponto_distancia_metros fora do esperado para 1 grau de latitude'
END;

-- 2. Distancia zero para a mesma coordenada.
SELECT CASE
  WHEN public.ponto_distancia_metros(-23.5505, -46.6333, -23.5505, -46.6333) = 0 THEN 'ok'
  ELSE 'FALHOU: ponto_distancia_metros nao zera na mesma coordenada'
END;

-- 3. registrar_batida_ponto nao usa mais o p_dentro_raio recebido: a definicao tem que
--    gravar a variavel calculada (v_dentro) e nao o parametro.
SELECT CASE
  WHEN prosrc LIKE '%v_dentro := v_distancia <=%'
   AND prosrc NOT LIKE '%p_dentro_raio,%'
  THEN 'ok'
  ELSE 'FALHOU: registrar_batida_ponto ainda pode gravar p_dentro_raio sem recalcular'
END
FROM pg_proc
WHERE proname = 'registrar_batida_ponto';

-- 4. Continua SECURITY DEFINER com search_path fixo.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: registrar_batida_ponto sem SECURITY DEFINER + search_path fixo'
END
FROM pg_proc
WHERE proname = 'registrar_batida_ponto'
  AND prosecdef
  AND proconfig::text LIKE '%search_path=public%';

-- 5. anon continua sem EXECUTE (a RPC e de colaborador autenticado).
SELECT CASE
  WHEN NOT has_function_privilege('anon',
    'public.registrar_batida_ponto(uuid, uuid, date, time without time zone, text, text, numeric, numeric, integer, text, boolean, text, text, text, jsonb)',
    'EXECUTE')
  THEN 'ok'
  ELSE 'FALHOU: registrar_batida_ponto executavel por anon'
END;
