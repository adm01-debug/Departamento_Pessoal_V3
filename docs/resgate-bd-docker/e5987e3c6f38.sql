-- Resgatado de volume Docker orfao (esquema e5987e3c6f38); NAO e migration.
-- Itens: TRIGGER:trg_prevent_empty_empresa_despesas, TRIGGER:trg_audit_delete_documentos, TRIGGER:trg_prevent_empty_empresa_folhas_pagamento, TRIGGER:trg_prevent_empty_empresa_admissoes, TRIGGER:trg_audit_delete_ferias, TRIGGER:trg_audit_delete_beneficios, TRIGGER:trg_audit_delete_asos, TRIGGER:trg_prevent_empty_empresa_registros_ponto, TRIGGER:trg_audit_delete_historico_rescisoes, TRIGGER:trg_audit_delete_dependentes, TRIGGER:trg_audit_delete_folhas_pagamento, TRIGGER:trg_prevent_empty_empresa_colaboradores, TRIGGER:trg_audit_delete_contas_bancarias, TRIGGER:trg_audit_delete_despesas, TRIGGER:trg_prevent_empty_empresa_batidas_ponto
-- Bancos de origem (exemplos): supabase_db_/postgres (+0)

CREATE TRIGGER trg_audit_delete_asos BEFORE DELETE ON public.asos FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_beneficios BEFORE DELETE ON public.beneficios FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_contas_bancarias BEFORE DELETE ON public.contas_bancarias FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_dependentes BEFORE DELETE ON public.dependentes FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_despesas BEFORE DELETE ON public.despesas FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_documentos BEFORE DELETE ON public.documentos FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_ferias BEFORE DELETE ON public.ferias FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_folhas_pagamento BEFORE DELETE ON public.folhas_pagamento FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_audit_delete_historico_rescisoes BEFORE DELETE ON public.historico_rescisoes FOR EACH ROW EXECUTE FUNCTION public.audit_delete_operation();
CREATE TRIGGER trg_prevent_empty_empresa_admissoes BEFORE INSERT OR UPDATE ON public.admissoes FOR EACH ROW EXECUTE FUNCTION public.prevent_empty_empresa_id();
CREATE TRIGGER trg_prevent_empty_empresa_batidas_ponto BEFORE INSERT OR UPDATE ON public.batidas_ponto FOR EACH ROW EXECUTE FUNCTION public.prevent_empty_empresa_id();
CREATE TRIGGER trg_prevent_empty_empresa_colaboradores BEFORE INSERT OR UPDATE ON public.colaboradores FOR EACH ROW EXECUTE FUNCTION public.prevent_empty_empresa_id();
CREATE TRIGGER trg_prevent_empty_empresa_despesas BEFORE INSERT OR UPDATE ON public.despesas FOR EACH ROW EXECUTE FUNCTION public.prevent_empty_empresa_id();
CREATE TRIGGER trg_prevent_empty_empresa_folhas_pagamento BEFORE INSERT OR UPDATE ON public.folhas_pagamento FOR EACH ROW EXECUTE FUNCTION public.prevent_empty_empresa_id();
CREATE TRIGGER trg_prevent_empty_empresa_registros_ponto BEFORE INSERT OR UPDATE ON public.registros_ponto FOR EACH ROW EXECUTE FUNCTION public.prevent_empty_empresa_id();
