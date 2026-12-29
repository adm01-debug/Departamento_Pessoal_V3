CREATE OR REPLACE FUNCTION public.fn_despesa_decisao_protegida()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id) THEN
    RAISE EXCEPTION 'A despesa não troca de pessoa nem de empresa. Cancele esta e lance outra.' USING ERRCODE = '22023';
  END IF;
  -- paga ou na folha nao volta atras: voltaria a ser aprovada, e paga duas vezes
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status
     AND (OLD.status = 'pago' OR (OLD.status = 'integrado_folha' AND NEW.status IS DISTINCT FROM 'pago')) THEN
    RAISE EXCEPTION 'Despesa paga ou já na folha não volta atrás. Para corrigir, lance outra.' USING ERRCODE = '22023';
  END IF;
  -- a decisao vale para o valor e a data que foram decididos, e a que volta a esperar perde a assinatura; a anterior fica na trilha
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado', 'rejeitado')
     AND ((NEW.valor, NEW.data_despesa) IS DISTINCT FROM (OLD.valor, OLD.data_despesa) OR NEW.status IN ('rascunho', 'pendente')) THEN
    NEW.status := 'pendente';
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
    RETURN NEW;
  END IF;
  -- quem lancou, ou escreveu por ultimo o valor ou a data, segundo a trilha, nao aprova
  IF TG_OP = 'UPDATE' AND NEW.status = 'aprovado' AND OLD.status IS DISTINCT FROM 'aprovado' AND NOT COALESCE(public.is_admin(auth.uid()), false)
     AND EXISTS (WITH escrita AS (SELECT a.user_id, a.created_at FROM public.audit_log a
                                   WHERE a.tabela = 'despesas' AND a.registro_id = NEW.id
                                     AND (a.acao = 'INSERT' OR a.campos_alterados && ARRAY['valor', 'data_despesa']))
                 SELECT 1 FROM escrita e WHERE e.created_at = (SELECT max(created_at) FROM escrita) AND e.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Quem lançou a despesa não aprova. Decide outra pessoa do RH ou o administrador.' USING ERRCODE = '42501';
  END IF;
  -- as funcoes de decisao rodam com o dono, e as rotinas com a conta de servico
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.status, 'pendente') NOT IN ('rascunho', 'pendente') OR NEW.aprovado_por IS NOT NULL OR NEW.aprovado_em IS NOT NULL
       OR NEW.folha_id IS NOT NULL OR NEW.integrado_folha_em IS NOT NULL THEN
      RAISE EXCEPTION 'A despesa começa pendente e sem aprovação.' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por OR NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em
     OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovado', 'rejeitado')) THEN
    RAISE EXCEPTION 'A despesa só é aprovada ou rejeitada pelos botões Aprovar e Rejeitar.' USING ERRCODE = '22023';
  END IF;
  IF OLD.status NOT IN ('rascunho', 'pendente') AND (NEW.valor, NEW.data_despesa) IS DISTINCT FROM (OLD.valor, OLD.data_despesa) THEN
    RAISE EXCEPTION 'O valor e a data de uma despesa cancelada, paga ou já na folha não mudam.' USING ERRCODE = '22023';
  END IF;
  IF NEW.folha_id IS DISTINCT FROM OLD.folha_id OR NEW.integrado_folha_em IS DISTINCT FROM OLD.integrado_folha_em
     OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'integrado_folha') THEN
    IF OLD.status IS DISTINCT FROM 'aprovado' OR NOT COALESCE(public.pode_gerir_rh(NEW.empresa_id), false) THEN
      RAISE EXCEPTION 'Só o RH integra despesa à folha, e só depois de aprovada.' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'pago' AND OLD.status NOT IN ('aprovado', 'integrado_folha') THEN
    RAISE EXCEPTION 'Só despesa aprovada pode ser marcada como paga.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END
$function$
