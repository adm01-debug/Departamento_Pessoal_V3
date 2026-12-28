-- O gestor faz a primeira etapa das ferias de quem responde a ele, sem ver salario nem valor.
--
-- A tabela de ferias continua sendo do RH e da propria pessoa. O gestor passa por duas funcoes: uma lista
-- nome, datas e saldo de dias; a outra aprova ou recusa em nome dele. Pessoa sem gestor no cadastro fica
-- com o RH nas duas etapas, e o historico diz que foi o RH.

-- 1. QUEM RESPONDE A QUEM -----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sou_gestor_direto(_colaborador_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NOT NULL
     AND public.has_role(auth.uid(), 'gestor'::public.app_role)
     AND EXISTS (
       SELECT 1
         FROM public.colaboradores p
         JOIN public.colaboradores g ON g.id = p.supervisor_id AND g.empresa_id = p.empresa_id
        WHERE p.id = _colaborador_id
          AND g.user_id = auth.uid()
          AND g.id <> p.id
          AND p.user_id IS DISTINCT FROM auth.uid()
          AND g.status::text <> 'desligado'
          AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())))
$$;
COMMENT ON FUNCTION public.sou_gestor_direto(uuid) IS
  'Quem consulta e o gestor (colaboradores.supervisor_id) desta pessoa, na mesma empresa. RH e administrador nao entram por aqui.';

-- 2. O QUE ESPERA A DECISAO DELE ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ferias_para_o_gestor_decidir()
RETURNS TABLE (ferias_id uuid, nome_completo text, data_inicio date, data_fim date, dias integer, saldo_depois integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT f.id, c.nome_completo::text, f.data_inicio, f.data_fim, f.dias_gozo,
         -- saldo do periodo aquisitivo ja contando este pedido
         (SELECT GREATEST(a.dias_direito - COALESCE(a.dias_descontados, 0) - COALESCE(sum(u.dias_gozo + COALESCE(u.dias_abono, 0)), 0), 0)::integer
            FROM public.periodos_aquisitivos a
            LEFT JOIN public.ferias u ON u.periodo_aquisitivo_id = a.id AND u.colaborador_id = f.colaborador_id
                 AND NOT COALESCE(u.cancelado, false) AND u.status NOT IN ('rejeitada', 'cancelada')
           WHERE a.id = f.periodo_aquisitivo_id
           GROUP BY a.id, a.dias_direito, a.dias_descontados)
    FROM public.ferias f
    JOIN public.colaboradores c ON c.id = f.colaborador_id
   WHERE public.sou_gestor_direto(f.colaborador_id)
     AND NOT COALESCE(f.cancelado, false)
     AND NOT COALESCE(f.aprovado_gestor, false)
     AND f.status IN ('solicitada', 'em_analise', 'pendente_aprovacao')
   ORDER BY f.data_inicio, c.nome_completo
$$;
COMMENT ON FUNCTION public.ferias_para_o_gestor_decidir() IS
  'Pedidos de ferias da equipe de quem consulta: nome, datas e saldo de dias. Nao acrescentar salario, valor nem venda de dias.';

-- 3. A DECISAO ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decidir_ferias_da_equipe(p_ferias_id uuid, p_aprovar boolean, p_motivo text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_ferias public.ferias;
  v_motivo text := NULLIF(btrim(COALESCE(p_motivo, '')), '');
BEGIN
  SELECT * INTO v_ferias FROM public.ferias WHERE id = p_ferias_id FOR UPDATE;
  -- a mesma resposta para pedido inexistente e pedido de outra equipe
  IF v_ferias.id IS NULL OR NOT public.sou_gestor_direto(v_ferias.colaborador_id) THEN
    RAISE EXCEPTION 'Este pedido de férias não está na sua equipe.' USING ERRCODE = '42501';
  END IF;
  IF p_aprovar IS NULL THEN
    RAISE EXCEPTION 'Informe se aprova ou recusa.' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_ferias.cancelado, false) OR COALESCE(v_ferias.aprovado_gestor, false)
     OR v_ferias.status NOT IN ('solicitada', 'em_analise', 'pendente_aprovacao') THEN
    RAISE EXCEPTION 'Este pedido já foi decidido. Atualize a lista.' USING ERRCODE = '22023';
  END IF;
  IF NOT p_aprovar AND COALESCE(length(v_motivo), 0) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Escreva o motivo da recusa, de 10 a 500 letras.' USING ERRCODE = '22023';
  END IF;

  IF p_aprovar THEN
    UPDATE public.ferias
       SET aprovado_gestor = true, aprovado_gestor_em = now(), aprovado_gestor_por = auth.uid(), status_aprovacao_gestor = 'aprovado'
     WHERE id = v_ferias.id;
  ELSE
    UPDATE public.ferias
       SET status = 'rejeitada', aprovado_gestor_em = now(), aprovado_gestor_por = auth.uid(), status_aprovacao_gestor = 'rejeitado'
     WHERE id = v_ferias.id;
  END IF;

  INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status, observacao)
  VALUES (v_ferias.id, 'gestor', auth.uid(), CASE WHEN p_aprovar THEN 'aprovado' ELSE 'rejeitado' END, v_motivo);

  -- Aprovou: o RH da empresa recebe, porque a segunda etapa e dele. Recusou: a pessoa recebe o motivo.
  INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, data_referencia, lida)
  SELECT r.user_id, v_ferias.empresa_id, 'ferias', 'Férias esperando o RH',
         format('O gestor aprovou as férias de %s, de %s a %s.', c.nome_completo, to_char(v_ferias.data_inicio, 'DD/MM/YYYY'), to_char(v_ferias.data_fim, 'DD/MM/YYYY')),
         'ferias', v_ferias.id, CURRENT_DATE, false
    FROM public.user_roles r
    JOIN public.user_empresas e ON e.user_id = r.user_id AND e.empresa_id = v_ferias.empresa_id
    JOIN public.colaboradores c ON c.id = v_ferias.colaborador_id
   WHERE p_aprovar AND r.role = 'rh'::public.app_role
  UNION ALL
  SELECT c.user_id, v_ferias.empresa_id, 'ferias', 'Pedido de férias recusado',
         format('O gestor recusou suas férias de %s a %s. Motivo: %s', to_char(v_ferias.data_inicio, 'DD/MM/YYYY'), to_char(v_ferias.data_fim, 'DD/MM/YYYY'), v_motivo),
         'ferias', v_ferias.id, CURRENT_DATE, false
    FROM public.colaboradores c
   WHERE NOT p_aprovar AND c.id = v_ferias.colaborador_id AND c.user_id IS NOT NULL;
END
$$;
COMMENT ON FUNCTION public.decidir_ferias_da_equipe(uuid, boolean, text) IS
  'Primeira etapa das ferias, em nome do gestor direto. A segunda continua sendo do RH.';

-- 4. HISTORICO DO QUE O RH FAZ DIRETO NA TABELA --------------------------------------------
-- As funcoes acima gravam a propria linha; por isso o gatilho so vale para quem grava com a propria conta.
CREATE OR REPLACE FUNCTION public.ferias_registrar_decisao_do_rh()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  IF COALESCE(NEW.aprovado_gestor, false) AND NOT COALESCE(OLD.aprovado_gestor, false) THEN
    INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status, observacao)
    VALUES (NEW.id, 'gestor', auth.uid(), 'aprovado', 'Primeira etapa feita pelo RH, no lugar do gestor.');
  END IF;
  IF COALESCE(NEW.aprovado_rh, false) AND NOT COALESCE(OLD.aprovado_rh, false) THEN
    INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status)
    VALUES (NEW.id, 'rh', auth.uid(), 'aprovado');
  END IF;
  IF NEW.status = 'rejeitada' AND OLD.status IS DISTINCT FROM 'rejeitada' THEN
    INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status)
    VALUES (NEW.id, 'rh', auth.uid(), 'rejeitado');
  END IF;
  RETURN NULL;
END
$$;
DROP TRIGGER IF EXISTS ferias_registrar_decisao_do_rh ON public.ferias;
CREATE TRIGGER ferias_registrar_decisao_do_rh
  AFTER UPDATE OF status, aprovado_gestor, aprovado_rh ON public.ferias
  FOR EACH ROW WHEN (current_user = 'authenticated')
  EXECUTE FUNCTION public.ferias_registrar_decisao_do_rh();

-- 5. QUEM CHAMA ----------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.sou_gestor_direto(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ferias_para_o_gestor_decidir() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.decidir_ferias_da_equipe(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ferias_registrar_decisao_do_rh() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sou_gestor_direto(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ferias_para_o_gestor_decidir() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decidir_ferias_da_equipe(uuid, boolean, text) TO authenticated, service_role;
