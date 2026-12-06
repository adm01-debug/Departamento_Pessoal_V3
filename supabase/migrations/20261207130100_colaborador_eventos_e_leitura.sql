-- =============================================================================
-- RB-006 (Parte 7, evento #39): o DP V3 passa a avisar os outros sistemas
-- quando um colaborador entra, muda ou sai, e a ser lido sem chave de
-- administrador.
--
-- Causa (K5-04, V4-03, V4-14): nenhum sistema ouvia o DP. O desligamento não
-- tirava acesso em lugar nenhum, e quem precisava das pessoas (Sentinela,
-- Hello #636, Estoki #694, Lalamove) lia o banco do DP direto, com a chave de
-- administrador ou DSN próprio. O `disparo-webhooks` existe, mas não tem
-- chamador, não guarda fila (1 retentativa imediata) e assina sem carimbo de
-- hora; a fila de saída aqui é o kit de eventos do promo-tarefas (RB-004,
-- migration 20261207130000), copiado por versão — nada construído duas vezes.
--
-- O que entra:
--   1. `colaborador_contrato(c)`: o MESMO recorte para o evento e para a
--      leitura. Só o mínimo para acesso e organograma: nome, e-mail
--      corporativo, status/ativo, cargo, departamento, chefe, admissão e
--      desligamento. Sem CPF, salário, endereço, telefone, conta ou PIX.
--   2. Gatilho em `colaboradores` publica na outbox, na mesma transação:
--        INSERT                     -> colaborador.criado
--        status passa a 'desligado' -> colaborador.desligado
--        DELETE                     -> colaborador.desligado (motivo 'removido')
--        outra mudança do recorte   -> colaborador.atualizado
--      Mudança fora do recorte (ponto, timeman, salário…) não gera evento.
--   3. Leitura para a edge assinada `colaboradores-api`: colaboradores
--      (paginação por (atualizado_em, id)), departamentos e cargos.
--   4. Agendamento do `eventos-despachante` a cada minuto (pg_cron + pg_net),
--      que só chama a edge quando há entrega vencendo e os dois segredos do
--      Vault existem (`promo_eventos_despachante_url`,
--      `promo_eventos_cron_secret`). Sem segredo: não faz nada.
--
-- E-mail corporativo: `email_corporativo`; vazio, o `email` quando é do
-- domínio da empresa (promobrindes.com.br). Em 06/12/2026 o DP tinha 0
-- `email_corporativo` preenchidos e 12 de 16 `email` no domínio da empresa.
-- Chefe: `supervisor_id`; vazio, o responsável do departamento (nunca a
-- própria pessoa).
--
-- Permissões: todas as funções só para service_role (edges e gatilho); o app
-- não chama nenhuma. Nenhuma tabela nova aqui (as do kit estão na 130000).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Recorte público do colaborador
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.colaborador_contrato(c public.colaboradores)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH cargo AS (
    SELECT g.id, g.nome, g.cbo, g.nivel_hierarquico
      FROM public.cargos g
     WHERE g.id = c.cargo_id
        OR (c.cargo_id IS NULL
            AND (g.empresa_id = c.empresa_id OR g.empresa_id IS NULL)
            AND lower(btrim(g.nome)) = lower(btrim(c.cargo)))
     ORDER BY (g.id = c.cargo_id) DESC, (g.empresa_id IS NOT NULL) DESC,
              g.ativo DESC NULLS LAST, g.created_at, g.id
     LIMIT 1
  ), depto AS (
    SELECT d.id, d.nome, d.responsavel_id
      FROM public.departamentos d
     WHERE d.empresa_id = c.empresa_id
       AND lower(btrim(d.nome)) = lower(btrim(c.departamento))
     ORDER BY d.ativo DESC NULLS LAST, d.created_at, d.id
     LIMIT 1
  )
  SELECT jsonb_build_object(
    'colaborador_id',    c.id,
    'empresa_id',        c.empresa_id,
    'matricula',         c.matricula,
    'nome',              c.nome_completo,
    'nome_social',       c.nome_social,
    'email_corporativo', coalesce(
                           nullif(lower(btrim(c.email_corporativo)), ''),
                           CASE WHEN lower(btrim(c.email)) LIKE '%@promobrindes.com.br'
                                THEN lower(btrim(c.email)) END),
    'status',            c.status::text,
    'ativo',             c.status::text IN ('ativo', 'ferias', 'afastado'),
    'tipo_contrato',     c.tipo_contrato::text,
    'data_admissao',     c.data_admissao,
    'data_desligamento', c.data_desligamento,
    'cargo_id',          (SELECT id FROM cargo),
    'cargo',             coalesce((SELECT nome FROM cargo), c.cargo),
    'cargo_cbo',         coalesce((SELECT cbo FROM cargo), c.cbo),
    'cargo_nivel',       (SELECT nivel_hierarquico FROM cargo),
    'departamento_id',   (SELECT id FROM depto),
    'departamento',      coalesce((SELECT nome FROM depto), c.departamento),
    'chefe_id',          CASE
                           WHEN c.supervisor_id IS NOT NULL AND c.supervisor_id <> c.id THEN c.supervisor_id
                           WHEN (SELECT responsavel_id FROM depto) <> c.id THEN (SELECT responsavel_id FROM depto)
                         END
  );
$$;
COMMENT ON FUNCTION public.colaborador_contrato(public.colaboradores) IS
  'RB-006: recorte público do colaborador (evento #39 e colaboradores-api). Sem CPF, salário, endereço, telefone, conta ou PIX.';
REVOKE ALL ON FUNCTION public.colaborador_contrato(public.colaboradores) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.colaborador_contrato(public.colaboradores) TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Gatilho: publica colaborador.criado / atualizado / desligado na outbox
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.colaboradores_publicar_evento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row     public.colaboradores;
  v_novo    jsonb;
  v_velho   jsonb;
  v_tipo    text;
  v_chave   text;
  v_dados   jsonb;
  v_ids     jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_row := OLD;
    v_tipo := 'colaborador.desligado';
    v_chave := 'dp:colaborador:' || OLD.id || ':removido';
    v_dados := public.colaborador_contrato(OLD)
               || jsonb_build_object('ativo', false, 'motivo', 'removido', 'atualizado_em', now());
  ELSE
    v_row := NEW;
    v_novo := public.colaborador_contrato(NEW);
    IF TG_OP = 'INSERT' THEN
      v_tipo := 'colaborador.criado';
      v_chave := 'dp:colaborador:' || NEW.id || ':criado';
      v_dados := v_novo;
    ELSE
      v_velho := public.colaborador_contrato(OLD);
      IF v_novo = v_velho THEN
        RETURN NULL;                                   -- nada do recorte mudou
      END IF;
      IF NEW.status::text = 'desligado' AND OLD.status::text IS DISTINCT FROM 'desligado' THEN
        v_tipo := 'colaborador.desligado';
        v_chave := 'dp:colaborador:' || NEW.id || ':desligado:'
                   || coalesce(NEW.data_desligamento::text, to_char(now(), 'YYYY-MM-DD'));
      ELSE
        v_tipo := 'colaborador.atualizado';
        v_chave := NULL;
      END IF;
      v_dados := v_novo || jsonb_build_object(
        'campos_alterados',
        coalesce((SELECT jsonb_agg(n.key ORDER BY n.key)
                    FROM jsonb_each(v_novo) n
                   WHERE n.value IS DISTINCT FROM v_velho -> n.key), '[]'::jsonb));
    END IF;
    v_dados := v_dados || jsonb_build_object('atualizado_em', NEW.updated_at);
  END IF;

  -- ids universais (Parte 2.5); o kit exige texto em cada valor.
  v_ids := jsonb_strip_nulls(jsonb_build_object(
    'dp_colaborador_id',  v_row.id::text,
    'dp_empresa_id',      v_row.empresa_id::text,
    'dp_cargo_id',        v_dados ->> 'cargo_id',
    'dp_departamento_id', v_dados ->> 'departamento_id'));

  PERFORM public.eventos_publicar(v_tipo, 'dp', v_dados, v_ids, v_chave);
  RETURN NULL;
END;
$$;
COMMENT ON FUNCTION public.colaboradores_publicar_evento() IS
  'RB-006: gatilho AFTER em colaboradores que publica o evento #39 na outbox do kit (promo-tarefas RB-004).';
REVOKE ALL ON FUNCTION public.colaboradores_publicar_evento() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_colaboradores_publicar_evento ON public.colaboradores;
CREATE TRIGGER trg_colaboradores_publicar_evento
  AFTER INSERT OR UPDATE OR DELETE ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.colaboradores_publicar_evento();

-- -----------------------------------------------------------------------------
-- 3. Leitura para a edge assinada `colaboradores-api` (service_role)
-- -----------------------------------------------------------------------------
-- Colaboradores em ordem (atualizado_em, id). Próxima página: desde = último
-- atualizado_em, apos_id = último colaborador_id. Máximo 500 por chamada.
CREATE OR REPLACE FUNCTION public.colaboradores_leitura(
  p_empresa_id uuid DEFAULT NULL,
  p_desde timestamptz DEFAULT NULL,
  p_apos_id uuid DEFAULT NULL,
  p_limite int DEFAULT 200,
  p_ids uuid[] DEFAULT NULL,
  p_apenas_ativos boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(x.item ORDER BY x.updated_at, x.id), '[]'::jsonb)
    FROM (
      SELECT c.id, c.updated_at,
             public.colaborador_contrato(c) || jsonb_build_object('atualizado_em', c.updated_at) AS item
        FROM public.colaboradores c
       WHERE (p_empresa_id IS NULL OR c.empresa_id = p_empresa_id)
         AND (p_ids IS NULL OR c.id = ANY (p_ids))
         AND (NOT coalesce(p_apenas_ativos, false) OR c.status::text IN ('ativo', 'ferias', 'afastado'))
         AND (p_desde IS NULL
              OR (c.updated_at, c.id) > (p_desde, coalesce(p_apos_id, '00000000-0000-0000-0000-000000000000'::uuid)))
       ORDER BY c.updated_at, c.id
       LIMIT least(greatest(coalesce(p_limite, 200), 1), 500)
    ) x;
$$;
REVOKE ALL ON FUNCTION public.colaboradores_leitura(uuid, timestamptz, uuid, int, uuid[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.colaboradores_leitura(uuid, timestamptz, uuid, int, uuid[], boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.departamentos_leitura(p_empresa_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'departamento_id', d.id, 'empresa_id', d.empresa_id, 'nome', d.nome,
           'departamento_pai_id', d.departamento_pai_id, 'responsavel_id', d.responsavel_id,
           'ativo', coalesce(d.ativo, true), 'atualizado_em', d.updated_at)
         ORDER BY d.nome, d.id), '[]'::jsonb)
    FROM public.departamentos d
   WHERE p_empresa_id IS NULL OR d.empresa_id = p_empresa_id;
$$;
REVOKE ALL ON FUNCTION public.departamentos_leitura(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.departamentos_leitura(uuid) TO service_role;

-- Sem salário: só o que serve para papel e organograma.
CREATE OR REPLACE FUNCTION public.cargos_leitura(p_empresa_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'cargo_id', g.id, 'empresa_id', g.empresa_id, 'nome', g.nome, 'cbo', g.cbo,
           'nivel', g.nivel_hierarquico, 'departamento_id', g.departamento_id,
           'ativo', coalesce(g.ativo, true), 'atualizado_em', g.updated_at)
         ORDER BY g.nome, g.id), '[]'::jsonb)
    FROM public.cargos g
   WHERE p_empresa_id IS NULL OR g.empresa_id = p_empresa_id OR g.empresa_id IS NULL;
$$;
REVOKE ALL ON FUNCTION public.cargos_leitura(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cargos_leitura(uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- 4. Despachante a cada minuto (só onde pg_cron e pg_net existem)
-- -----------------------------------------------------------------------------
DO $cron$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_cron')
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_net') THEN
    RAISE NOTICE 'eventos-despachante: pg_cron/pg_net ausentes, agendamento não criado';
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'eventos-despachante-1min') THEN
    PERFORM cron.unschedule('eventos-despachante-1min');
  END IF;
  -- URL e segredo lidos do Vault na execução (nada no repositório). Sem os
  -- dois, ou sem entrega vencendo, o job não chama a edge.
  PERFORM cron.schedule('eventos-despachante-1min', '* * * * *', $cmd$
    SELECT net.http_post(
             url := s.url,
             headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', s.segredo),
             body := '{}'::jsonb,
             timeout_milliseconds := 30000)
      FROM (SELECT (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'promo_eventos_despachante_url') AS url,
                   (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'promo_eventos_cron_secret') AS segredo) s
     WHERE s.url IS NOT NULL AND s.segredo IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.outbox_entregas e
                    WHERE e.status IN ('pendente', 'enviando') AND e.proxima_tentativa_em <= now())
  $cmd$);
END
$cron$;
