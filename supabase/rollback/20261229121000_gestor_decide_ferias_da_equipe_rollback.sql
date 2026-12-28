-- Desfaz a 20261229121000: o gestor volta a nao decidir e o historico deixa de ser gravado.
-- As decisoes ja tomadas e as linhas do historico ficam.
DROP TRIGGER IF EXISTS ferias_registrar_decisao_do_rh ON public.ferias;
DROP FUNCTION IF EXISTS public.ferias_registrar_decisao_do_rh();
DROP FUNCTION IF EXISTS public.decidir_ferias_da_equipe(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.ferias_para_o_gestor_decidir();
DROP FUNCTION IF EXISTS public.sou_gestor_direto(uuid);
