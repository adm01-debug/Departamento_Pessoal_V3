-- fix: validate_ponto_compliance lia configuracoes_ponto e descartava o resultado.
--
-- Causa (arquivo:linha do defeito): em
-- supabase/baseline/20260831_canonical/canonical_schema.sql:10423 a funcao faz
--   SELECT * INTO v_config FROM public.configuracoes_ponto WHERE empresa_id = NEW.empresa_id;
-- e nunca referencia v_config nas tres validacoes seguintes. Resultado: as flags
-- da tela "Regras de Ponto" (src/components/settings/InlineTabs.tsx:262-266)
--   - permite_ponto_offline        (default true)
--   - exige_geolocalizacao         (default false / true no canonico)
--   - exige_reconhecimento_facial  (default false)
-- nao produziam nenhum alerta de conformidade. O unico efeito real da tabela
-- era o geofence calculado no cliente (src/services/pontoService.ts:74-88).
--
-- Correcao: usa a config lida para gerar os alertas que ela promete. Nada e
-- revertido nem bloqueado — o registro de ponto continua sendo gravado e as
-- inconsistencias viram linha em conformidade_ponto_logs, que e o contrato ja
-- usado pelas validacoes existentes acima. Sem linha de config, nada muda
-- (guarda v_config IS NOT NULL).

CREATE OR REPLACE FUNCTION "public"."validate_ponto_compliance"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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
$$;

ALTER FUNCTION "public"."validate_ponto_compliance"() OWNER TO "postgres";
