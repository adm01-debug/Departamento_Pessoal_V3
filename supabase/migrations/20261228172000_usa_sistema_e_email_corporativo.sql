-- Quem usa sistema, e com qual e-mail da empresa. Prepara a ligacao do login de cada sistema com a pessoa.
-- Nada e bloqueado: quem esta sem resposta aparece na lista do RH e no aviso da semana. Nenhum dado muda.
SET lock_timeout = '10s';

ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS usa_sistema boolean;
COMMENT ON COLUMN public.colaboradores.usa_sistema IS 'A pessoa usa algum sistema da empresa? Vazio = ninguem respondeu. Sim pede e-mail corporativo.';

-- Mesmo e-mail que o DP manda aos outros sistemas em colaborador_contrato.
CREATE OR REPLACE FUNCTION public.colaborador_email_corporativo(c public.colaboradores)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $fn$
  SELECT COALESCE(NULLIF(lower(btrim(c.email_corporativo)), ''),
                  CASE WHEN lower(btrim(c.email)) LIKE '%@promobrindes.com.br' THEN lower(btrim(c.email)) END)
$fn$;
REVOKE ALL ON FUNCTION public.colaborador_email_corporativo(public.colaboradores) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.colaborador_email_corporativo(public.colaboradores) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.vw_colaboradores_situacao_cadastro
WITH (security_invoker = true) AS
SELECT c.id AS colaborador_id,
       c.empresa_id,
       c.nome_completo,
       c.status,
       c.cadastro_incompleto,
       array_remove(ARRAY[
         CASE WHEN c.cpf IS NULL THEN 'cpf' END,
         CASE WHEN c.nome_mae IS NULL THEN 'nome_mae' END,
         CASE WHEN c.data_admissao IS NULL THEN 'data_admissao' END,
         CASE WHEN c.tipo_contrato IS NULL THEN 'tipo_contrato' END,
         CASE WHEN NOT c.salario_base > 0 AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante') THEN 'salario_base' END
       ], NULL) AS falta_para_ativar,
       array_remove(ARRAY[
         -- sem ligacao com a lista de cargos: regra por cargo e outros sistemas nao reconhecem
         CASE WHEN c.cargo = 'A definir' OR c.cargo_id IS NULL THEN 'cargo' END,
         CASE WHEN c.departamento = 'A definir' THEN 'departamento' END,
         CASE WHEN c.unidade IS NULL THEN 'unidade' END,
         -- horario proprio, jornada ligada ou o do departamento inteiro: sem nenhum, o ponto fica a confirmar
         CASE WHEN c.jornada_id IS NULL AND (c.horario_entrada IS NULL OR c.horario_saida IS NULL) AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante')
                   AND NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.empresa_id = c.empresa_id AND lower(btrim(d.nome)) = lower(btrim(c.departamento)) AND d.ativo IS NOT FALSE
                                      AND num_nulls(d.expediente_dias, d.expediente_entrada, d.expediente_saida, d.expediente_intervalo_minutos) = 0) THEN 'jornada_id' END,
         CASE WHEN c.pis_pasep IS NULL AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante') THEN 'pis_pasep' END,
         CASE WHEN c.data_nascimento IS NULL THEN 'data_nascimento' END,
         CASE WHEN c.status = 'desligado' AND c.data_desligamento IS NULL THEN 'data_desligamento' END,
         -- sem cidade, contam os feriados de todas as unidades e paga a mais; cidade escrita errado perde o feriado municipal
         CASE WHEN COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante')
                   AND NOT EXISTS (SELECT 1 FROM public.local_do_colaborador(c.id) l JOIN public.feriados f ON f.tipo = 'municipal' AND (f.empresa_id = c.empresa_id OR f.empresa_id IS NULL)
                                      WHERE l.cidade IS NOT NULL AND public.feriado_vale_em(f.uf, f.cidade, l.uf, l.cidade)) THEN 'cidade_do_departamento' END,
         CASE WHEN c.empregador_id IS NULL AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante') THEN 'empregador_id' END,
         -- acesso: os outros sistemas ligam o login pela pessoa e sugerem o par pelo e-mail corporativo
         CASE WHEN c.usa_sistema IS NULL THEN 'usa_sistema' END,
         CASE WHEN c.usa_sistema AND public.colaborador_email_corporativo(c) IS NULL THEN 'email_corporativo' END,
         CASE WHEN c.usa_sistema AND EXISTS (SELECT 1 FROM public.colaboradores o WHERE o.id <> c.id AND o.status <> 'desligado'
                                                AND public.colaborador_email_corporativo(o) = public.colaborador_email_corporativo(c)) THEN 'email_corporativo_repetido' END,
         -- o cadastro diz um vinculo e o cargo pede outro
         CASE WHEN c.tipo_contrato IS NOT NULL AND (SELECT k.tipo_contrato_padrao FROM public.cargos k WHERE k.id = c.cargo_id) <> c.tipo_contrato
              THEN 'tipo_contrato_do_cargo' END
       ], NULL) AS falta_completar,
       (SELECT count(*) FROM public.colaboradores_conferencia f
         WHERE f.colaborador_id = c.id AND f.situacao = 'pendente') AS conferencias_pendentes
  FROM public.colaboradores c
 WHERE NOT COALESCE(c.metadata, '{}'::jsonb) ? 'arquivado';

CREATE OR REPLACE FUNCTION public.avisar_rh_cadastro_pendente()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  r record;
  v_linhas integer;
  v_total integer := 0;
BEGIN
  FOR r IN
    SELECT v.empresa_id, count(*) FILTER (WHERE 'empregador_id' = ANY (v.falta_completar)) AS sem_cnpj,
           count(*) FILTER (WHERE 'tipo_contrato_do_cargo' = ANY (v.falta_completar)) AS vinculo,
           count(*) FILTER (WHERE 'jornada_id' = ANY (v.falta_completar)) AS sem_jornada,
           count(*) FILTER (WHERE 'cidade_do_departamento' = ANY (v.falta_completar)) AS sem_cidade,
           count(*) FILTER (WHERE v.falta_completar && ARRAY['email_corporativo', 'email_corporativo_repetido']) AS sem_email
      FROM public.vw_colaboradores_situacao_cadastro v JOIN public.colaboradores c ON c.id = v.colaborador_id
     WHERE public.colaborador_trabalha(c.status, c.metadata)
     GROUP BY v.empresa_id
    HAVING count(*) FILTER (WHERE v.falta_completar && ARRAY['empregador_id', 'tipo_contrato_do_cargo', 'jornada_id', 'cidade_do_departamento', 'email_corporativo', 'email_corporativo_repetido']) > 0
  LOOP
    INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
    SELECT DISTINCT ur.user_id, r.empresa_id, 'aviso', 'Cadastros para completar',
           concat_ws(' ', CASE WHEN r.sem_cnpj > 0 THEN r.sem_cnpj || ' pessoa(s) sem o CNPJ de registro definido.' END,
                          CASE WHEN r.vinculo > 0 THEN r.vinculo || ' pessoa(s) com vínculo diferente do previsto para o cargo.' END,
                          CASE WHEN r.sem_jornada > 0 THEN r.sem_jornada || ' pessoa(s) com horário a confirmar: o ponto não gera hora extra nem falta.' END,
                          CASE WHEN r.sem_cidade > 0 THEN r.sem_cidade || ' pessoa(s) sem cidade no departamento, ou com cidade sem feriado cadastrado.' END,
                          CASE WHEN r.sem_email > 0 THEN r.sem_email || ' pessoa(s) que usam sistema sem e-mail corporativo próprio.' END),
           'cadastro_pendente', r.empresa_id
      FROM public.user_roles ur
      JOIN public.user_empresas ue ON ue.user_id = ur.user_id AND ue.empresa_id = r.empresa_id
     WHERE (ur.role = 'rh' OR (ur.role = 'admin' AND NOT EXISTS (
              SELECT 1 FROM public.user_roles x JOIN public.user_empresas y ON y.user_id = x.user_id
               WHERE x.role = 'rh' AND y.empresa_id = r.empresa_id)))
       AND NOT EXISTS (SELECT 1 FROM public.notificacoes n WHERE n.user_id = ur.user_id AND n.entidade_tipo = 'cadastro_pendente'
                          AND n.entidade_id = r.empresa_id AND n.created_at > now() - interval '6 days');
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    v_total := v_total + v_linhas;
  END LOOP;
  RETURN v_total;
END
$fn$;

RESET lock_timeout;
