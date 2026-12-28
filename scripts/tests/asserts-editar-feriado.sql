-- Provas da 20261227170000, com datas ficticias (ensaio-semente.sql). Roda em BEGIN..ROLLBACK.
CREATE FUNCTION pg_temp.confere(nome text, passou boolean, detalhe text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT CASE WHEN passou IS TRUE THEN 'ok: ' || nome ELSE 'FALHOU: ' || nome || ' -> ' || coalesce(detalhe, 'nulo') END $$;
CREATE FUNCTION pg_temp.tenta(n text, cmd text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated; EXECUTE cmd INTO r; RESET ROLE; RETURN coalesce(r, 'nada mudou');
EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN 'erro: ' || SQLERRM; END $$;
INSERT INTO public.feriados(id, data, descricao, tipo, empresa_id) VALUES ('00000000-0000-4000-8000-0000000fe001', '2027-02-09', 'Carnaval', 'facultativo', '00000000-0000-4000-8000-0000000000a1');
-- sem destino ligado, o kit guarda o aviso em evento_publicacao_falha
CREATE TEMP VIEW avisos AS SELECT tipo, chave_unica AS chave, dados FROM public.outbox UNION ALL SELECT tipo, chave_negocio, dados FROM public.evento_publicacao_falha;
CREATE FUNCTION pg_temp.muda(n text, nome text) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.tenta(n, format('UPDATE public.feriados SET descricao = %L WHERE id = ''00000000-0000-4000-8000-0000000fe001'' RETURNING descricao', nome)) $$;
SELECT pg_temp.confere('o RH altera o feriado', r = 'Carnaval A', r) FROM (SELECT pg_temp.muda('2', 'Carnaval A') r) t;
SELECT pg_temp.confere('volta ao nome antigo', r = 'Carnaval', r) FROM (SELECT pg_temp.muda('2', 'Carnaval') r) t;
SELECT pg_temp.confere('e altera de novo', r = 'Carnaval A', r) FROM (SELECT pg_temp.muda('2', 'Carnaval A') r) t;
SELECT pg_temp.confere('usuario comum e RH de outra empresa nao alteram: ' || n, r <> 'Invasao', r) FROM (SELECT n, pg_temp.muda(n, 'Invasao') r FROM unnest(ARRAY['4', '5']) n) t;
UPDATE public.feriados SET descricao = descricao WHERE id = '00000000-0000-4000-8000-0000000fe001';
SELECT pg_temp.confere('tres avisos, cada um com a sua chave', count(*) = 3 AND count(DISTINCT chave) = 3, count(*)::text) FROM avisos WHERE tipo = 'calendario.feriado.alterado' AND dados ->> 'feriado_id' = '00000000-0000-4000-8000-0000000fe001';
SELECT pg_temp.confere('o RH exclui', r = 'Carnaval A', r) FROM (SELECT pg_temp.tenta('2', 'DELETE FROM public.feriados WHERE id = ''00000000-0000-4000-8000-0000000fe001'' RETURNING descricao') r) t;
SELECT pg_temp.confere('e avisa', count(*) = 1, count(*)::text) FROM avisos WHERE tipo = 'calendario.feriado.removido' AND dados ->> 'feriado_id' = '00000000-0000-4000-8000-0000000fe001';
