CREATE OR REPLACE FUNCTION public.avisar_rh_cadastro_pendente()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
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
$function$
