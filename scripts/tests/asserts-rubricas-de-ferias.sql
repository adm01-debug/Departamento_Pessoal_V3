-- Rubricas de ferias para a contabilidade (20261228093000), por papel. Roda em BEGIN..ROLLBACK com ensaio-semente.sql.
CREATE FUNCTION pg_temp.eu(n text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-4000-8000-00000000000'||n,'role','authenticated')::text, true) $$;
CREATE FUNCTION pg_temp.tenta(n text, cmd text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  PERFORM pg_temp.eu(n); SET LOCAL ROLE authenticated;
  EXECUTE cmd; RESET ROLE; RETURN 'feito';
EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.confere(titulo text, ok boolean, obtido text) RETURNS text LANGUAGE sql AS
  $$ SELECT CASE WHEN ok THEN 'ok: '||titulo ELSE 'FALHOU: '||titulo||' -> '||coalesce(obtido,'nulo') END $$;

SET LOCAL session_replication_role=replica;
INSERT INTO public.periodos_aquisitivos(id,colaborador_id,data_inicio,data_fim,data_limite_concessao,empresa_id) VALUES ('00000000-0000-4000-8000-0000000000f0','00000000-0000-4000-8000-0000000000c9','2025-01-01','2025-12-31','2027-12-31','00000000-0000-4000-8000-0000000000a1');
INSERT INTO public.ferias(id,periodo_aquisitivo_id,colaborador_id,empresa_id,data_inicio,data_fim,dias_gozo,data_pagamento,salario_base,valor_ferias,valor_terco,valor_total,valor_liquido,status) VALUES
 ('00000000-0000-4000-8000-0000000000fe','00000000-0000-4000-8000-0000000000f0','00000000-0000-4000-8000-0000000000c9','00000000-0000-4000-8000-0000000000a1','2027-04-01','2027-04-30',30,'2027-03-30',3000,3000,1000,4000,4000,'aprovada');
INSERT INTO public.rubricas_folha(id,codigo,descricao,tipo) VALUES ('00000000-0000-4000-8000-0000000000f1','1050','Ferias','provento'),('00000000-0000-4000-8000-0000000000f2','1051','Terco','provento');
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('rubricas: '||papel, r LIKE e, r) FROM (VALUES ('3','gestor nao gera','Sem permiss%'),('2','RH gera','feito'),('2','gerar de novo nao duplica','feito')) x(n,papel,e), LATERAL (SELECT pg_temp.tenta(n,format('SELECT public.gerar_rubricas_ferias(%L)','00000000-0000-4000-8000-0000000000fe')) r) y;
SELECT pg_temp.confere('rubricas: competencia, dias e valores certos', count(*)=2 AND bool_and(competencia='2027-04' AND referencia=30) AND sum(e.valor)=(SELECT valor_total FROM public.ferias WHERE id=min(e.origem_ferias_id::text)::uuid), count(*)::text) FROM public.eventos_variaveis e;

-- caminhos que chamam a funcao: mandar para a contabilidade e a conciliacao
SET LOCAL session_replication_role=replica; DELETE FROM public.eventos_variaveis; SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('contabilidade: RH manda as ferias', r='feito', r) FROM (SELECT pg_temp.tenta('2','UPDATE public.ferias SET enviado_contabilidade=true WHERE id=''00000000-0000-4000-8000-0000000000fe''') r) t;
SELECT pg_temp.confere('contabilidade: as linhas nasceram junto', count(*)=2, count(*)::text) FROM public.eventos_variaveis WHERE origem_ferias_id='00000000-0000-4000-8000-0000000000fe';
SET LOCAL session_replication_role=replica; DELETE FROM public.eventos_variaveis; SET LOCAL session_replication_role=origin;
SELECT set_config('request.jwt.claims','',true) IS NOT NULL;
SELECT count(*) >= 1 FROM public.reconciliar_ferias_folha_batch();
SELECT pg_temp.confere('conciliacao: a rotina sem usuario gera o que falta', count(*)=2, count(*)::text) FROM public.eventos_variaveis WHERE origem_ferias_id='00000000-0000-4000-8000-0000000000fe';
