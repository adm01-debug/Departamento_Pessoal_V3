-- Base para receber as pessoas numa carga so (nenhuma pessoa entra por aqui).
--   1. arquivo com as linhas originais do banco antigo, so leitura do RH;
--   2. jornada de cada pessoa;
--   3. contrato so e obrigatorio quando o cadastro esta completo;
--   4. conferencia de cadastro: campo, valor de cada origem, escolhido, quem e quando;
--   5. situacao do cadastro (o que falta) por pessoa;
--   6. importacao unica, com ensaio, sem inventar dado e com lista de problemas;
--   7. divergencias do ponto: a trilha volta a registrar quem resolveu.

-- 1. ARQUIVO DO BANCO ANTIGO ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.legado_people_hub (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  tabela_origem text NOT NULL,
  id_origem text NOT NULL,
  pessoa_origem_id text,
  colaborador_id uuid REFERENCES public.colaboradores(id),
  linha jsonb NOT NULL,
  copiado_em timestamptz NOT NULL,
  carregado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT legado_people_hub_linha_chk CHECK (jsonb_typeof(linha) = 'object'),
  -- system_config pode ter senha ou chave: fica so na copia do banco antigo.
  CONSTRAINT legado_people_hub_tabela_chk CHECK (
    tabela_origem ~ '^[a-z][a-z0-9_]{1,62}$' AND tabela_origem <> 'system_config'),
  CONSTRAINT legado_people_hub_origem_key UNIQUE (empresa_id, tabela_origem, id_origem)
);
CREATE INDEX IF NOT EXISTS idx_legado_people_hub_colaborador
  ON public.legado_people_hub (colaborador_id, tabela_origem) WHERE colaborador_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_legado_people_hub_pessoa
  ON public.legado_people_hub (empresa_id, pessoa_origem_id) WHERE pessoa_origem_id IS NOT NULL;

COMMENT ON TABLE public.legado_people_hub IS
  'Linhas originais do banco antigo de pessoas e ponto. Historico: nunca entra em batidas_ponto nem em registros_ponto.';

ALTER TABLE public.legado_people_hub ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legado_people_hub FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.legado_people_hub FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.legado_people_hub TO authenticated;
GRANT SELECT, INSERT ON TABLE public.legado_people_hub TO service_role;
GRANT UPDATE (colaborador_id) ON TABLE public.legado_people_hub TO service_role;

-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS legado_people_hub_leitura_rh ON public.legado_people_hub;
CREATE POLICY legado_people_hub_leitura_rh ON public.legado_people_hub
  FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id));

CREATE OR REPLACE FUNCTION public.fn_legado_people_hub_protege()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'o arquivo do banco antigo nao se apaga' USING ERRCODE = '42501';
  END IF;
  -- So a ligacao com a pessoa pode ser preenchida, uma vez.
  IF to_jsonb(NEW) - 'colaborador_id' IS DISTINCT FROM to_jsonb(OLD) - 'colaborador_id'
     OR (OLD.colaborador_id IS NOT NULL AND NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id) THEN
    RAISE EXCEPTION 'a linha original do banco antigo nao muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_legado_people_hub_protege() FROM PUBLIC, anon, authenticated;

-- audit-migration-style: allow-silent-drop triggers criados nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_legado_people_hub_protege ON public.legado_people_hub;
CREATE TRIGGER trg_legado_people_hub_protege
  BEFORE UPDATE OR DELETE ON public.legado_people_hub
  FOR EACH ROW EXECUTE FUNCTION public.fn_legado_people_hub_protege();
-- audit-migration-style: allow-silent-drop recriado logo abaixo nesta migration
DROP TRIGGER IF EXISTS trg_legado_people_hub_protege_truncate ON public.legado_people_hub;
CREATE TRIGGER trg_legado_people_hub_protege_truncate
  BEFORE TRUNCATE ON public.legado_people_hub
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_legado_people_hub_protege();

-- Repetir a carga nao duplica; linha com o mesmo id e conteudo diferente e contada, nunca trocada.
CREATE OR REPLACE FUNCTION public.fn_arquivar_people_hub(
  p_empresa uuid, p_tabela text, p_linhas jsonb, p_copiado_em timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_recebidas int := jsonb_array_length(p_linhas);
  v_sem_id int;
  v_novas int;
  v_diferentes int;
BEGIN
  SELECT count(*) INTO v_sem_id FROM jsonb_array_elements(p_linhas) l WHERE NULLIF(l ->> 'id', '') IS NULL;

  INSERT INTO public.legado_people_hub (empresa_id, tabela_origem, id_origem, pessoa_origem_id, linha, copiado_em)
  SELECT p_empresa, p_tabela, l ->> 'id',
         CASE WHEN p_tabela = 'colaboradores' THEN l ->> 'id' ELSE NULLIF(l ->> 'colaborador_id', '') END,
         l, p_copiado_em
    FROM jsonb_array_elements(p_linhas) l
   WHERE NULLIF(l ->> 'id', '') IS NOT NULL
  ON CONFLICT ON CONSTRAINT legado_people_hub_origem_key DO NOTHING;
  GET DIAGNOSTICS v_novas = ROW_COUNT;

  SELECT count(*) INTO v_diferentes
    FROM jsonb_array_elements(p_linhas) l
    JOIN public.legado_people_hub a
      ON a.empresa_id = p_empresa AND a.tabela_origem = p_tabela AND a.id_origem = l ->> 'id'
   WHERE a.linha IS DISTINCT FROM l;

  RETURN jsonb_build_object('recebidas', v_recebidas, 'novas', v_novas,
                            'sem_id', v_sem_id, 'diferentes_do_arquivo', v_diferentes);
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_arquivar_people_hub(uuid, text, jsonb, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_arquivar_people_hub(uuid, text, jsonb, timestamptz) TO service_role;

-- 2. JORNADA DE CADA PESSOA ----------------------------------------------------
-- processar-ponto ja usa colaboradores.jornada_id quando a coluna existe.
ALTER TABLE public.colaboradores
  ADD COLUMN IF NOT EXISTS jornada_id uuid REFERENCES public.jornadas(id);
CREATE INDEX IF NOT EXISTS idx_colaboradores_jornada_id
  ON public.colaboradores (jornada_id) WHERE jornada_id IS NOT NULL;

-- 3. CONTRATO SEM ADIVINHAR ----------------------------------------------------
ALTER TABLE public.colaboradores
  ALTER COLUMN tipo_contrato DROP NOT NULL,
  DROP CONSTRAINT IF EXISTS colaboradores_obrigatorios_quando_completo,
  ADD CONSTRAINT colaboradores_obrigatorios_quando_completo CHECK (
    cadastro_incompleto
    OR (cpf IS NOT NULL AND nome_mae IS NOT NULL AND data_admissao IS NOT NULL AND tipo_contrato IS NOT NULL)
  );

CREATE OR REPLACE FUNCTION public.fn_colaborador_conclui_cadastro()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
  -- Registro de exemplo arquivado nunca volta a ficar completo.
  IF NEW.cadastro_incompleto AND NOT COALESCE(NEW.metadata, '{}'::jsonb) ? 'arquivado'
     AND NEW.cpf IS NOT NULL AND NEW.nome_mae IS NOT NULL
     AND NEW.data_admissao IS NOT NULL AND NEW.tipo_contrato IS NOT NULL AND NEW.salario_base > 0 THEN
    NEW.cadastro_incompleto := false;
    -- Quem veio da carga ja trabalha: completo e ainda pendente, assume a situacao informada nela.
    IF NEW.status = 'pendente' AND OLD.status = 'pendente'
       AND NEW.metadata ->> 'situacao_na_carga' IN ('ativo', 'ferias', 'afastado') THEN
      NEW.status := (NEW.metadata ->> 'situacao_na_carga')::public.status_colaborador;
    END IF;
  END IF;
  RETURN NEW;
END
$fn$;

-- 4. CONFERENCIA DE CADASTRO ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.colaboradores_conferencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id),
  campo text NOT NULL,
  valores jsonb NOT NULL,
  situacao text NOT NULL DEFAULT 'pendente',
  origem_escolhida text,
  valor_escolhido text,
  escolhido_por uuid,
  escolhido_por_email text,
  escolhido_em timestamptz,
  observacao text,
  aberta_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT colaboradores_conferencia_valores_chk CHECK (jsonb_typeof(valores) = 'object' AND valores <> '{}'::jsonb),
  CONSTRAINT colaboradores_conferencia_situacao_chk CHECK (situacao IN ('pendente', 'resolvida')),
  CONSTRAINT colaboradores_conferencia_escolha_chk CHECK (
    (situacao = 'pendente' AND escolhido_por IS NULL AND escolhido_em IS NULL AND origem_escolhida IS NULL)
    OR (situacao = 'resolvida' AND escolhido_por IS NOT NULL AND escolhido_em IS NOT NULL AND origem_escolhida IS NOT NULL)),
  CONSTRAINT colaboradores_conferencia_observacao_chk CHECK (char_length(observacao) <= 500)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_colaboradores_conferencia_pendente
  ON public.colaboradores_conferencia (colaborador_id, campo) WHERE situacao = 'pendente';
CREATE INDEX IF NOT EXISTS idx_colaboradores_conferencia_empresa
  ON public.colaboradores_conferencia (empresa_id, situacao, aberta_em DESC);
CREATE INDEX IF NOT EXISTS idx_colaboradores_conferencia_colaborador
  ON public.colaboradores_conferencia (colaborador_id);

COMMENT ON TABLE public.colaboradores_conferencia IS
  'Diferenca de cadastro entre origens: valor de cada uma, o escolhido, quem escolheu e quando. So RH.';

ALTER TABLE public.colaboradores_conferencia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colaboradores_conferencia FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.colaboradores_conferencia FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.colaboradores_conferencia TO authenticated;
GRANT SELECT, INSERT ON TABLE public.colaboradores_conferencia TO service_role;

-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS colaboradores_conferencia_leitura_rh ON public.colaboradores_conferencia;
CREATE POLICY colaboradores_conferencia_leitura_rh ON public.colaboradores_conferencia
  FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id));

CREATE OR REPLACE FUNCTION public.fn_colaboradores_conferencia_protege()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP <> 'UPDATE' OR OLD.situacao <> 'pendente'
     OR (NEW.id, NEW.empresa_id, NEW.colaborador_id, NEW.campo, NEW.valores, NEW.aberta_em)
        IS DISTINCT FROM (OLD.id, OLD.empresa_id, OLD.colaborador_id, OLD.campo, OLD.valores, OLD.aberta_em) THEN
    RAISE EXCEPTION 'conferencia registrada nao muda nem se apaga: abra outra' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_colaboradores_conferencia_protege() FROM PUBLIC, anon, authenticated;

-- audit-migration-style: allow-silent-drop triggers criados nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_colaboradores_conferencia_protege ON public.colaboradores_conferencia;
CREATE TRIGGER trg_colaboradores_conferencia_protege
  BEFORE UPDATE OR DELETE ON public.colaboradores_conferencia
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaboradores_conferencia_protege();
-- audit-migration-style: allow-silent-drop recriado logo abaixo nesta migration
DROP TRIGGER IF EXISTS trg_colaboradores_conferencia_protege_truncate ON public.colaboradores_conferencia;
CREATE TRIGGER trg_colaboradores_conferencia_protege_truncate
  BEFORE TRUNCATE ON public.colaboradores_conferencia
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_colaboradores_conferencia_protege();

-- Colunas de colaboradores que a carga e a conferencia podem preencher. Ficam de fora as de
-- controle, o login, o gestor (vem por referencia) e a conta (vai para contas_bancarias).
CREATE OR REPLACE FUNCTION public.colaborador_campo_preenchivel(_campo text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT _campo <> ALL (ARRAY[
           'id', 'empresa_id', 'user_id', 'created_at', 'updated_at', 'created_by', 'version', 'metadata',
           'status', 'cadastro_incompleto', 'cpf_hash', 'cpf_last4', 'face_id', 'supervisor_id', 'gestor_ferias_id',
           'agencia', 'conta', 'banco_codigo', 'banco_nome', 'tipo_conta', 'pix_chave', 'pix_tipo'])
     AND EXISTS (
       SELECT 1 FROM pg_attribute a
        WHERE a.attrelid = 'public.colaboradores'::regclass AND a.attname = _campo
          AND a.attnum > 0 AND NOT a.attisdropped);
$fn$;
REVOKE ALL ON FUNCTION public.colaborador_campo_preenchivel(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.colaborador_campo_preenchivel(text) TO service_role;

CREATE OR REPLACE FUNCTION public.cpf_digitos_conferem(_cpf text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $fn$
  SELECT _cpf ~ '^[0-9]{11}$' AND _cpf !~ '^(.)\1{10}$' AND (
    SELECT bool_and(((s.soma * 10) % 11) % 10 = substr(_cpf, s.n, 1)::int)
      FROM (SELECT d.n, (SELECT sum(substr(_cpf, i, 1)::int * (d.n + 1 - i)) FROM generate_series(1, d.n - 1) i) AS soma
              FROM (VALUES (10), (11)) d(n)) s);
$fn$;
REVOKE ALL ON FUNCTION public.cpf_digitos_conferem(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cpf_digitos_conferem(text) TO service_role;

-- O valor serve para o campo? Data so em AAAA-MM-DD (o banco le 05/03 como 3 de maio); CPF com digito
-- certo; numero, opcao e codigo no formato da coluna.
CREATE OR REPLACE FUNCTION public.carga_valor_aceito(_tabela regclass, _campo text, _valor text)
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_tipo regtype := (SELECT a.atttypid FROM pg_attribute a
                      WHERE a.attrelid = _tabela AND a.attname = _campo AND a.attnum > 0 AND NOT a.attisdropped);
BEGIN
  IF v_tipo IS NULL
     OR (v_tipo = 'date'::regtype AND _valor !~ '^\d{4}-\d{2}-\d{2}$')
     OR (_campo = 'cpf' AND NOT public.cpf_digitos_conferem(_valor)) THEN
    RETURN false;
  END IF;
  EXECUTE format('SELECT jsonb_populate_record(NULL::%s, $1)', _tabela) USING jsonb_build_object(_campo, _valor);
  RETURN true;
EXCEPTION WHEN data_exception OR invalid_text_representation THEN
  RETURN false;
END
$fn$;
REVOKE ALL ON FUNCTION public.carga_valor_aceito(regclass, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carga_valor_aceito(regclass, text, text) TO service_role;

-- O RH escolhe: a origem (uma das registradas) ou outro valor. A escolha vai para o cadastro
-- quando o campo existe em colaboradores; nos demais, fica so registrada. Escolher "dp" mantem o
-- cadastro como esta agora, mesmo que ele tenha mudado depois de a conferencia abrir. Situacao e
-- data de desligamento andam juntas; readmitir e pela tela de recontratacao.
CREATE OR REPLACE FUNCTION public.colaborador_conferencia_resolver(
  _conferencia_id uuid, _origem text, _valor text DEFAULT NULL, _observacao text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_conf public.colaboradores_conferencia%ROWTYPE;
  v_valor text;
  v_aplicado boolean := false;
  v_situacao text;
  v_saida text;
BEGIN
  SELECT * INTO v_conf FROM public.colaboradores_conferencia WHERE id = _conferencia_id FOR UPDATE;
  IF NOT coalesce(public.pode_gerir_rh(v_conf.empresa_id), false) THEN
    RAISE EXCEPTION 'so o RH confere cadastro' USING ERRCODE = '42501';
  END IF;
  IF v_conf.situacao <> 'pendente' THEN
    RAISE EXCEPTION 'esta conferencia ja foi resolvida' USING ERRCODE = '22023';
  END IF;

  IF _origem = 'outro' THEN
    v_valor := NULLIF(btrim(_valor), '');
    IF v_valor IS NULL THEN
      RAISE EXCEPTION 'informe o valor escolhido' USING ERRCODE = '22023';
    END IF;
  ELSIF v_conf.valores ? _origem THEN
    v_valor := NULLIF(btrim(v_conf.valores ->> _origem), '');
    IF v_valor IS NULL THEN
      RAISE EXCEPTION 'esta origem nao tem valor: escolha outra' USING ERRCODE = '22023';
    END IF;
  ELSE
    RAISE EXCEPTION 'origem desconhecida nesta conferencia' USING ERRCODE = '22023';
  END IF;

  SELECT c.status::text, c.data_desligamento::text INTO v_situacao, v_saida
    FROM public.colaboradores c WHERE c.id = v_conf.colaborador_id FOR UPDATE;

  IF _origem <> 'dp' AND v_conf.campo = 'data_desligamento' AND v_situacao <> 'desligado' THEN
    RAISE EXCEPTION 'resolva antes a situacao desta pessoa' USING ERRCODE = '22023';

  ELSIF _origem <> 'dp' AND v_conf.campo = 'status' THEN
    IF v_situacao = 'desligado' THEN
      RAISE EXCEPTION 'pessoa desligada: use a recontratacao' USING ERRCODE = '22023';
    ELSIF v_valor = 'desligado' THEN
      v_saida := COALESCE((SELECT NULLIF(f.valores ->> _origem, '') FROM public.colaboradores_conferencia f
                            WHERE f.colaborador_id = v_conf.colaborador_id AND f.campo = 'data_desligamento'
                              AND f.situacao = 'pendente'), v_saida);
      IF v_saida IS NULL OR NOT public.carga_valor_aceito('public.colaboradores', 'data_desligamento', v_saida) THEN
        RAISE EXCEPTION 'sem data de desligamento: desligue pela tela de desligamentos' USING ERRCODE = '22023';
      END IF;
      UPDATE public.colaboradores SET status = 'desligado', data_desligamento = v_saida::date WHERE id = v_conf.colaborador_id;
      UPDATE public.colaboradores_conferencia
         SET situacao = 'resolvida', origem_escolhida = _origem, valor_escolhido = v_saida,
             escolhido_por = auth.uid(), escolhido_em = now(),
             escolhido_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
       WHERE colaborador_id = v_conf.colaborador_id AND campo = 'data_desligamento' AND situacao = 'pendente';
    ELSIF v_valor IN ('ativo', 'ferias', 'afastado') THEN
      UPDATE public.colaboradores SET status = v_valor::public.status_colaborador WHERE id = v_conf.colaborador_id;
    ELSE
      RAISE EXCEPTION 'valor invalido para este campo' USING ERRCODE = '22023';
    END IF;
    v_aplicado := true;

  ELSIF _origem <> 'dp' AND v_conf.campo = 'supervisor_id' THEN
    IF v_valor = v_conf.colaborador_id::text OR NOT EXISTS (
         SELECT 1 FROM public.colaboradores g WHERE g.id::text = v_valor AND g.empresa_id = v_conf.empresa_id) THEN
      RAISE EXCEPTION 'gestor invalido' USING ERRCODE = '22023';
    END IF;
    UPDATE public.colaboradores SET supervisor_id = v_valor::uuid WHERE id = v_conf.colaborador_id;
    v_aplicado := true;

  ELSIF _origem <> 'dp' AND public.colaborador_campo_preenchivel(v_conf.campo) THEN
    IF v_conf.campo IN ('cpf', 'pis_pasep') THEN
      v_valor := regexp_replace(v_valor, '\D', '', 'g');
    END IF;
    IF NOT public.carga_valor_aceito('public.colaboradores', v_conf.campo, v_valor) THEN
      RAISE EXCEPTION 'valor invalido para este campo' USING ERRCODE = '22023';
    END IF;
    EXECUTE format(
      'UPDATE public.colaboradores c SET %1$I = r.%1$I
         FROM jsonb_populate_record(NULL::public.colaboradores, $1) r
        WHERE c.id = $2 AND c.%1$I IS DISTINCT FROM r.%1$I', v_conf.campo)
      USING jsonb_build_object(v_conf.campo, v_valor), v_conf.colaborador_id;
    v_aplicado := true;
  END IF;

  UPDATE public.colaboradores_conferencia
     SET situacao = 'resolvida', origem_escolhida = _origem, valor_escolhido = v_valor,
         escolhido_por = auth.uid(), escolhido_em = now(),
         escolhido_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid()),
         observacao = NULLIF(btrim(_observacao), '')
   WHERE id = _conferencia_id;

  RETURN jsonb_build_object('campo', v_conf.campo, 'aplicado_no_cadastro', v_aplicado);
END
$fn$;
REVOKE ALL ON FUNCTION public.colaborador_conferencia_resolver(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.colaborador_conferencia_resolver(uuid, text, text, text) TO authenticated, service_role;

-- 5. SITUACAO DO CADASTRO ------------------------------------------------------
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
         CASE WHEN NOT c.salario_base > 0 THEN 'salario_base' END
       ], NULL) AS falta_para_ativar,
       array_remove(ARRAY[
         -- sem ligacao com a lista de cargos: regra por cargo e outros sistemas nao reconhecem
         CASE WHEN c.cargo = 'A definir' OR c.cargo_id IS NULL THEN 'cargo' END,
         CASE WHEN c.departamento = 'A definir' THEN 'departamento' END,
         CASE WHEN c.unidade IS NULL THEN 'unidade' END,
         CASE WHEN c.jornada_id IS NULL THEN 'jornada_id' END,
         CASE WHEN c.pis_pasep IS NULL THEN 'pis_pasep' END,
         CASE WHEN c.data_nascimento IS NULL THEN 'data_nascimento' END,
         CASE WHEN c.status = 'desligado' AND c.data_desligamento IS NULL THEN 'data_desligamento' END
       ], NULL) AS falta_completar,
       (SELECT count(*) FROM public.colaboradores_conferencia f
         WHERE f.colaborador_id = c.id AND f.situacao = 'pendente') AS conferencias_pendentes
  FROM public.colaboradores c
 WHERE NOT COALESCE(c.metadata, '{}'::jsonb) ? 'arquivado';

COMMENT ON VIEW public.vw_colaboradores_situacao_cadastro IS
  'O que falta em cada cadastro: para ativar (obrigatorios) e para completar. Vale a RLS de colaboradores.';
REVOKE ALL ON public.vw_colaboradores_situacao_cadastro FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.vw_colaboradores_situacao_cadastro TO authenticated, service_role;

-- 6. IMPORTACAO UNICA ----------------------------------------------------------
-- p_pessoas: [{ "ref": "chave da linha", "situacao": "ativo|ferias|afastado|desligado",
--   "gestor_ref": "ref da carga ou id do gestor",
--   "dados": { colunas de colaboradores },
--   "conta": {...}, "contato_emergencia": {...}, "deficiencia": {...}, "experiencia": {...},
--   "formacao": {...},                              -- uma linha de cada tabela ligada
--   "conferencia": [{"campo": "...", "valores": {"bitrix": "...", "people_hub": "..."}}] }]
-- p_arquivar: registros de exemplo a arquivar (desligados e marcados; nada e apagado).
-- p_gravar = false (padrao): faz tudo, conta e desfaz.
--
-- Reconhece a pessoa pelo id, pelo codigo do Bitrix ou pelo CPF; nunca pelo nome. Contradicao nao
-- grava: a pessoa fica fora e aparece em "problemas". Dado ausente fica vazio, nunca com valor
-- automatico. Repetir nao duplica, nao muda a situacao e nao troca o que ja estava preenchido: o que
-- vier diferente vira conferencia.
CREATE OR REPLACE FUNCTION public.fn_importar_pessoas_carga_unica(
  p_empresa uuid, p_pessoas jsonb, p_arquivar uuid[] DEFAULT '{}', p_gravar boolean DEFAULT false
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, extensions, pg_temp AS $fn$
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
$fn$;
REVOKE ALL ON FUNCTION public.fn_importar_pessoas_carga_unica(uuid, jsonb, uuid[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_importar_pessoas_carga_unica(uuid, jsonb, uuid[], boolean) TO service_role;

-- A importacao parcial (20261225130000) fica guardada e sem permissao de uso: a carga e uma so.
REVOKE ALL ON FUNCTION public.fn_importar_colaboradores_bitrix(uuid, jsonb, uuid[]) FROM service_role;

-- 7. DIVERGENCIAS DO PONTO -----------------------------------------------------
-- A trilha (trilha_auditoria_ponto) tem ponto_id, usuario_id, dados_novos e justificativa.
-- As tres funcoes passam a gravar nessas colunas e a exigir o RH da empresa.
CREATE OR REPLACE FUNCTION public.resolver_divergencia_afdt(_divergencia_id uuid, _observacao text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_div public.afdt_divergencias%ROWTYPE;
BEGIN
  SELECT * INTO v_div FROM public.afdt_divergencias WHERE id = _divergencia_id FOR UPDATE;
  IF v_div.id IS NULL THEN
    RAISE EXCEPTION 'Divergência não encontrada';
  END IF;
  IF NOT coalesce(public.pode_gerir_rh(v_div.empresa_id), false) THEN
    RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
  END IF;

  UPDATE public.afdt_divergencias
     SET resolvido = true, observacao = COALESCE(_observacao, observacao)
   WHERE id = _divergencia_id;

  INSERT INTO public.trilha_auditoria_ponto (ponto_id, usuario_id, acao, dados_anteriores, dados_novos, justificativa)
  VALUES (v_div.batida_id, auth.uid(), 'divergencia_afdt_resolvida',
          jsonb_build_object('resolvido', v_div.resolvido),
          jsonb_build_object('empresa_id', v_div.empresa_id, 'colaborador_id', v_div.colaborador_id,
                             'divergencia_id', _divergencia_id, 'resolvido', true),
          _observacao);
END
$fn$;

CREATE OR REPLACE FUNCTION public.criar_batida_da_divergencia_afdt(_divergencia_id uuid, _tipo text DEFAULT 'entrada')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_div public.afdt_divergencias%ROWTYPE;
  v_batida_id uuid;
  v_data date;
  v_ordem int;
BEGIN
  SELECT * INTO v_div FROM public.afdt_divergencias WHERE id = _divergencia_id FOR UPDATE;
  IF v_div.id IS NULL THEN RAISE EXCEPTION 'Divergência não encontrada'; END IF;
  IF NOT coalesce(public.pode_gerir_rh(v_div.empresa_id), false) THEN
    RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
  END IF;
  IF v_div.tipo <> 'sem_batida' THEN RAISE EXCEPTION 'Apenas divergências sem_batida podem gerar batida'; END IF;
  IF v_div.resolvido THEN RAISE EXCEPTION 'Divergência já resolvida'; END IF;
  IF _tipo IS NULL OR _tipo NOT IN ('entrada', 'saida') THEN RAISE EXCEPTION 'Tipo de batida inválido'; END IF;
  IF v_div.colaborador_id IS NULL OR v_div.data_hora_afdt IS NULL THEN
    RAISE EXCEPTION 'Divergência incompleta (colaborador ou timestamp ausente)';
  END IF;

  v_data := (v_div.data_hora_afdt AT TIME ZONE 'America/Sao_Paulo')::date;
  SELECT COALESCE(MAX(ordem), 0) + 1 INTO v_ordem
    FROM public.batidas_ponto WHERE colaborador_id = v_div.colaborador_id AND data = v_data;

  INSERT INTO public.batidas_ponto (
    colaborador_id, empresa_id, data, hora, ordem, tipo, origem, ajustado, ajustado_por, motivo_ajuste)
  VALUES (
    v_div.colaborador_id, v_div.empresa_id, v_data,
    (v_div.data_hora_afdt AT TIME ZONE 'America/Sao_Paulo')::time, v_ordem, _tipo, 'afdt_reconciliacao',
    true, auth.uid()::text, 'Criada a partir de AFDT (divergência ' || _divergencia_id || ')')
  RETURNING id INTO v_batida_id;

  UPDATE public.afdt_divergencias
     SET resolvido = true, batida_id = v_batida_id,
         observacao = COALESCE(observacao, '') || ' [batida criada: ' || v_batida_id || ']'
   WHERE id = _divergencia_id;

  INSERT INTO public.trilha_auditoria_ponto (ponto_id, usuario_id, acao, dados_novos, justificativa)
  VALUES (v_batida_id, auth.uid(), 'batida_criada_via_afdt',
          jsonb_build_object('empresa_id', v_div.empresa_id, 'colaborador_id', v_div.colaborador_id,
                             'divergencia_id', _divergencia_id, 'batida_id', v_batida_id, 'tipo', _tipo),
          'Criada a partir de AFDT');
  RETURN v_batida_id;
END
$fn$;

CREATE OR REPLACE FUNCTION public.associar_pis_colaborador_afdt(_divergencia_id uuid, _colaborador_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_div public.afdt_divergencias%ROWTYPE;
  v_colab_empresa uuid;
  v_gravou int;
BEGIN
  SELECT * INTO v_div FROM public.afdt_divergencias WHERE id = _divergencia_id FOR UPDATE;
  IF v_div.id IS NULL THEN RAISE EXCEPTION 'Divergência não encontrada'; END IF;
  IF NOT coalesce(public.pode_gerir_rh(v_div.empresa_id), false) THEN
    RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
  END IF;
  IF v_div.pis IS NULL THEN RAISE EXCEPTION 'Divergência sem PIS'; END IF;
  SELECT empresa_id INTO v_colab_empresa FROM public.colaboradores WHERE id = _colaborador_id;
  IF v_colab_empresa IS DISTINCT FROM v_div.empresa_id THEN
    RAISE EXCEPTION 'Colaborador não pertence à empresa da divergência';
  END IF;

  -- Preenche o PIS so quando esta vazio (nunca sobrescreve).
  UPDATE public.colaboradores SET pis_pasep = v_div.pis
   WHERE id = _colaborador_id AND (pis_pasep IS NULL OR pis_pasep = '');
  GET DIAGNOSTICS v_gravou = ROW_COUNT;

  UPDATE public.afdt_divergencias
     SET colaborador_id = _colaborador_id,
         observacao = COALESCE(observacao, '') || ' [PIS associado ao colaborador ' || _colaborador_id || ']'
   WHERE id = _divergencia_id;

  -- A trilha guarda o fato; o numero do PIS fica so no cadastro e na divergencia.
  INSERT INTO public.trilha_auditoria_ponto (ponto_id, usuario_id, acao, dados_anteriores, dados_novos, justificativa)
  VALUES (v_div.batida_id, auth.uid(), 'pis_associado_via_afdt',
          jsonb_build_object('colaborador_id', v_div.colaborador_id),
          jsonb_build_object('empresa_id', v_div.empresa_id, 'colaborador_id', _colaborador_id,
                             'divergencia_id', _divergencia_id, 'pis_preenchido', v_gravou = 1),
          'PIS associado a partir de AFDT');
END
$fn$;
