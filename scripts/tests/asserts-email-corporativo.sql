-- Provas da 20261228172000, com pessoas ficticias (ensaio-semente.sql). Roda em BEGIN..ROLLBACK.
CREATE FUNCTION pg_temp.confere(nome text, passou boolean, detalhe text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT CASE WHEN passou IS TRUE THEN 'ok: ' || nome ELSE 'FALHOU: ' || nome || ' -> ' || coalesce(detalhe, 'nulo') END $$;
CREATE FUNCTION pg_temp.poe(usa boolean, corp text, geral text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN
  UPDATE public.colaboradores SET usa_sistema = usa, email_corporativo = corp, email = geral WHERE id = '00000000-0000-4000-8000-0000000000c9';
  RETURN (SELECT coalesce(string_agg(f, ',' ORDER BY f), 'nada') FROM public.vw_colaboradores_situacao_cadastro v, unnest(v.falta_completar) f
           WHERE v.colaborador_id = '00000000-0000-4000-8000-0000000000c9' AND f ~ 'sistema|email'); END $$;
UPDATE public.colaboradores SET usa_sistema = false, email_corporativo = 'Outra@PromoBrindes.com.br' WHERE id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere(n, r = e, r) FROM (SELECT n, e, pg_temp.poe(u, c, g) r FROM (VALUES
  ('sem resposta, pergunta', NULL::boolean, NULL, NULL, 'usa_sistema'),
  ('nao usa sistema: nada falta', false, NULL, NULL, 'nada'),
  ('usa sistema sem e-mail da empresa', true, NULL, 'pessoal@exemplo.com', 'email_corporativo'),
  ('com e-mail corporativo', true, 'fulano@promobrindes.com.br', NULL, 'nada'),
  ('o e-mail geral da empresa serve', true, NULL, 'Fulano@promobrindes.com.br', 'nada'),
  ('repetido com outra pessoa', true, 'outra@promobrindes.com.br', NULL, 'email_corporativo_repetido')) x(n, u, c, g, e)) y;
SELECT pg_temp.confere('o e-mail da lista e o mesmo que vai aos sistemas', bool_and(public.colaborador_email_corporativo(c) IS NOT DISTINCT FROM (public.colaborador_contrato(c) ->> 'email_corporativo'))) FROM public.colaboradores c;
SELECT pg_temp.confere('a carga aceita sim ou nao', public.carga_valor_aceito('public.colaboradores', 'usa_sistema', 'true') AND public.carga_valor_aceito('public.colaboradores', 'usa_sistema', 'false') AND NOT public.carga_valor_aceito('public.colaboradores', 'usa_sistema', 'talvez') AND public.colaborador_campo_preenchivel('usa_sistema') AND public.colaborador_campo_preenchivel('email_corporativo'));
DELETE FROM public.notificacoes WHERE entidade_tipo = 'cadastro_pendente';
SELECT pg_temp.confere('avisa o RH', public.avisar_rh_cadastro_pendente() >= 1);
SELECT pg_temp.confere('com o numero, sem nome nem e-mail', bool_or(mensagem ~ '1 pessoa\(s\) que usam sistema sem e-mail corporativo') AND NOT bool_or(mensagem ~* 'ficticio|@'), string_agg(mensagem, ' | ')) FROM public.notificacoes WHERE entidade_tipo = 'cadastro_pendente';
