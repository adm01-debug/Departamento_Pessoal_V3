-- Desfaz a 20261229121000: o gestor volta a nao decidir e o historico deixa de ser gravado.
-- As decisoes ja tomadas e as linhas do historico ficam.
DROP TRIGGER IF EXISTS ferias_registrar_decisao_do_rh ON public.ferias;
DROP FUNCTION IF EXISTS public.ferias_registrar_decisao_do_rh();
DROP FUNCTION IF EXISTS public.decidir_ferias_da_equipe(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.ferias_para_o_gestor_decidir();
DROP POLICY IF EXISTS ferias_que_a_pessoa_le ON public.ferias_aprovacoes_log;
CREATE POLICY ferias_que_a_pessoa_le ON public.ferias_aprovacoes_log AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ferias f WHERE f.id = ferias_id));
