CREATE OR REPLACE FUNCTION public.ponto_rep_juntar_sedes(_colaborador_id uuid, _empresa_id uuid, _data date)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_batida record;
  v_troca record;
  v_ordem integer := 0;
  v_ids uuid[] := '{}';
  v_ordens integer[] := '{}';
  v_afetadas integer := 0;
BEGIN
  -- Lancamento feito por pessoa fica na ordem 13 em diante e nao disputa posicao com o relogio. So vai para o RH
  -- decidir quando houver batida de outra origem numa posicao do relogio, ou marcacao demais para as 12 posicoes.
  IF EXISTS (SELECT 1 FROM public.batidas_ponto b
              WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem IS DISTINCT FROM 'relogio'
                AND (b.ordem <= 12 OR (SELECT count(DISTINCT (m.hora, m.tipo)) FROM public.ponto_rep_marcacoes_do_dia(_colaborador_id, _data) m) > 6)) THEN
    RETURN NULL;
  END IF;

  -- Correcao feita no relogio: a batida que sumiu e a que apareceu, no mesmo relogio, sao a mesma.
  FOR v_troca IN
    WITH alvo AS (
      SELECT DISTINCT ON (m.hora, m.tipo) m.dispositivo_id, m.hora, m.tipo
        FROM public.ponto_rep_marcacoes_do_dia(_colaborador_id, _data) m ORDER BY m.hora, m.tipo, m.dispositivo_id
    ), sobra AS (
      SELECT b.id, b.hora, b.tipo, b.dispositivo_id,
             row_number() OVER (PARTITION BY b.dispositivo_id, b.tipo ORDER BY b.hora) AS n
        FROM public.batidas_ponto b
       WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem = 'relogio'
         AND NOT EXISTS (SELECT 1 FROM alvo a WHERE a.hora = b.hora AND a.tipo = b.tipo)
    ), falta AS (
      SELECT a.*, row_number() OVER (PARTITION BY a.dispositivo_id, a.tipo ORDER BY a.hora) AS n
        FROM alvo a
       WHERE NOT EXISTS (SELECT 1 FROM public.batidas_ponto b
                          WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem = 'relogio' AND b.hora = a.hora AND b.tipo = a.tipo)
    )
    SELECT s.id, s.hora AS hora_antiga, s.tipo, f.hora, f.dispositivo_id
      FROM sobra s JOIN falta f ON f.dispositivo_id::text = s.dispositivo_id AND f.tipo = s.tipo AND f.n = s.n
  LOOP
    UPDATE public.batidas_ponto
       SET hora = v_troca.hora,
           hash_digital = encode(digest(_colaborador_id::text || _data::text || v_troca.hora::text || v_troca.tipo ||
                                        v_troca.dispositivo_id::text || '', 'sha256'), 'hex'),
           hash_integridade = encode(digest(_colaborador_id::text || '|' || _data::text || '|' || v_troca.hora::text || '|' ||
                                            v_troca.tipo || '|' || v_troca.dispositivo_id::text, 'sha256'), 'hex'),
           updated_at = now()
     WHERE id = v_troca.id;
    INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_anteriores, dados_novos, justificativa)
    VALUES ('batidas_ponto', v_troca.id, 'UPDATE',
            jsonb_build_object('hora', v_troca.hora_antiga, 'tipo', v_troca.tipo),
            jsonb_build_object('hora', v_troca.hora, 'tipo', v_troca.tipo),
            'correcao vinda do Ponto AtecSoft (duas sedes)');
    v_afetadas := v_afetadas + 1;
  END LOOP;

  -- Ordem do dia pelo horario: entrada ocupa posicao impar, saida ocupa par.
  FOR v_batida IN
    SELECT b.id, x.hora, x.tipo, x.dispositivo_id
      FROM (SELECT DISTINCT ON (u.hora, u.tipo) u.hora, u.tipo, u.dispositivo_id
              FROM (SELECT m.hora, m.tipo, m.dispositivo_id::text AS dispositivo_id
                      FROM public.ponto_rep_marcacoes_do_dia(_colaborador_id, _data) m
                    UNION ALL
                    SELECT b2.hora, b2.tipo, b2.dispositivo_id FROM public.batidas_ponto b2
                     WHERE b2.colaborador_id = _colaborador_id AND b2.data = _data AND b2.origem = 'relogio') u
             ORDER BY u.hora, u.tipo, u.dispositivo_id) x
      LEFT JOIN public.batidas_ponto b
        ON b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem = 'relogio' AND b.hora = x.hora AND b.tipo = x.tipo
     ORDER BY x.hora, (x.tipo = 'entrada')
  LOOP
    v_ordem := v_ordem + CASE WHEN (v_ordem % 2 = 0) = (v_batida.tipo = 'entrada') THEN 1 ELSE 2 END;
    IF v_batida.id IS NULL THEN
      v_batida.id := gen_random_uuid();
      -- Entra numa posicao livre; a definitiva vem abaixo, com as outras.
      INSERT INTO public.batidas_ponto (
        id, colaborador_id, empresa_id, data, hora, ordem, tipo, origem, dispositivo_id, is_offline, ajustado)
      VALUES (v_batida.id, _colaborador_id, _empresa_id, _data, v_batida.hora, 1000 + v_ordem, v_batida.tipo, 'relogio',
              v_batida.dispositivo_id, false, false);
      v_afetadas := v_afetadas + 1;
    END IF;
    v_ids := v_ids || v_batida.id;
    v_ordens := v_ordens || v_ordem;
  END LOOP;

  -- Troca de posicao em dois passos: a numeracao e unica por pessoa e data.
  UPDATE public.batidas_ponto b SET ordem = 2000 + n.ordem, updated_at = now()
    FROM unnest(v_ids, v_ordens) AS n(id, ordem) WHERE b.id = n.id AND b.ordem <> n.ordem;
  UPDATE public.batidas_ponto b SET ordem = n.ordem, updated_at = now()
    FROM unnest(v_ids, v_ordens) AS n(id, ordem) WHERE b.id = n.id AND b.ordem <> n.ordem;

  RETURN v_afetadas;
END
$function$
