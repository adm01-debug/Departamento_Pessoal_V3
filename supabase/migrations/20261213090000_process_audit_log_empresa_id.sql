-- =============================================================================
-- Etapa 151 -- auditoria de colaboradores e folha passa a gravar `empresa_id`
--
-- PROBLEMA MEDIDO NO CANONICO (13/12/2026)
--
-- `public.process_audit_log()` (definida em 20260619184136) faz os tres INSERTs
-- em `auditoria_logs` sem citar `empresa_id` -- `position('empresa_id' in
-- pg_get_functiondef('public.process_audit_log()'::regprocedure))` retornou 0.
-- A funcao esta acoplada a tres gatilhos: `tr_audit_colaboradores` e
-- `trg_audit_colaboradores` (em `colaboradores`) e `trg_audit_folha` (em
-- `folhas_pagamento`). Resultado medido:
--   `auditoria_logs`: 636 linhas, 636 com `empresa_id IS NULL` (100%).
-- As policies de `auditoria_logs` filtram por empresa/`user_id`
-- ("Multi-tenant access for auditoria_logs", "Usuarios autenticados podem ver
-- auditoria_logs"), entao a linha nasce fora do alcance do RH da empresa.
--
-- POR QUE NAO FOI CORRIGIDA ANTES: `log_audit_change()` -- a outra funcao de
-- auditoria, de outro lote -- ganhou `empresa_id` em 20261119160000, e aquela
-- migration cita explicitamente `log_audit_change`, nao esta.
--
-- O QUE ESTA MIGRATION FAZ
--
-- Redefine `process_audit_log()` UMA vez, preenchendo `empresa_id` a partir da
-- propria linha auditada (`NEW`/`OLD ->> 'empresa_id'`), com o mesmo parser
-- defensivo de `log_audit_change()`: tabela sem a coluna devolve NULL e o
-- comportamento fica identico ao de hoje. Aditivo; nao toca policy nenhuma.
-- O cast de `->> 'empresa_id'` fica em bloco protegido: valor vazio ou texto que
-- nao e UUID nao pode derrubar um UPDATE em `colaboradores`.
--
-- NAO HA BACKFILL: as 636 linhas antigas continuam com `empresa_id` nulo. O
-- jsonb `dados_novos` delas diria a que empresa pertencem, mas reescrever
-- trilha de auditoria append-only seria adulterar registro -- e o sidecar
-- garante que esta migration nao altera linha alguma.
--
-- NADA E REMOVIDO: os tres gatilhos continuam apontando para
-- `public.process_audit_log()` (mesmo nome e assinatura, `CREATE OR REPLACE`).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.process_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_src        JSONB;
  v_empresa_id UUID;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_src := to_jsonb(OLD);
    ELSE
        v_src := to_jsonb(NEW);
    END IF;

    BEGIN
        v_empresa_id := NULLIF(v_src ->> 'empresa_id', '')::uuid;
    EXCEPTION WHEN OTHERS THEN
        v_empresa_id := NULL;
    END;

    -- DELETE/UPDATE: a linha antiga ainda diz a qual empresa pertence quando a
    -- nova nao traz a coluna.
    IF v_empresa_id IS NULL AND TG_OP <> 'INSERT' THEN
        BEGIN
            v_empresa_id := NULLIF(to_jsonb(OLD) ->> 'empresa_id', '')::uuid;
        EXCEPTION WHEN OTHERS THEN
            v_empresa_id := NULL;
        END;
    END IF;

    IF TG_OP = 'DELETE' THEN
        INSERT INTO public.auditoria_logs(entidade, entidade_id, acao, dados_anteriores, user_id, empresa_id)
        VALUES (TG_TABLE_NAME, OLD.id::text, TG_OP, to_jsonb(OLD), auth.uid(), v_empresa_id);
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.auditoria_logs(entidade, entidade_id, acao, dados_anteriores, dados_novos, user_id, empresa_id)
        VALUES (TG_TABLE_NAME, NEW.id::text, TG_OP, to_jsonb(OLD), to_jsonb(NEW), auth.uid(), v_empresa_id);
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO public.auditoria_logs(entidade, entidade_id, acao, dados_novos, user_id, empresa_id)
        VALUES (TG_TABLE_NAME, NEW.id::text, TG_OP, to_jsonb(NEW), auth.uid(), v_empresa_id);
        RETURN NEW;
    END IF;
    RETURN NULL;
END; $function$;

COMMENT ON FUNCTION public.process_audit_log() IS
  'Etapa 151: grava empresa_id na trilha. Linhas anteriores a 13/12/2026 seguem com a coluna NULL (trilha imutavel, sem backfill).';
