CREATE OR REPLACE FUNCTION public.validate_ponto_compliance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_config public.configuracoes_ponto;
BEGIN
    SELECT * INTO v_config FROM public.configuracoes_ponto WHERE empresa_id = NEW.empresa_id LIMIT 1;

    -- 1. Validacao de Integridade (Hash SHA256)
    IF NEW.hash_integridade IS NULL THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, batida_id, tipo_alerta, descricao, severidade)
        VALUES (NEW.empresa_id, NEW.id, 'integridade', 'Batida sem hash de integridade gerado.', 'alta');
    END IF;

    -- 2. Validacao de Geofencing (se ativo)
    IF NEW.dentro_raio = false THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, batida_id, tipo_alerta, descricao, severidade)
        VALUES (NEW.empresa_id, NEW.id, 'geofencing', 'Colaborador registrou ponto fora do raio permitido.', 'media');
    END IF;

    -- 3. Validacao de Timezone Divergente
    IF NEW.timezone IS NOT NULL AND NEW.timezone <> 'America/Sao_Paulo' THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, batida_id, tipo_alerta, descricao, severidade)
        VALUES (NEW.empresa_id, NEW.id, 'timezone', 'Timezone divergente detectado: ' || NEW.timezone, 'baixa');
    END IF;

    IF v_config.id IS NULL THEN
        RETURN NEW;
    END IF;

    -- 4. Origem remota com ponto offline desabilitado
    IF COALESCE(v_config.permite_ponto_offline, true) = false
       AND NEW.origem IN ('offline', 'app_offline', 'sincronizacao_offline') THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, batida_id, tipo_alerta, descricao, severidade)
        VALUES (NEW.empresa_id, NEW.id, 'offline_nao_permitido',
                'Batida sincronizada de modo offline, desabilitado nas regras da empresa.', 'media');
    END IF;

    -- 5. Geolocalizacao exigida e ausente
    IF COALESCE(v_config.exige_geolocalizacao, false) = true
       AND (NEW.latitude IS NULL OR NEW.longitude IS NULL) THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, batida_id, tipo_alerta, descricao, severidade)
        VALUES (NEW.empresa_id, NEW.id, 'geolocalizacao_ausente',
                'Batida registrada sem coordenadas, exigidas nas regras da empresa.', 'media');
    END IF;

    -- 6. Reconhecimento facial exigido e sem foto
    IF COALESCE(v_config.exige_reconhecimento_facial, false) = true
       AND NEW.foto_biometria_url IS NULL THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, batida_id, tipo_alerta, descricao, severidade)
        VALUES (NEW.empresa_id, NEW.id, 'biometria_ausente',
                'Batida registrada sem foto de biometria, exigida nas regras da empresa.', 'alta');
    END IF;

    RETURN NEW;
END;
$function$
