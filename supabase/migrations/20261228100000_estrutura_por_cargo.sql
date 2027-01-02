-- Estrutura por cargo: a pessoa muda, o cargo fica.
--   1. vinculo "representante", fora do ponto, das ferias e da folha da CLT;
--   2. cada cargo diz o vinculo esperado e quem o substitui: um por vez, ou dois assinando juntos;
--   3. como a comissao de cada vinculo e paga (folha ou conta a pagar), sem valor padrao;
--   4. cada departamento diz onde fica e o cargo que o chefia, e a pessoa responsavel sai dai;
--   5. nome de departamento de outra origem -> departamento oficial;
--   6. CNPJ de registro da pessoa, que pode ficar em aberto, e vinculo diferente do cargo: aviso semanal ao RH;
--   7. carga da estrutura oficial, com ensaio. Nenhuma pessoa e carregada nem alterada aqui.
-- Pode rodar mais de uma vez.
SET lock_timeout = '10s';

-- 1. VINCULO E CNPJ DE REGISTRO -------------------------------------------------
-- Nesta transacao o valor novo so pode ser comparado como texto.
ALTER TYPE public.tipo_contrato ADD VALUE IF NOT EXISTS 'representante';

ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS empregador_id uuid REFERENCES public.empresas(id);
COMMENT ON COLUMN public.colaboradores.empregador_id IS 'CNPJ em que a pessoa e registrada. Vazio = ainda nao definido.';
CREATE INDEX IF NOT EXISTS idx_colaboradores_empregador_id ON public.colaboradores (empregador_id) WHERE empregador_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fn_representante_fora_da_clt()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = NEW.colaborador_id AND c.tipo_contrato::text = 'representante') THEN
    RAISE EXCEPTION 'Representante comercial não tem ponto, férias nem lançamento na folha.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_representante_fora_da_clt() FROM PUBLIC, anon, authenticated;
DO $gatilhos$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['batidas_ponto', 'solicitacoes_ajuste_ponto', 'ferias', 'ferias_programacao', 'ferias_solicitacoes', 'eventos_variaveis', 'banco_horas'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_representante_fora_da_clt ON public.%I', t);
    EXECUTE format('CREATE TRIGGER trg_representante_fora_da_clt BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_representante_fora_da_clt()', t);
  END LOOP;
END $gatilhos$;

-- Representante e PJ nao tem salario no DP: o cadastro deles fica completo sem ele.
CREATE OR REPLACE FUNCTION public.fn_colaborador_conclui_cadastro()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
  -- Registro de exemplo arquivado nunca volta a ficar completo.
  IF NEW.cadastro_incompleto AND NOT COALESCE(NEW.metadata, '{}'::jsonb) ? 'arquivado'
     AND NEW.cpf IS NOT NULL AND NEW.nome_mae IS NOT NULL
     AND NEW.data_admissao IS NOT NULL AND NEW.tipo_contrato IS NOT NULL
     AND (NEW.salario_base > 0 OR NEW.tipo_contrato::text IN ('pj', 'representante')) THEN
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

-- 2. CARGO: VINCULO ESPERADO E SUBSTITUTOS --------------------------------------
ALTER TABLE public.cargos
  ADD COLUMN IF NOT EXISTS tipo_contrato_padrao public.tipo_contrato,
  ADD COLUMN IF NOT EXISTS substituicao text NOT NULL DEFAULT 'um',
  DROP CONSTRAINT IF EXISTS cargos_substituicao_chk,
  ADD CONSTRAINT cargos_substituicao_chk CHECK (substituicao IN ('um', 'juntos'));
COMMENT ON COLUMN public.cargos.tipo_contrato_padrao IS 'Vinculo esperado de quem ocupa o cargo. Diferente no cadastro vira pendencia do RH.';
COMMENT ON COLUMN public.cargos.substituicao IS 'um: responde o primeiro substituto presente. juntos: so vale com todos.';

CREATE TABLE IF NOT EXISTS public.cargos_substitutos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cargo_id uuid NOT NULL REFERENCES public.cargos(id),
  substituto_id uuid NOT NULL REFERENCES public.cargos(id),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  ordem smallint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cargos_substitutos_par_uq UNIQUE (cargo_id, substituto_id),
  CONSTRAINT cargos_substitutos_ordem_uq UNIQUE (cargo_id, ordem),
  CONSTRAINT cargos_substitutos_ordem_chk CHECK (ordem BETWEEN 1 AND 9),
  CONSTRAINT cargos_substitutos_outro_chk CHECK (cargo_id <> substituto_id)
);
CREATE INDEX IF NOT EXISTS idx_cargos_substitutos_substituto ON public.cargos_substitutos (substituto_id);
CREATE INDEX IF NOT EXISTS idx_cargos_substitutos_empresa ON public.cargos_substitutos (empresa_id);
COMMENT ON TABLE public.cargos_substitutos IS 'Quem responde pelo cargo na ausencia de quem o ocupa, por cargo.';

CREATE OR REPLACE FUNCTION public.fn_cargos_substitutos_mesma_empresa()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF (SELECT count(*) FROM public.cargos k WHERE k.id IN (NEW.cargo_id, NEW.substituto_id) AND k.empresa_id = NEW.empresa_id) <> 2 THEN
    RAISE EXCEPTION 'cargo e substituto precisam ser da mesma empresa' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_cargos_substitutos_mesma_empresa() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_cargos_substitutos_mesma_empresa ON public.cargos_substitutos;
CREATE TRIGGER trg_cargos_substitutos_mesma_empresa BEFORE INSERT OR UPDATE ON public.cargos_substitutos
  FOR EACH ROW EXECUTE FUNCTION public.fn_cargos_substitutos_mesma_empresa();
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS audit_cargos_substitutos ON public.cargos_substitutos;
CREATE TRIGGER audit_cargos_substitutos AFTER INSERT OR UPDATE OR DELETE ON public.cargos_substitutos
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();

ALTER TABLE public.cargos_substitutos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cargos_substitutos FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cargos_substitutos FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cargos_substitutos TO authenticated, service_role;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS cargos_substitutos_le ON public.cargos_substitutos;
CREATE POLICY cargos_substitutos_le ON public.cargos_substitutos FOR SELECT TO authenticated USING (public.pode_gerir_pessoas(empresa_id));
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS cargos_substitutos_rh_inclui ON public.cargos_substitutos;
CREATE POLICY cargos_substitutos_rh_inclui ON public.cargos_substitutos FOR INSERT TO authenticated WITH CHECK (public.pode_gerir_rh(empresa_id));
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS cargos_substitutos_rh_altera ON public.cargos_substitutos;
CREATE POLICY cargos_substitutos_rh_altera ON public.cargos_substitutos FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id)) WITH CHECK (public.pode_gerir_rh(empresa_id));
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS cargos_substitutos_rh_retira ON public.cargos_substitutos;
CREATE POLICY cargos_substitutos_rh_retira ON public.cargos_substitutos FOR DELETE TO authenticated USING (public.pode_gerir_rh(empresa_id));

-- Quem trabalha hoje: situacao ativa, ou veio da carga e so falta completar o cadastro.
CREATE OR REPLACE FUNCTION public.colaborador_trabalha(_status public.status_colaborador, _metadata jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT _status IN ('ativo', 'ferias', 'afastado')
      OR (_status = 'pendente' AND COALESCE(_metadata ->> 'situacao_na_carga', '') IN ('ativo', 'ferias', 'afastado'));
$fn$;
REVOKE ALL ON FUNCTION public.colaborador_trabalha(public.status_colaborador, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.colaborador_trabalha(public.status_colaborador, jsonb) TO authenticated, service_role;

-- Uma linha por substituto. "juntos" so vale quando todos vierem com presente = true, e sao pelo menos dois.
CREATE OR REPLACE FUNCTION public.quem_substitui(_colaborador_id uuid, _data date DEFAULT NULL)
RETURNS TABLE (cargo_id uuid, cargo text, colaborador_id uuid, ordem smallint, juntos boolean, presente boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_pessoa public.colaboradores;
  v_data date := COALESCE(_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
BEGIN
  SELECT * INTO v_pessoa FROM public.colaboradores c WHERE c.id = _colaborador_id;
  IF NOT FOUND OR (auth.uid() IS NOT NULL AND NOT COALESCE(public.pode_gerir_pessoas(v_pessoa.empresa_id), false)) THEN
    RAISE EXCEPTION 'Sem permissão para ver os substitutos desta pessoa.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT k.id, k.nome, c.id, s.ordem, titular.substituicao = 'juntos',
         c.id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM public.ferias f WHERE f.colaborador_id = c.id AND NOT COALESCE(f.cancelado, false)
                            -- pedido ainda em analise nao tira ninguem do posto
                            AND f.status IN ('aprovada', 'agendada', 'em_gozo', 'concluida') AND v_data BETWEEN f.data_inicio AND f.data_fim)
         AND NOT EXISTS (SELECT 1 FROM public.afastamentos a WHERE a.colaborador_id = c.id AND a.status IN ('ativo', 'prorrogado')
                            AND v_data BETWEEN a.data_inicio AND COALESCE(a.data_fim_real, a.data_fim_prevista))
    FROM public.cargos titular
    JOIN public.cargos_substitutos s ON s.cargo_id = titular.id
    JOIN public.cargos k ON k.id = s.substituto_id
    LEFT JOIN public.colaboradores c ON c.cargo_id = k.id AND c.empresa_id = titular.empresa_id AND c.id <> _colaborador_id
         AND public.colaborador_trabalha(c.status, c.metadata)
   WHERE titular.id = v_pessoa.cargo_id
   ORDER BY s.ordem, c.id;
END
$fn$;
REVOKE ALL ON FUNCTION public.quem_substitui(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quem_substitui(uuid, date) TO authenticated, service_role;

-- Troca a lista inteira de uma vez: quem usa a tela nunca deixa o cargo pela metade.
-- Roda com a permissao de quem chama: as politicas acima dizem quem pode.
CREATE OR REPLACE FUNCTION public.definir_substitutos_do_cargo(_cargo_id uuid, _substitutos uuid[], _juntos boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_empresa uuid;
  v_total int := COALESCE(cardinality(_substitutos), 0);
BEGIN
  SELECT k.empresa_id INTO v_empresa FROM public.cargos k WHERE k.id = _cargo_id;
  IF v_empresa IS NULL OR NOT COALESCE(public.pode_gerir_rh(v_empresa), false) THEN
    RAISE EXCEPTION 'Só o RH ou o administrador da empresa define quem substitui o cargo.' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(_juntos, false) AND v_total < 2 THEN
    RAISE EXCEPTION 'Para valer só com todos juntos, escolha pelo menos dois substitutos.' USING ERRCODE = '22023';
  END IF;
  IF v_total <> (SELECT count(DISTINCT s) FROM unnest(_substitutos) s) THEN
    RAISE EXCEPTION 'O mesmo cargo aparece duas vezes na lista de substitutos.' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.cargos k WHERE k.id = _cargo_id FOR UPDATE;
  DELETE FROM public.cargos_substitutos s WHERE s.cargo_id = _cargo_id;
  INSERT INTO public.cargos_substitutos (cargo_id, substituto_id, empresa_id, ordem)
  SELECT _cargo_id, s.id, v_empresa, s.n FROM unnest(_substitutos) WITH ORDINALITY s(id, n);
  UPDATE public.cargos k SET substituicao = CASE WHEN COALESCE(_juntos, false) THEN 'juntos' ELSE 'um' END
   WHERE k.id = _cargo_id AND k.substituicao IS DISTINCT FROM CASE WHEN COALESCE(_juntos, false) THEN 'juntos' ELSE 'um' END;
END
$fn$;
REVOKE ALL ON FUNCTION public.definir_substitutos_do_cargo(uuid, uuid[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_substitutos_do_cargo(uuid, uuid[], boolean) TO authenticated, service_role;

-- 3. DESTINO DA COMISSAO POR VINCULO ----------------------------------------------
-- Sem linha = ainda nao decidido. Nao ha valor padrao.
CREATE TABLE IF NOT EXISTS public.comissao_destinos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  tipo_contrato text NOT NULL,
  destino text NOT NULL,
  definido_por uuid DEFAULT auth.uid(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comissao_destinos_vinculo_uq UNIQUE (empresa_id, tipo_contrato),
  CONSTRAINT comissao_destinos_vinculo_chk CHECK (tipo_contrato IN ('clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante')),
  CONSTRAINT comissao_destinos_destino_chk CHECK (destino IN ('conta_a_pagar', 'folha'))
);
COMMENT ON TABLE public.comissao_destinos IS 'Como a comissao de cada vinculo e paga: folha ou conta a pagar. Sem linha, nao foi decidido.';
CREATE OR REPLACE FUNCTION public.fn_comissao_destinos_autor()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  NEW.definido_por := auth.uid();
  NEW.updated_at := now();
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_destinos_autor() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_comissao_destinos_autor ON public.comissao_destinos;
CREATE TRIGGER trg_comissao_destinos_autor BEFORE INSERT OR UPDATE ON public.comissao_destinos
  FOR EACH ROW EXECUTE FUNCTION public.fn_comissao_destinos_autor();
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS audit_comissao_destinos ON public.comissao_destinos;
CREATE TRIGGER audit_comissao_destinos AFTER INSERT OR UPDATE OR DELETE ON public.comissao_destinos
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();
ALTER TABLE public.comissao_destinos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comissao_destinos FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.comissao_destinos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.comissao_destinos TO authenticated;
GRANT SELECT ON TABLE public.comissao_destinos TO service_role;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS comissao_destinos_rh ON public.comissao_destinos;
CREATE POLICY comissao_destinos_rh ON public.comissao_destinos FOR ALL TO authenticated
  USING (public.pode_gerir_rh(empresa_id)) WITH CHECK (public.pode_gerir_rh(empresa_id));

-- 4. DEPARTAMENTO: CARGO QUE CHEFIA E ONDE FICA ------------------------------------
ALTER TABLE public.departamentos
  ADD COLUMN IF NOT EXISTS cargo_chefe_id uuid REFERENCES public.cargos(id),
  ADD COLUMN IF NOT EXISTS uf text,
  ADD COLUMN IF NOT EXISTS cidade text,
  DROP CONSTRAINT IF EXISTS departamentos_uf_chk,
  ADD CONSTRAINT departamentos_uf_chk CHECK (uf ~ '^[A-Z]{2}$');
-- Horario do departamento. Tudo preenchido = vale para o ponto; faltando algo = a confirmar, sem hora extra nem falta.
ALTER TABLE public.departamentos
  ADD COLUMN IF NOT EXISTS expediente_dias smallint[],
  ADD COLUMN IF NOT EXISTS expediente_entrada time,
  ADD COLUMN IF NOT EXISTS expediente_saida time,
  ADD COLUMN IF NOT EXISTS expediente_intervalo_minutos smallint,
  DROP CONSTRAINT IF EXISTS departamentos_expediente_chk,
  ADD CONSTRAINT departamentos_expediente_chk CHECK (
    (expediente_dias IS NULL OR (cardinality(expediente_dias) BETWEEN 1 AND 7 AND expediente_dias <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]))
    AND (expediente_intervalo_minutos IS NULL OR expediente_intervalo_minutos BETWEEN 0 AND 240)
    AND (expediente_entrada IS NULL OR expediente_saida IS NULL OR expediente_entrada <> expediente_saida));
COMMENT ON COLUMN public.departamentos.expediente_dias IS 'Dias trabalhados: 0 domingo a 6 sabado.';
COMMENT ON COLUMN public.departamentos.expediente_intervalo_minutos IS 'Almoco em minutos. Vazio = a confirmar: o ponto do departamento nao gera hora extra nem falta.';
COMMENT ON COLUMN public.departamentos.cargo_chefe_id IS 'Cargo que chefia. Com uma pessoa nele, responsavel_id e ela; sem ninguem ou com duas, fica vazio.';
COMMENT ON COLUMN public.departamentos.cidade IS 'Mesma grafia de feriados.cidade: e por ela que o feriado municipal e reconhecido.';
CREATE INDEX IF NOT EXISTS idx_departamentos_cargo_chefe_id ON public.departamentos (cargo_chefe_id) WHERE cargo_chefe_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fn_responsavel_pelo_cargo(_cargos uuid[])
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  UPDATE public.departamentos d SET responsavel_id = x.pessoa
    FROM (SELECT e.id, CASE WHEN count(c.id) = 1 THEN (array_agg(c.id))[1] END AS pessoa
            FROM public.departamentos e
            LEFT JOIN public.colaboradores c ON c.cargo_id = e.cargo_chefe_id AND c.empresa_id = e.empresa_id
                 AND public.colaborador_trabalha(c.status, c.metadata)
           WHERE e.cargo_chefe_id = ANY (_cargos) GROUP BY e.id) x
   WHERE d.id = x.id AND d.responsavel_id IS DISTINCT FROM x.pessoa;
$fn$;
REVOKE ALL ON FUNCTION public.fn_responsavel_pelo_cargo(uuid[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_chefia_acompanha_cargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_TABLE_NAME = 'departamentos' THEN
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[NEW.cargo_chefe_id]);
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[NEW.cargo_id]);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[OLD.cargo_id]);
  ELSE
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[OLD.cargo_id, NEW.cargo_id]);
  END IF;
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_chefia_acompanha_cargo() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_chefia_acompanha_cargo ON public.departamentos;
CREATE TRIGGER trg_chefia_acompanha_cargo AFTER INSERT OR UPDATE OF cargo_chefe_id, empresa_id ON public.departamentos
  FOR EACH ROW WHEN (NEW.cargo_chefe_id IS NOT NULL) EXECUTE FUNCTION public.fn_chefia_acompanha_cargo();
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_chefia_acompanha_cargo ON public.colaboradores;
CREATE TRIGGER trg_chefia_acompanha_cargo AFTER INSERT OR DELETE OR UPDATE OF cargo_id, status, empresa_id, metadata ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.fn_chefia_acompanha_cargo();

-- 5. NOME DE DEPARTAMENTO EM OUTRA ORIGEM ----------------------------------------
CREATE TABLE IF NOT EXISTS public.departamentos_de_para (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  origem text NOT NULL,
  nome_origem text NOT NULL,
  departamento_id uuid NOT NULL REFERENCES public.departamentos(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT departamentos_de_para_textos_chk CHECK (btrim(origem) <> '' AND btrim(nome_origem) <> '')
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_departamentos_de_para ON public.departamentos_de_para (empresa_id, lower(origem), lower(btrim(nome_origem)));
CREATE INDEX IF NOT EXISTS idx_departamentos_de_para_departamento ON public.departamentos_de_para (departamento_id);
COMMENT ON TABLE public.departamentos_de_para IS 'Como outra origem chama cada departamento oficial.';
ALTER TABLE public.departamentos_de_para ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departamentos_de_para FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.departamentos_de_para FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.departamentos_de_para TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.departamentos_de_para TO service_role;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS departamentos_de_para_le ON public.departamentos_de_para;
CREATE POLICY departamentos_de_para_le ON public.departamentos_de_para FOR SELECT TO authenticated USING (public.pode_gerir_pessoas(empresa_id));

-- 6. PENDENCIAS DO CADASTRO ------------------------------------------------------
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
         CASE WHEN c.empregador_id IS NULL AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante') THEN 'empregador_id' END,
         -- o cadastro diz um vinculo e o cargo pede outro
         CASE WHEN c.tipo_contrato IS NOT NULL AND (SELECT k.tipo_contrato_padrao FROM public.cargos k WHERE k.id = c.cargo_id) <> c.tipo_contrato
              THEN 'tipo_contrato_do_cargo' END
       ], NULL) AS falta_completar,
       (SELECT count(*) FROM public.colaboradores_conferencia f
         WHERE f.colaborador_id = c.id AND f.situacao = 'pendente') AS conferencias_pendentes
  FROM public.colaboradores c
 WHERE NOT COALESCE(c.metadata, '{}'::jsonb) ? 'arquivado';

-- Um aviso por semana para o RH (sem RH na empresa, para o administrador), com numeros e sem nome de ninguem.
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
           count(*) FILTER (WHERE 'jornada_id' = ANY (v.falta_completar)) AS sem_jornada
      FROM public.vw_colaboradores_situacao_cadastro v JOIN public.colaboradores c ON c.id = v.colaborador_id
     WHERE public.colaborador_trabalha(c.status, c.metadata)
     GROUP BY v.empresa_id
    HAVING count(*) FILTER (WHERE v.falta_completar && ARRAY['empregador_id', 'tipo_contrato_do_cargo', 'jornada_id']) > 0
  LOOP
    INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
    SELECT DISTINCT ur.user_id, r.empresa_id, 'aviso', 'Cadastros para completar',
           concat_ws(' ', CASE WHEN r.sem_cnpj > 0 THEN r.sem_cnpj || ' pessoa(s) sem o CNPJ de registro definido.' END,
                          CASE WHEN r.vinculo > 0 THEN r.vinculo || ' pessoa(s) com vínculo diferente do previsto para o cargo.' END,
                          CASE WHEN r.sem_jornada > 0 THEN r.sem_jornada || ' pessoa(s) com horário a confirmar: o ponto não gera hora extra nem falta.' END),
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
REVOKE ALL ON FUNCTION public.avisar_rh_cadastro_pendente() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.avisar_rh_cadastro_pendente() TO service_role;
DO $agenda$
BEGIN
  IF to_regnamespace('cron') IS NOT NULL THEN
    -- segunda-feira, 8h em Brasilia
    PERFORM cron.schedule('avisar-rh-cadastro-pendente', '0 11 * * 1', 'SELECT public.avisar_rh_cadastro_pendente();');
  END IF;
END $agenda$;

-- 7. CARGA DA ESTRUTURA OFICIAL ----------------------------------------------------
-- p_dados: { "cargos": [{"nome", "vinculo", "substituicao": "um|juntos", "substitutos": ["nome do cargo", ...]}],
--            "departamentos": [{"nome", "pai", "uf", "cidade", "chefe": "nome do cargo",
--                              "expediente": {"dias": [1,2,3,4,5], "entrada": "08:00", "saida": "18:00", "intervalo": 60}}],
--            "de_para": [{"origem", "nome", "departamento"}],
--            "comissao_destinos": {"vinculo": "folha|conta_a_pagar"} }
-- p_gravar = false (padrao): faz tudo, conta e desfaz. O que nao esta na lista e nao tem ninguem fica inativo; nada se apaga.
CREATE OR REPLACE FUNCTION public.estrutura_carregar(p_empresa uuid, p_dados jsonb, p_gravar boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_cargos jsonb := COALESCE(p_dados -> 'cargos', '[]'::jsonb);
  v_deptos jsonb := COALESCE(p_dados -> 'departamentos', '[]'::jsonb);
  v_para jsonb := COALESCE(p_dados -> 'de_para', '[]'::jsonb);
  v_destinos jsonb := COALESCE(p_dados -> 'comissao_destinos', '{}'::jsonb);
  v_nomes_cargo text[];
  v_nomes_depto text[];
  v_prob jsonb;
  v_res jsonb := '{}'::jsonb;
  v_n integer;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT COALESCE(public.pode_gerir_rh(p_empresa), false) THEN
    RAISE EXCEPTION 'Só o RH carrega a estrutura.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = p_empresa) THEN
    RAISE EXCEPTION 'Empresa não encontrada.' USING ERRCODE = '22023';
  END IF;
  SELECT array_agg(lower(btrim(x ->> 'nome'))) INTO v_nomes_cargo FROM jsonb_array_elements(v_cargos) x;
  SELECT array_agg(lower(btrim(x ->> 'nome'))) INTO v_nomes_depto FROM jsonb_array_elements(v_deptos) x;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('tipo', t, 'nome', n)), '[]'::jsonb) INTO v_prob FROM (
    SELECT 'lista_vazia' AS t, NULL::text AS n WHERE v_nomes_cargo IS NULL OR v_nomes_depto IS NULL
    UNION ALL SELECT 'sem_nome', NULL FROM jsonb_array_elements(v_cargos || v_deptos || v_para) x WHERE COALESCE(btrim(x ->> 'nome'), '') = ''
    UNION ALL SELECT 'cargo_repetido', n FROM unnest(v_nomes_cargo) n GROUP BY n HAVING count(*) > 1
    UNION ALL SELECT 'departamento_repetido', n FROM unnest(v_nomes_depto) n GROUP BY n HAVING count(*) > 1
    UNION ALL SELECT 'vinculo_desconhecido', x ->> 'nome' FROM jsonb_array_elements(v_cargos) x WHERE x ->> 'vinculo' IS NOT NULL
        AND x ->> 'vinculo' NOT IN ('clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante')
    UNION ALL SELECT 'substituicao_desconhecida', x ->> 'nome' FROM jsonb_array_elements(v_cargos) x
        WHERE COALESCE(x ->> 'substituicao', 'um') NOT IN ('um', 'juntos')
    UNION ALL SELECT 'juntos_pede_dois', x ->> 'nome' FROM jsonb_array_elements(v_cargos) x
        WHERE x ->> 'substituicao' = 'juntos' AND jsonb_array_length(COALESCE(x -> 'substitutos', '[]'::jsonb)) < 2
    UNION ALL SELECT 'substituto_fora_da_lista', concat_ws(' -> ', x ->> 'nome', s)
        FROM jsonb_array_elements(v_cargos) x, jsonb_array_elements_text(COALESCE(x -> 'substitutos', '[]'::jsonb)) s
        WHERE lower(btrim(s)) = lower(btrim(x ->> 'nome')) OR lower(btrim(s)) <> ALL (v_nomes_cargo)
    UNION ALL SELECT 'destino_desconhecido', x.key FROM jsonb_each_text(v_destinos) x WHERE x.value NOT IN ('folha', 'conta_a_pagar')
        OR x.key NOT IN ('clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante')
    UNION ALL SELECT 'uf_invalida', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'uf' !~ '^[A-Z]{2}$'
    UNION ALL SELECT 'expediente_invalido', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ? 'expediente' AND NOT (
        COALESCE(x #>> '{expediente,entrada}', '00:00') ~ '^([01]\d|2[0-3]):[0-5]\d$' AND COALESCE(x #>> '{expediente,saida}', '00:00') ~ '^([01]\d|2[0-3]):[0-5]\d$'
        AND COALESCE(x #>> '{expediente,intervalo}', '0') ~ '^(\d{1,2}|1\d\d|2[0-3]\d|240)$' AND COALESCE(x #>> '{expediente,dias}', '[1]') ~ '^\[[0-6](, [0-6]){0,6}\]$'
        AND NOT COALESCE(x #>> '{expediente,dias}', '') ~ '([0-6]).*\1')
    UNION ALL SELECT 'departamento_em_circulo', c.nome FROM (
        WITH RECURSIVE sobe AS (
          SELECT x ->> 'nome' AS nome, lower(btrim(x ->> 'nome')) AS inicio, lower(btrim(x ->> 'pai')) AS atual, 1 AS n FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'pai' IS NOT NULL
          UNION ALL
          SELECT s.nome, s.inicio, lower(btrim(x ->> 'pai')), s.n + 1 FROM sobe s JOIN jsonb_array_elements(v_deptos) x ON lower(btrim(x ->> 'nome')) = s.atual
           WHERE x ->> 'pai' IS NOT NULL AND s.atual <> s.inicio AND s.n < 50)
        SELECT DISTINCT nome FROM sobe WHERE atual = inicio AND n > 1) c
    UNION ALL SELECT 'de_para_repetido', min(x ->> 'nome') FROM jsonb_array_elements(v_para) x
        GROUP BY lower(btrim(x ->> 'origem')), lower(btrim(x ->> 'nome')) HAVING count(*) > 1
    UNION ALL SELECT 'pai_fora_da_lista', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'pai' IS NOT NULL
        AND (lower(btrim(x ->> 'pai')) = lower(btrim(x ->> 'nome')) OR lower(btrim(x ->> 'pai')) <> ALL (v_nomes_depto))
    UNION ALL SELECT 'chefe_fora_da_lista', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'chefe' IS NOT NULL
        AND lower(btrim(x ->> 'chefe')) <> ALL (v_nomes_cargo)
    UNION ALL SELECT 'de_para_fora_da_lista', x ->> 'nome' FROM jsonb_array_elements(v_para) x
        WHERE COALESCE(btrim(x ->> 'origem'), '') = '' OR COALESCE(lower(btrim(x ->> 'departamento')) <> ALL (v_nomes_depto), true)
  ) z;
  IF v_prob <> '[]'::jsonb THEN
    RETURN jsonb_build_object('gravado', false, 'problemas', v_prob);
  END IF;

  BEGIN
    -- cargos: o da lista volta a valer; o novo entra
    UPDATE public.cargos k SET ativo = true, tipo_contrato_padrao = (x ->> 'vinculo')::public.tipo_contrato, substituicao = COALESCE(x ->> 'substituicao', 'um')
      FROM jsonb_array_elements(v_cargos) x
     WHERE k.id = (SELECT y.id FROM public.cargos y WHERE y.empresa_id = p_empresa AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome'))
                    ORDER BY y.ativo DESC NULLS LAST, y.created_at, y.id LIMIT 1);
    INSERT INTO public.cargos (nome, empresa_id, tipo_contrato_padrao, substituicao)
    SELECT btrim(x ->> 'nome'), p_empresa, (x ->> 'vinculo')::public.tipo_contrato, COALESCE(x ->> 'substituicao', 'um')
      FROM jsonb_array_elements(v_cargos) x
     WHERE NOT EXISTS (SELECT 1 FROM public.cargos y WHERE y.empresa_id = p_empresa AND y.ativo AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome')));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := jsonb_build_object('cargos_na_lista', jsonb_array_length(v_cargos), 'cargos_novos', v_n);

    DELETE FROM public.cargos_substitutos s USING public.cargos k
     WHERE s.cargo_id = k.id AND k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = ANY (v_nomes_cargo);
    INSERT INTO public.cargos_substitutos (cargo_id, substituto_id, empresa_id, ordem)
    SELECT k.id, z.id, p_empresa, s.n
      FROM jsonb_array_elements(v_cargos) x
      JOIN public.cargos k ON k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(x ->> 'nome'))
     CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(x -> 'substitutos', '[]'::jsonb)) WITH ORDINALITY s(nome, n)
      JOIN public.cargos z ON z.empresa_id = p_empresa AND z.ativo AND lower(btrim(z.nome)) = lower(btrim(s.nome));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('substitutos', v_n);

    -- departamentos: primeiro existem, depois ganham pai e chefe
    UPDATE public.departamentos d SET ativo = true, uf = x ->> 'uf', cidade = btrim(x ->> 'cidade') FROM jsonb_array_elements(v_deptos) x
     WHERE d.id = (SELECT y.id FROM public.departamentos y WHERE y.empresa_id = p_empresa AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome'))
                    ORDER BY y.ativo DESC NULLS LAST, y.created_at, y.id LIMIT 1);
    INSERT INTO public.departamentos (nome, empresa_id, uf, cidade)
    SELECT btrim(x ->> 'nome'), p_empresa, x ->> 'uf', btrim(x ->> 'cidade') FROM jsonb_array_elements(v_deptos) x
     WHERE NOT EXISTS (SELECT 1 FROM public.departamentos y WHERE y.empresa_id = p_empresa AND y.ativo AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome')));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    UPDATE public.departamentos d SET
           departamento_pai_id = (SELECT p.id FROM public.departamentos p WHERE p.empresa_id = p_empresa AND p.ativo AND lower(btrim(p.nome)) = lower(btrim(x ->> 'pai')) LIMIT 1),
           cargo_chefe_id = (SELECT k.id FROM public.cargos k WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(x ->> 'chefe')) LIMIT 1)
      FROM jsonb_array_elements(v_deptos) x
     WHERE d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) = lower(btrim(x ->> 'nome'));
    -- horario: so mexe em quem a lista traz
    UPDATE public.departamentos d SET
           expediente_dias = (SELECT array_agg(y::smallint ORDER BY y::smallint) FROM jsonb_array_elements_text(x #> '{expediente,dias}') y),
           expediente_entrada = (x #>> '{expediente,entrada}')::time, expediente_saida = (x #>> '{expediente,saida}')::time,
           expediente_intervalo_minutos = (x #>> '{expediente,intervalo}')::smallint
      FROM jsonb_array_elements(v_deptos) x
     WHERE x ? 'expediente' AND d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) = lower(btrim(x ->> 'nome'));
    v_res := v_res || jsonb_build_object('departamentos_na_lista', jsonb_array_length(v_deptos), 'departamentos_novos', v_n,
      'sem_chefe', (SELECT COALESCE(jsonb_agg(d.nome ORDER BY d.nome), '[]'::jsonb) FROM public.departamentos d
                     WHERE d.empresa_id = p_empresa AND d.ativo AND d.cargo_chefe_id IS NULL AND lower(btrim(d.nome)) = ANY (v_nomes_depto)));

    -- fora da lista: sem ninguem, inativo; com alguem, continua e aparece no resultado
    UPDATE public.departamentos d SET ativo = false, cargo_chefe_id = NULL
     WHERE d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) <> ALL (v_nomes_depto)
       AND NOT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.empresa_id = p_empresa AND lower(btrim(c.departamento)) = lower(btrim(d.nome))
                          AND public.colaborador_trabalha(c.status, c.metadata));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('departamentos_inativos', v_n,
      'departamentos_fora_da_lista_em_uso', (SELECT COALESCE(jsonb_agg(d.nome ORDER BY d.nome), '[]'::jsonb) FROM public.departamentos d
        WHERE d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) <> ALL (v_nomes_depto)));
    UPDATE public.cargos k SET ativo = false
     WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) <> ALL (v_nomes_cargo)
       AND NOT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.empresa_id = p_empresa
                          AND (c.cargo_id = k.id OR (c.cargo_id IS NULL AND lower(btrim(c.cargo)) = lower(btrim(k.nome))))
                          AND public.colaborador_trabalha(c.status, c.metadata));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('cargos_inativos', v_n,
      'cargos_fora_da_lista_em_uso', (SELECT COALESCE(jsonb_agg(k.nome ORDER BY k.nome), '[]'::jsonb) FROM public.cargos k
        WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) <> ALL (v_nomes_cargo)));

    INSERT INTO public.departamentos_de_para (empresa_id, origem, nome_origem, departamento_id)
    SELECT p_empresa, btrim(x ->> 'origem'), btrim(x ->> 'nome'), d.id FROM jsonb_array_elements(v_para) x
      JOIN public.departamentos d ON d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) = lower(btrim(x ->> 'departamento'))
    ON CONFLICT (empresa_id, lower(origem), lower(btrim(nome_origem))) DO UPDATE SET departamento_id = EXCLUDED.departamento_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('de_para', v_n);

    INSERT INTO public.comissao_destinos (empresa_id, tipo_contrato, destino) SELECT p_empresa, x.key, x.value FROM jsonb_each_text(v_destinos) x
    ON CONFLICT (empresa_id, tipo_contrato) DO UPDATE SET destino = EXCLUDED.destino WHERE comissao_destinos.destino IS DISTINCT FROM EXCLUDED.destino;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('destinos_novos_ou_mudados', v_n);

    IF NOT COALESCE(p_gravar, false) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0E01', MESSAGE = 'ensaio';
    END IF;
  EXCEPTION WHEN SQLSTATE 'P0E01' THEN
    NULL;  -- ensaio: o bloco inteiro foi desfeito; o resultado conta o que seria feito
  END;
  RETURN jsonb_build_object('gravado', COALESCE(p_gravar, false), 'problemas', '[]'::jsonb) || v_res;
END
$fn$;
REVOKE ALL ON FUNCTION public.estrutura_carregar(uuid, jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.estrutura_carregar(uuid, jsonb, boolean) TO authenticated, service_role;

-- Tabelas novas entram na guarda de excluidos (20261226230000).
SELECT public.aplicar_trilha_exclusao();

RESET lock_timeout;
