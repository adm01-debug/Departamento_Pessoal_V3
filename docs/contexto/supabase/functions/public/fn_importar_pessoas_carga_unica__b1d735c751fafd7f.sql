CREATE OR REPLACE FUNCTION public.fn_importar_pessoas_carga_unica(p_empresa uuid, p_pessoas jsonb, p_arquivar uuid[] DEFAULT '{}'::uuid[], p_gravar boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  r jsonb;
  k text;
  v_tabela text;
  v_ref text;
  v_dados jsonb;
  v_sit text;
  v_id uuid;
  v_ids uuid[];
  v_atual public.colaboradores;
  v_nova public.colaboradores;
  v_novas public.colaboradores[] := '{}';
  v_mapa jsonb := '{}';          -- ref -> id
  v_prob jsonb := '[]';
  v_bloq text[] := '{}';
  v_cpf text;
  v_patch jsonb;
  v_completa boolean;
  v_arquivadas int := 0; v_inseridas int := 0; v_atualizadas int := 0; v_iguais int := 0;
  v_completas int := 0; v_incompletas int := 0; v_conf int; v_n int; v_linhas int;
  v_ligadas jsonb := '{}';
  v_resposta jsonb;
BEGIN
  IF p_empresa IS NULL OR NOT EXISTS (SELECT 1 FROM public.empresas WHERE id = p_empresa) THEN
    RAISE EXCEPTION 'empresa inexistente' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_pessoas) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'p_pessoas deve ser uma lista' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('carga_pessoas:' || p_empresa::text, 0));

  BEGIN  -- subtransacao: o ensaio desfaz tudo daqui para baixo
    CREATE TEMP TABLE IF NOT EXISTS _carga (
      ref text, id uuid, situacao text, gestor_ref text, cpf text, bitrix_id text, matricula text, email text,
      dados jsonb, extra jsonb, bloqueada boolean DEFAULT false
    ) ON COMMIT DROP;
    TRUNCATE _carga;

    -- Entrada: textos vazios viram ausencia; CPF e PIS so com digitos.
    FOR r IN SELECT value FROM jsonb_array_elements(p_pessoas) LOOP
      v_ref := COALESCE(NULLIF(btrim(r ->> 'ref'), ''), 'linha ' || ((SELECT count(*) FROM _carga) + 1));
      SELECT COALESCE(jsonb_object_agg(e.key, CASE WHEN jsonb_typeof(e.value) = 'string'
                                                   THEN to_jsonb(btrim(e.value #>> '{}')) ELSE e.value END), '{}')
        INTO v_dados
        FROM jsonb_each(COALESCE(r -> 'dados', '{}')) e
       WHERE jsonb_typeof(e.value) <> 'null' AND btrim(e.value #>> '{}') <> '';
      IF v_dados ? 'cpf' THEN
        v_dados := v_dados || jsonb_build_object('cpf', regexp_replace(v_dados ->> 'cpf', '\D', '', 'g'));
      END IF;
      IF v_dados ? 'pis_pasep' THEN
        v_dados := v_dados || jsonb_build_object('pis_pasep', regexp_replace(v_dados ->> 'pis_pasep', '\D', '', 'g'));
      END IF;
      FOR k IN SELECT key FROM unnest(ARRAY['email', 'email_corporativo', 'email_pessoal']) AS key WHERE v_dados ? key LOOP
        v_dados := v_dados || jsonb_build_object(k, lower(v_dados ->> k));
      END LOOP;
      INSERT INTO _carga (ref, situacao, gestor_ref, cpf, bitrix_id, matricula, email, dados, extra)
      VALUES (v_ref, NULLIF(btrim(r ->> 'situacao'), ''), NULLIF(btrim(r ->> 'gestor_ref'), ''),
              v_dados ->> 'cpf', v_dados ->> 'bitrix_id', v_dados ->> 'matricula', v_dados ->> 'email',
              v_dados, r - 'dados');

      -- id e a unica coluna de controle aceita: mantem o do banco antigo e deixa a carga repetivel.
      FOR k IN SELECT jsonb_object_keys(v_dados - 'id') LOOP
        IF NOT public.colaborador_campo_preenchivel(k) THEN
          v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'campo_desconhecido', 'campo', k, 'bloqueia', true);
        END IF;
        -- Aponta o campo, sem repetir o valor.
        IF NOT public.carga_valor_aceito('public.colaboradores', k, v_dados ->> k) THEN
          v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'valor_invalido', 'campo', k, 'bloqueia', true);
        END IF;
      END LOOP;
    END LOOP;

    -- Linhas ligadas: campo que nao existe ou valor que nao serve deixa so aquela linha de fora.
    FOR v_ref, v_tabela, k, v_dados IN
      SELECT c.ref, t.tabela, t.chave, c.extra -> t.chave
        FROM _carga c CROSS JOIN (VALUES
          ('contas_bancarias', 'conta'), ('contatos_emergencia', 'contato_emergencia'), ('deficiencias', 'deficiencia'),
          ('periodos_experiencia', 'experiencia'), ('formacoes_academicas', 'formacao')) t(tabela, chave)
       WHERE jsonb_typeof(c.extra -> t.chave) = 'object' LOOP
      SELECT string_agg(e.key, ', ') INTO v_sit FROM jsonb_each_text(jsonb_strip_nulls(v_dados)) e
       WHERE NOT public.carga_valor_aceito(('public.' || v_tabela)::regclass, e.key, e.value);
      IF v_sit IS NOT NULL THEN
        v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'linha_ligada_invalida', 'campo', k || ': ' || v_sit, 'bloqueia', false);
        UPDATE _carga SET extra = extra - k WHERE ref = v_ref;
      END IF;
    END LOOP;

    -- Problemas que impedem gravar a pessoa.
    v_prob := v_prob || COALESCE((SELECT jsonb_agg(p) FROM (
      SELECT jsonb_build_object('ref', ref, 'tipo', 'ref_repetida', 'bloqueia', true) p
        FROM _carga GROUP BY ref HAVING count(*) > 1
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'situacao_invalida', 'bloqueia', true) FROM _carga
       WHERE situacao IS NULL OR situacao NOT IN ('ativo', 'ferias', 'afastado', 'desligado')
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'nome_ausente', 'bloqueia', true) FROM _carga
       WHERE length(COALESCE(dados ->> 'nome_completo', '')) < 3
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'id_invalido', 'bloqueia', true) FROM _carga
       WHERE dados ? 'id' AND dados ->> 'id' !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'sem_identificador', 'bloqueia', true) FROM _carga
       WHERE cpf IS NULL AND bitrix_id IS NULL AND NOT dados ? 'id'
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'situacao_contradiz_desligamento', 'campo', 'data_desligamento', 'bloqueia', true) FROM _carga
       WHERE situacao <> 'desligado' AND dados ? 'data_desligamento'
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'cpf_repetido_na_carga', 'bloqueia', true) FROM _carga
       WHERE cpf IN (SELECT cpf FROM _carga WHERE cpf IS NOT NULL GROUP BY cpf HAVING count(*) > 1)
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'bitrix_repetido_na_carga', 'bloqueia', true) FROM _carga
       WHERE bitrix_id IN (SELECT bitrix_id FROM _carga WHERE bitrix_id IS NOT NULL GROUP BY bitrix_id HAVING count(*) > 1)
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'id_repetido_na_carga', 'bloqueia', true) FROM _carga
       WHERE dados ->> 'id' IN (SELECT dados ->> 'id' FROM _carga WHERE dados ? 'id' GROUP BY 1 HAVING count(*) > 1)
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'desligamento_antes_da_admissao', 'campo', 'data_desligamento', 'bloqueia', true) FROM _carga
       WHERE dados ->> 'data_desligamento' < dados ->> 'data_admissao'
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'jornada_inexistente', 'campo', 'jornada_id', 'bloqueia', true) FROM _carga c
       WHERE dados ? 'jornada_id' AND NOT EXISTS (SELECT 1 FROM public.jornadas j
              WHERE j.id::text = c.dados ->> 'jornada_id' AND j.empresa_id = p_empresa)
      UNION ALL
      SELECT jsonb_build_object('ref', ref, 'tipo', 'cargo_inexistente', 'campo', 'cargo_id', 'bloqueia', true) FROM _carga c
       WHERE dados ? 'cargo_id' AND NOT EXISTS (SELECT 1 FROM public.cargos g
              WHERE g.id::text = c.dados ->> 'cargo_id' AND g.empresa_id = p_empresa)
    ) t), '[]');

    -- Exemplos primeiro: liberam CPF, matricula e e-mail, que ficam guardados no proprio registro.
    v_prob := v_prob || COALESCE((SELECT jsonb_agg(jsonb_build_object('ref', x.id, 'tipo', x.tipo, 'bloqueia', true)) FROM (
      SELECT a.id, CASE
          WHEN c.id IS NULL THEN 'exemplo_inexistente_nesta_empresa'
          WHEN c.bitrix_id IS NOT NULL THEN 'exemplo_tem_codigo_do_bitrix'
          WHEN EXISTS (SELECT 1 FROM _carga g WHERE g.dados ->> 'id' = c.id::text
                          OR g.cpf = regexp_replace(c.cpf, '\D', '', 'g')
                          OR lower(g.dados ->> 'nome_completo') = lower(btrim(c.nome_completo)))
            THEN 'exemplo_parece_pessoa_da_carga'
          WHEN EXISTS (SELECT 1 FROM public.batidas_ponto b WHERE b.colaborador_id = c.id AND b.origem = 'relogio')
            THEN 'exemplo_tem_batida_do_relogio'
        END AS tipo
        FROM unnest(p_arquivar) a(id)
        LEFT JOIN public.colaboradores c ON c.id = a.id AND c.empresa_id = p_empresa) x
      WHERE x.tipo IS NOT NULL), '[]');

    UPDATE public.colaboradores c
       SET status = 'desligado',
           cadastro_incompleto = true,
           metadata = COALESCE(c.metadata, '{}'::jsonb) || jsonb_build_object(
             'arquivado', 'registro de exemplo',
             'antes_do_arquivo', jsonb_strip_nulls(jsonb_build_object(
               'cpf', c.cpf, 'matricula', c.matricula, 'email', c.email, 'status', c.status))),
           cpf = NULL, matricula = NULL, email = NULL
     WHERE c.id = ANY (p_arquivar) AND c.empresa_id = p_empresa
       AND NOT COALESCE(c.metadata, '{}'::jsonb) ? 'arquivado'
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_prob) p WHERE p ->> 'ref' = c.id::text);
    GET DIAGNOSTICS v_arquivadas = ROW_COUNT;

    -- Quem ja esta no DP: id, codigo do Bitrix ou CPF. Dois registros diferentes = contradicao.
    FOR r IN SELECT to_jsonb(c) FROM _carga c LOOP
      v_ref := r ->> 'ref';
      v_cpf := r ->> 'cpf';
      SELECT array_agg(DISTINCT c.id) INTO v_ids
        FROM public.colaboradores c
       WHERE c.empresa_id = p_empresa
         AND (c.id::text = r -> 'dados' ->> 'id' OR c.bitrix_id = r ->> 'bitrix_id'
              OR regexp_replace(c.cpf, '\D', '', 'g') = v_cpf);
      IF cardinality(v_ids) > 1 THEN
        v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'identidade_contraditoria', 'bloqueia', true);
        CONTINUE;
      END IF;
      v_id := v_ids[1];
      IF v_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = v_id
            AND ((v_cpf IS NOT NULL AND c.cpf IS NOT NULL AND regexp_replace(c.cpf, '\D', '', 'g') <> v_cpf)
              OR (r ->> 'bitrix_id' IS NOT NULL AND c.bitrix_id IS NOT NULL AND c.bitrix_id <> r ->> 'bitrix_id'))) THEN
        v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'cpf_ou_bitrix_diferente_do_cadastro', 'bloqueia', true);
        CONTINUE;
      END IF;
      IF v_id IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM _carga x WHERE x.id = v_id) THEN
          v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'identidade_contraditoria', 'bloqueia', true);
          CONTINUE;
        END IF;
        UPDATE _carga SET id = v_id WHERE ref = v_ref;
      ELSIF r -> 'dados' ? 'id' AND EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id::text = r -> 'dados' ->> 'id') THEN
        v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'id_de_outra_empresa', 'bloqueia', true);
      END IF;
    END LOOP;

    SELECT COALESCE(array_agg(DISTINCT p ->> 'ref'), '{}') INTO v_bloq
      FROM jsonb_array_elements(v_prob) p WHERE (p ->> 'bloqueia')::boolean;
    UPDATE _carga SET bloqueada = true WHERE ref = ANY (v_bloq);

    -- Repetidos que nao impedem: e-mail de setor e matricula em mais de uma pessoa ficam vazios.
    WITH rep AS (
      SELECT c.ref FROM _carga c WHERE NOT c.bloqueada AND c.email IS NOT NULL AND (
        c.email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
        OR (SELECT count(*) FROM _carga x WHERE x.email = c.email) > 1
        OR EXISTS (SELECT 1 FROM public.colaboradores d WHERE d.empresa_id = p_empresa AND lower(d.email) = c.email
                    AND d.id IS DISTINCT FROM c.id))
    ), limpa AS (
      UPDATE _carga c SET dados = c.dados - 'email' FROM rep WHERE c.ref = rep.ref RETURNING c.ref)
    SELECT v_prob || COALESCE(jsonb_agg(jsonb_build_object('ref', ref, 'tipo', 'email_repetido_ou_invalido', 'campo', 'email', 'bloqueia', false)), '[]')
      INTO v_prob FROM limpa;
    WITH rep AS (
      SELECT c.ref FROM _carga c WHERE NOT c.bloqueada AND c.matricula IS NOT NULL AND (
        (SELECT count(*) FROM _carga x WHERE x.matricula = c.matricula) > 1
        OR EXISTS (SELECT 1 FROM public.colaboradores d WHERE d.matricula = c.matricula AND d.id IS DISTINCT FROM c.id))
    ), limpa AS (
      UPDATE _carga c SET dados = c.dados - 'matricula' FROM rep WHERE c.ref = rep.ref RETURNING c.ref)
    SELECT v_prob || COALESCE(jsonb_agg(jsonb_build_object('ref', ref, 'tipo', 'matricula_repetida', 'campo', 'matricula', 'bloqueia', false)), '[]')
      INTO v_prob FROM limpa;

    -- Cargo fora da lista da empresa nao impede: entra com o nome, sem ligacao, e o RH cria ou escolhe.
    SELECT v_prob || COALESCE(jsonb_agg(jsonb_build_object('ref', c.ref, 'tipo', 'cargo_fora_da_lista', 'campo', 'cargo', 'bloqueia', false)), '[]')
      INTO v_prob FROM _carga c
     WHERE NOT c.bloqueada AND c.dados ? 'cargo' AND NOT c.dados ? 'cargo_id'
       AND NOT EXISTS (SELECT 1 FROM public.cargos g
                        WHERE g.empresa_id = p_empresa AND g.ativo AND lower(btrim(g.nome)) = lower(c.dados ->> 'cargo'));

    -- PIS repetido nao impede, mas o relogio nao reconhece ninguem por ele.
    SELECT v_prob || COALESCE(jsonb_agg(jsonb_build_object('ref', c.ref, 'tipo', 'pis_repetido', 'campo', 'pis_pasep', 'bloqueia', false)), '[]')
      INTO v_prob FROM _carga c
     WHERE NOT c.bloqueada AND c.dados ? 'pis_pasep' AND (
           (SELECT count(*) FROM _carga x WHERE x.dados ->> 'pis_pasep' = c.dados ->> 'pis_pasep') > 1
        OR EXISTS (SELECT 1 FROM public.colaboradores d WHERE d.empresa_id = p_empresa AND d.id IS DISTINCT FROM c.id
                    AND regexp_replace(d.pis_pasep, '\D', '', 'g') = c.dados ->> 'pis_pasep'));

    -- Prova uma a uma: o que o banco recusar tira so aquela pessoa, com o nome da regra.
    FOR r IN SELECT to_jsonb(c) FROM _carga c WHERE NOT bloqueada AND id IS NULL ORDER BY ref LOOP
      BEGIN
        v_nova := jsonb_populate_record(NULL::public.colaboradores, (r -> 'dados') || jsonb_build_object(
          'id', COALESCE((r -> 'dados' ->> 'id')::uuid, gen_random_uuid()), 'empresa_id', p_empresa,
          'created_at', now(), 'updated_at', now(), 'cargo', 'x', 'departamento', 'x',
          'salario_base', COALESCE(r -> 'dados' -> 'salario_base', '0'), 'periculosidade', false,
          'cadastro_incompleto', true, 'status', 'pendente'));
        INSERT INTO public.colaboradores SELECT (v_nova).*;
        RAISE EXCEPTION USING ERRCODE = 'P0E02', MESSAGE = 'prova';
      EXCEPTION
        WHEN SQLSTATE 'P0E02' THEN NULL;
        WHEN integrity_constraint_violation OR data_exception THEN
          GET STACKED DIAGNOSTICS k = CONSTRAINT_NAME;
          v_prob := v_prob || jsonb_build_object('ref', r ->> 'ref', 'tipo', 'recusada_pelo_banco', 'campo', COALESCE(NULLIF(k, ''), 'erro ' || SQLSTATE), 'bloqueia', true);
          UPDATE _carga SET bloqueada = true WHERE ref = r ->> 'ref';
      END;
    END LOOP;

    -- Id de cada um antes de gravar: o gestor entra no mesmo comando.
    SELECT COALESCE(jsonb_object_agg(ref, COALESCE(id, (dados ->> 'id')::uuid, gen_random_uuid())), '{}')
      INTO v_mapa FROM _carga WHERE NOT bloqueada;

    FOR r IN SELECT to_jsonb(c) FROM _carga c WHERE NOT bloqueada ORDER BY ref LOOP
      v_ref := r ->> 'ref';
      v_id := (v_mapa ->> v_ref)::uuid;
      v_sit := r ->> 'situacao';
      v_dados := r -> 'dados';

      IF r ->> 'gestor_ref' IS NOT NULL THEN
        k := COALESCE(
          v_mapa ->> (r ->> 'gestor_ref'),
          (SELECT v_mapa ->> c.ref FROM _carga c WHERE NOT c.bloqueada AND c.dados ->> 'id' = r ->> 'gestor_ref'),
          (SELECT c.id::text FROM public.colaboradores c WHERE c.empresa_id = p_empresa AND c.id::text = r ->> 'gestor_ref'));
        IF k IS NOT NULL AND k <> v_id::text THEN
          v_dados := v_dados || jsonb_build_object('supervisor_id', k);
        ELSE
          v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'gestor_nao_encontrado', 'campo', 'supervisor_id', 'bloqueia', false);
        END IF;
      END IF;
      IF v_sit = 'desligado' AND NOT v_dados ? 'data_desligamento' THEN
        v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'desligado_sem_data', 'campo', 'data_desligamento', 'bloqueia', false);
      END IF;

      SELECT * INTO v_atual FROM public.colaboradores WHERE id = v_id;
      IF NOT FOUND THEN
        v_completa := v_dados ?& ARRAY['cpf', 'nome_mae', 'data_admissao', 'tipo_contrato']
                      AND COALESCE((v_dados ->> 'salario_base')::numeric, 0) > 0;
        v_nova := jsonb_populate_record(NULL::public.colaboradores, v_dados || jsonb_build_object(
          'id', v_id, 'empresa_id', p_empresa, 'created_at', now(), 'updated_at', now(),
          'cargo', COALESCE(v_dados ->> 'cargo', 'A definir'),
          'departamento', COALESCE(v_dados ->> 'departamento', 'A definir'),
          'salario_base', COALESCE(v_dados -> 'salario_base', '0'),
          'periculosidade', COALESCE(v_dados -> 'periculosidade', 'false'),
          'moeda', 'BRL', 'moeda_base', 'BRL', 'version', 1,
          'metadata', CASE WHEN v_completa OR v_sit = 'desligado' THEN '{}'::jsonb
                           ELSE jsonb_build_object('situacao_na_carga', v_sit) END,
          'cadastro_incompleto', NOT v_completa,
          'status', CASE WHEN v_completa OR v_sit = 'desligado' THEN v_sit ELSE 'pendente' END));
        v_novas := v_novas || v_nova;
        IF v_completa THEN v_completas := v_completas + 1; ELSE v_incompletas := v_incompletas + 1; END IF;
      ELSE
        -- Ja existe: so preenche o que esta vazio; diferenca vira conferencia.
        SELECT COALESCE(jsonb_object_agg(e.key, e.value), '{}') INTO v_patch
          FROM jsonb_each(v_dados - 'id') e
         WHERE COALESCE(to_jsonb(v_atual) ->> e.key, '') = ''
            OR (e.key IN ('cargo', 'departamento') AND to_jsonb(v_atual) ->> e.key = 'A definir' AND e.value #>> '{}' <> 'A definir')
            OR (e.key = 'salario_base' AND v_atual.salario_base = 0 AND (e.value #>> '{}')::numeric > 0);
        -- Situacao nunca muda aqui: pendente segue o cadastro; o resto o RH confere.
        IF v_atual.status::text = 'pendente' AND v_atual.cadastro_incompleto AND v_sit <> 'desligado' THEN
          IF v_atual.metadata ->> 'situacao_na_carga' IS DISTINCT FROM v_sit THEN
            v_patch := v_patch || jsonb_build_object('metadata',
              COALESCE(v_atual.metadata, '{}'::jsonb) || jsonb_build_object('situacao_na_carga', v_sit));
          END IF;
        ELSIF v_atual.status::text <> v_sit THEN
          v_dados := v_dados || jsonb_build_object('status', v_sit);
          v_patch := v_patch - 'data_desligamento';
        END IF;
        INSERT INTO public.colaboradores_conferencia (empresa_id, colaborador_id, campo, valores)
        SELECT p_empresa, v_id, e.key, jsonb_build_object('dp', to_jsonb(v_atual) ->> e.key, 'carga', e.value #>> '{}')
          FROM jsonb_each(v_dados - 'id' - ARRAY(SELECT jsonb_object_keys(v_patch))) e
         WHERE to_jsonb(jsonb_populate_record(v_atual, jsonb_build_object(e.key, e.value))) -> e.key
               IS DISTINCT FROM to_jsonb(v_atual) -> e.key
           AND NOT EXISTS (SELECT 1 FROM public.colaboradores_conferencia f
                            WHERE f.colaborador_id = v_id AND f.campo = e.key
                              AND (f.situacao = 'pendente' OR f.valores ->> 'carga' = e.value #>> '{}'));
        IF jsonb_typeof(r -> 'extra' -> 'conta') = 'object' AND EXISTS (
             SELECT 1 FROM public.contas_bancarias b WHERE b.colaborador_id = v_id AND b.principal
                AND (b.agencia IS DISTINCT FROM r -> 'extra' -> 'conta' ->> 'agencia' OR b.conta IS DISTINCT FROM r -> 'extra' -> 'conta' ->> 'conta')) THEN
          v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'conta_diferente_do_cadastro', 'campo', 'conta', 'bloqueia', false);
        END IF;
        IF v_patch <> '{}'::jsonb THEN
          BEGIN
          EXECUTE (SELECT format('UPDATE public.colaboradores c SET %s FROM jsonb_populate_record(NULL::public.colaboradores, $1) n WHERE c.id = $2',
                                 string_agg(format('%1$I = n.%1$I', key), ', ')) FROM jsonb_object_keys(v_patch) key)
            USING v_patch, v_id;
          v_atualizadas := v_atualizadas + 1;
          EXCEPTION WHEN integrity_constraint_violation OR data_exception THEN
            GET STACKED DIAGNOSTICS k = CONSTRAINT_NAME;
            v_prob := v_prob || jsonb_build_object('ref', v_ref, 'tipo', 'recusada_pelo_banco', 'campo', COALESCE(NULLIF(k, ''), 'erro ' || SQLSTATE), 'bloqueia', true);
            UPDATE _carga SET bloqueada = true WHERE ref = v_ref;
          END;
        ELSE
          v_iguais := v_iguais + 1;
        END IF;
      END IF;
    END LOOP;

    INSERT INTO public.colaboradores SELECT (n).* FROM unnest(v_novas) n;
    GET DIAGNOSTICS v_inseridas = ROW_COUNT;

    -- Ligados a pessoa: so quando ela ainda nao tem nenhum.
    FOR v_tabela, k IN SELECT * FROM (VALUES
        ('contas_bancarias', 'conta'), ('contatos_emergencia', 'contato_emergencia'), ('deficiencias', 'deficiencia'),
        ('periodos_experiencia', 'experiencia'), ('formacoes_academicas', 'formacao')) t LOOP
      v_n := 0;
      FOR r IN SELECT (c.extra -> k) || jsonb_build_object('colaborador_id', v_mapa ->> c.ref)
                 FROM _carga c WHERE NOT c.bloqueada AND jsonb_typeof(c.extra -> k) = 'object' LOOP
        IF v_tabela = 'contas_bancarias' THEN
          r := '{"principal": true, "ativo": true, "tipo_conta": null}'::jsonb || r || jsonb_build_object('empresa_id', p_empresa);
        END IF;
        BEGIN
        EXECUTE (SELECT format('INSERT INTO public.%1$I (%2$s) SELECT %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1)
                                 WHERE NOT EXISTS (SELECT 1 FROM public.%1$I x WHERE x.colaborador_id = ($1 ->> ''colaborador_id'')::uuid)',
                               v_tabela, string_agg(quote_ident(key), ', ')) FROM jsonb_object_keys(r) key) USING r;
        GET DIAGNOSTICS v_linhas = ROW_COUNT;
        v_n := v_n + v_linhas;
        EXCEPTION WHEN integrity_constraint_violation OR data_exception THEN
          v_prob := v_prob || jsonb_build_object('ref', (SELECT key FROM jsonb_each_text(v_mapa) WHERE value = r ->> 'colaborador_id'),
                                                 'tipo', 'linha_ligada_recusada_pelo_banco', 'campo', k, 'bloqueia', false);
        END;
      END LOOP;
      v_ligadas := v_ligadas || jsonb_build_object(v_tabela, v_n);
    END LOOP;

    -- Diferencas que a preparacao da carga ja encontrou entre as origens.
    SELECT v_prob || COALESCE(jsonb_agg(jsonb_build_object('ref', c.ref, 'tipo', 'conferencia_sem_campo_ou_valores', 'bloqueia', false)), '[]')
      INTO v_prob
      FROM _carga c CROSS JOIN LATERAL jsonb_array_elements(
             CASE WHEN jsonb_typeof(c.extra -> 'conferencia') = 'array' THEN c.extra -> 'conferencia' ELSE '[]' END) f
     WHERE NOT c.bloqueada AND NOT COALESCE(length(f ->> 'campo') > 0 AND jsonb_typeof(f -> 'valores') = 'object'
                                            AND f -> 'valores' <> '{}'::jsonb, false);
    INSERT INTO public.colaboradores_conferencia (empresa_id, colaborador_id, campo, valores)
    SELECT p_empresa, (v_mapa ->> c.ref)::uuid, f ->> 'campo', f -> 'valores'
      FROM _carga c CROSS JOIN LATERAL jsonb_array_elements(
             CASE WHEN jsonb_typeof(c.extra -> 'conferencia') = 'array' THEN c.extra -> 'conferencia' ELSE '[]' END) f
     WHERE NOT c.bloqueada
       AND length(COALESCE(f ->> 'campo', '')) > 0
       AND jsonb_typeof(f -> 'valores') = 'object' AND f -> 'valores' <> '{}'::jsonb
       AND NOT EXISTS (SELECT 1 FROM public.colaboradores_conferencia x
                        WHERE x.colaborador_id = (v_mapa ->> c.ref)::uuid AND x.campo = f ->> 'campo'
                          AND (x.situacao = 'pendente' OR x.valores = f -> 'valores'));

    -- O arquivo do banco antigo passa a apontar para a pessoa.
    UPDATE public.legado_people_hub a SET colaborador_id = c.id
      FROM public.colaboradores c
     WHERE a.empresa_id = p_empresa AND a.colaborador_id IS NULL
       AND c.empresa_id = p_empresa AND c.id::text = a.pessoa_origem_id;

    SELECT count(*) INTO v_conf FROM public.colaboradores_conferencia
     WHERE empresa_id = p_empresa AND situacao = 'pendente';
    v_resposta := jsonb_build_object(
      'gravado', p_gravar, 'recebidas', jsonb_array_length(p_pessoas),
      'novas', v_inseridas, 'completas', v_completas, 'incompletas', v_incompletas,
      'atualizadas', v_atualizadas, 'iguais', v_iguais, 'arquivadas', v_arquivadas,
      'bloqueadas', (SELECT count(*) FROM _carga WHERE bloqueada),
      'ligadas', v_ligadas, 'conferencias_pendentes', v_conf, 'problemas', v_prob, 'ids', v_mapa);

    IF NOT p_gravar THEN
      RAISE EXCEPTION USING ERRCODE = 'P0E01', MESSAGE = 'ensaio', DETAIL = v_resposta::text;
    END IF;
  EXCEPTION WHEN SQLSTATE 'P0E01' THEN
    GET STACKED DIAGNOSTICS k = PG_EXCEPTION_DETAIL;
    RETURN k::jsonb - 'ids';
  END;
  RETURN v_resposta;
END
$function$
