-- Sidecar de verificacao da 20261229119000_situacao_ausente.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN 'ausente' = ANY (enum_range(NULL::public.status_colaborador)::text[]) THEN 'ok' ELSE 'FALHOU: situacao ausente nao existe' END;
