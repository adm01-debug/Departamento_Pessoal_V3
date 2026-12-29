-- Quem gere pessoas ve quando cada um da equipe esta fora: nome e datas, nada mais.
--
-- As tabelas de ferias e de afastamentos sao do RH e da propria pessoa, porque trazem valor e dado de saude.
-- Esta leitura junta as duas sem dizer qual e: nao mostra o tipo, o motivo, o valor nem a situacao.
-- Quem ve quem sai de colaboradores_publicos: mudou la, muda aqui.
CREATE OR REPLACE VIEW public.ausencias_da_equipe
WITH (security_invoker = false, security_barrier = true) AS
SELECT p.id AS colaborador_id, p.empresa_id, p.nome_completo, a.data_inicio, a.data_fim
  FROM (SELECT f.colaborador_id, f.data_inicio, f.data_fim
          FROM public.ferias f
         WHERE NOT COALESCE(f.cancelado, false) AND f.status IN ('aprovada', 'agendada', 'em_gozo', 'concluida')
        UNION
        SELECT s.colaborador_id, s.data_inicio, COALESCE(s.data_fim_real, s.data_fim_prevista)
          FROM public.afastamentos s
         WHERE s.status IN ('ativo', 'prorrogado', 'encerrado')) a
  JOIN public.colaboradores_publicos p ON p.id = a.colaborador_id;
COMMENT ON VIEW public.ausencias_da_equipe IS
  'Ausencias por pessoa: so nome e datas. Nao acrescentar tipo, motivo, situacao nem valor: diria quem esta afastado por saude.';
REVOKE ALL ON public.ausencias_da_equipe FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ausencias_da_equipe TO authenticated, service_role;
