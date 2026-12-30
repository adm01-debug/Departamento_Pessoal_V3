-- Leitura de colaboradores para outro sistema da empresa: a situacao de acesso de cada pessoa, ativo ou desligado.
--
-- Antes a visao so trazia quem estava com a situacao "ativo": quem saia de ferias, era afastado ou desligado sumia dela,
-- e o outro sistema nao tinha como saber que a pessoa saiu. Agora quem esta fora continua como ativo, sem dizer o motivo,
-- e quem foi desligado aparece com a data. Cadastro ainda pendente continua de fora.
CREATE OR REPLACE VIEW public.vw_colaboradores_completo
WITH (security_invoker = true) AS
SELECT c.id, c.nome_completo, c.cpf, c.email_corporativo, c.data_admissao,
       CASE WHEN c.status::text = 'desligado' THEN c.status ELSE 'ativo'::public.status_colaborador END AS status,
       e.nome_fantasia AS empresa_nome, c.departamento AS departamento_nome, c.cargo AS cargo_nome, c.empresa_id,
       -- so de quem ja saiu: a data marcada para o futuro nao pode vazar antes
       CASE WHEN c.status::text = 'desligado' THEN c.data_desligamento END AS data_desligamento
  FROM public.colaboradores c
  LEFT JOIN public.empresas e ON e.id = c.empresa_id
 WHERE c.status::text IN ('ativo', 'ferias', 'afastado', 'desligado');
COMMENT ON VIEW public.vw_colaboradores_completo IS
  'Leitura entre sistemas: situacao de acesso (ativo ou desligado, com a data). Nao acrescentar ferias, afastamento nem motivo. So a conta de servico le; as telas usam colaboradores_publicos.';

-- Nenhuma tela usa esta visao: a leitura fica so com a conta de servico, que e a do outro sistema.
REVOKE ALL ON public.vw_colaboradores_completo FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.vw_colaboradores_completo FROM service_role;
GRANT SELECT ON public.vw_colaboradores_completo TO service_role;
