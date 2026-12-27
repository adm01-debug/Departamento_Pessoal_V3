-- Avisos que dizem a verdade e cargos sem repeticao, antes de receber as pessoas.
--   1. exame: um aviso por exame e por prazo; nao avisa cancelado, rascunho nem quem ja renovou;
--   2. backup: avisa pela ultima copia que deu certo, e tambem quando nunca houve nenhuma;
--   3. bloqueio de IP deixa trilha;
--   4. cargo: um por nome em cada empresa, e a pessoa ligada a ele quando o nome bate.
-- Nada e apagado. Pode rodar mais de uma vez.

-- 1. EXAME ---------------------------------------------------------------------
-- data_referencia passa a ser o prazo (7 dias antes ou o vencimento), e nao o dia do aviso.
CREATE UNIQUE INDEX IF NOT EXISTS uq_notif_aso_prazo
  ON public.notificacoes (user_id, entidade_id, data_referencia) WHERE tipo = 'aso_vencendo';

CREATE OR REPLACE FUNCTION public.notificar_asos_vencendo()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_aso    record;
  v_titulo text;
  v_msg    text;
  v_prazo  date;
  v_linhas integer;
  v_count  integer := 0;
BEGIN
  FOR v_aso IN
    SELECT a.id, a.empresa_id, a.colaborador_id, a.data_validade, c.nome_completo,
           (a.data_validade - CURRENT_DATE) AS dias
      FROM public.asos a
      JOIN public.colaboradores c ON c.id = a.colaborador_id
     WHERE a.data_validade <= CURRENT_DATE + 7
       AND c.status IS DISTINCT FROM 'desligado'
       -- arquivado e a etapa final do exame bom (validado, depois arquivado): continua valendo e vencendo
       AND COALESCE(a.status, '') NOT IN ('cancelado', 'rascunho')
       -- quem ja tem exame valido com vencimento posterior nao precisa de aviso do antigo
       AND NOT EXISTS (
         SELECT 1 FROM public.asos b
          WHERE b.colaborador_id = a.colaborador_id
            AND b.data_validade IS NOT NULL
            AND COALESCE(b.status, '') NOT IN ('cancelado', 'rascunho')
            AND (b.data_validade, b.data_exame, b.id) > (a.data_validade, a.data_exame, a.id))
  LOOP
    IF v_aso.dias < 0 THEN
      v_prazo := v_aso.data_validade;
      v_titulo := '🚨 ASO vencido (NR-07)';
      v_msg := format(
        'O ASO de %s venceu em %s. Exame vencido impede manter o colaborador em atividade de risco.',
        COALESCE(v_aso.nome_completo, v_aso.colaborador_id::text), to_char(v_aso.data_validade, 'DD/MM/YYYY'));
    ELSE
      v_prazo := v_aso.data_validade - 7;
      v_titulo := '⚠️ ASO vence em ≤7 dias (NR-07)';
      v_msg := format('O ASO de %s vence em %s. Agende o exame periódico.',
        COALESCE(v_aso.nome_completo, v_aso.colaborador_id::text), to_char(v_aso.data_validade, 'DD/MM/YYYY'));
    END IF;

    INSERT INTO public.notificacoes (
      user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, data_referencia, lida)
    SELECT DISTINCT ur.user_id, v_aso.empresa_id, 'aso_vencendo', v_titulo, v_msg, 'aso', v_aso.id, v_prazo, false
      FROM public.user_roles ur
      JOIN public.user_empresas ue ON ue.user_id = ur.user_id
      JOIN auth.users au ON au.id = ur.user_id  -- papel de conta que nao existe mais nao recebe aviso
     WHERE ue.empresa_id = v_aso.empresa_id
       AND ur.role IN ('admin', 'rh')
       -- aviso do mesmo prazo ja dado pela versao diaria, que gravava o dia em data_referencia
       AND NOT EXISTS (
         SELECT 1 FROM public.notificacoes n
          WHERE n.user_id = ur.user_id AND n.tipo = 'aso_vencendo' AND n.entidade_id = v_aso.id
            AND n.titulo = v_titulo AND n.created_at >= v_prazo)
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    v_count := v_count + v_linhas;
  END LOOP;

  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Notificações de ASO geradas: %s', v_count),
          jsonb_build_object('categoria', 'aso_vencendo', 'executed_at', now(), 'count', v_count));
  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error', SQLERRM, jsonb_build_object('categoria', 'aso_vencendo', 'sqlstate', SQLSTATE));
  RAISE;
END;
$function$;
REVOKE ALL ON FUNCTION public.notificar_asos_vencendo() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notificar_asos_vencendo() TO service_role;

-- 2. BACKUP --------------------------------------------------------------------
-- Uma linha por empresa ativa cuja ultima copia boa tem mais de 24 h ou nunca existiu (last_backup_at nulo).
CREATE OR REPLACE FUNCTION public.alert_stale_backup()
RETURNS TABLE (
  empresa_id uuid, empresa_nome text, last_backup_at timestamptz, hours_since integer,
  records_backup integer, tables_backup integer
) LANGUAGE sql SET search_path TO 'public' AS $function$
  SELECT e.id, COALESCE(e.nome_fantasia, e.razao_social)::text, u.started_at,
         (EXTRACT(EPOCH FROM (now() - u.started_at)) / 3600)::integer, u.records_count, u.tables_count
    FROM public.empresas e
    LEFT JOIN LATERAL (
      SELECT bl.started_at, bl.records_count, bl.tables_count
        FROM public.backup_logs bl
       WHERE bl.status IN ('success', 'partial') AND bl.empresa_id = e.id
       ORDER BY bl.started_at DESC
       LIMIT 1
    ) u ON true
   WHERE COALESCE(e.ativa, true) AND e.encerrada_em IS NULL
     AND (u.started_at IS NULL OR u.started_at < now() - interval '24 hours')
   ORDER BY u.started_at NULLS FIRST;
$function$;

-- Um aviso por semana enquanto durar: o diario repetia a mesma coisa para todos os administradores.
CREATE UNIQUE INDEX IF NOT EXISTS uq_notif_backup_semana
  ON public.notificacoes (user_id, entidade_id, data_referencia) WHERE tipo = 'backup_parado';

CREATE OR REPLACE FUNCTION public.notificar_backup_parado()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_semana date := date_trunc('week', CURRENT_DATE)::date;
  v_count  integer;
BEGIN
  INSERT INTO public.notificacoes (
    user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, data_referencia, lida)
  SELECT DISTINCT ur.user_id, a.empresa_id, 'backup_parado',
         CASE WHEN a.last_backup_at IS NULL THEN '💾 Backup do sistema nunca rodou'
              ELSE '💾 Backup sem execução há mais de 24h' END,
         CASE WHEN a.last_backup_at IS NULL
              THEN format('Não há nenhuma cópia de segurança registrada de %s.', COALESCE(a.empresa_nome, 'empresa'))
              ELSE format('O último backup de %s terminou em %s (%s h atrás). Sem backup recente não há restauração confiável.',
                          COALESCE(a.empresa_nome, 'empresa'), to_char(a.last_backup_at, 'DD/MM/YYYY HH24:MI'), a.hours_since)
         END,
         'empresa', a.empresa_id, v_semana, false
    FROM public.alert_stale_backup() a
    JOIN public.user_empresas ue ON ue.empresa_id = a.empresa_id
    JOIN public.user_roles ur ON ur.user_id = ue.user_id AND ur.role IN ('admin', 'rh')
    JOIN auth.users au ON au.id = ur.user_id  -- papel de conta que nao existe mais nao recebe aviso
   WHERE NOT EXISTS (
     SELECT 1 FROM public.notificacoes n
      WHERE n.user_id = ur.user_id AND n.tipo = 'backup_parado' AND n.entidade_id = a.empresa_id
        AND n.data_referencia >= v_semana)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Notificações de backup parado geradas: %s', v_count),
          jsonb_build_object('categoria', 'backup_parado', 'executed_at', now(), 'count', v_count));
  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error', SQLERRM, jsonb_build_object('categoria', 'backup_parado', 'sqlstate', SQLSTATE));
  RAISE;
END;
$function$;
REVOKE ALL ON FUNCTION public.notificar_backup_parado() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notificar_backup_parado() TO service_role;

-- 3. BLOQUEIO DE IP ------------------------------------------------------------
-- Bloquear de novo atualiza a mesma linha (o IP e unico); o bloqueio anterior fica na trilha.
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS audit_blocked_ips ON public.blocked_ips;
CREATE TRIGGER audit_blocked_ips
  AFTER INSERT OR UPDATE OR DELETE ON public.blocked_ips
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();

-- 4. CARGOS --------------------------------------------------------------------
-- Cargo repetido na mesma empresa: fica o que esta em uso; o que ninguem usa e desativado, nao apagado.
DO $repetidos$
DECLARE
  v_usos text;
  v_restam text;
BEGIN
  SELECT string_agg(format('(SELECT count(*) FROM %s WHERE %I = k.id)', c.conrelid::regclass, a.attname), ' + ')
    INTO v_usos
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
   WHERE c.contype = 'f' AND c.confrelid = 'public.cargos'::regclass;

  EXECUTE format($q$
    UPDATE public.cargos SET ativo = false WHERE id IN (
      SELECT id FROM (
        SELECT u.id, u.usos, row_number() OVER (PARTITION BY u.empresa_id, u.chave ORDER BY u.usos DESC, u.created_at, u.id) AS n
          FROM (SELECT k.id, k.empresa_id, k.created_at, lower(btrim(k.nome)) AS chave, %s AS usos
                  FROM public.cargos k WHERE k.ativo) u) x
       WHERE x.n > 1 AND x.usos = 0)$q$, v_usos);

  SELECT string_agg(DISTINCT nome, ', ') INTO v_restam FROM (
    SELECT min(nome) AS nome FROM public.cargos WHERE ativo GROUP BY empresa_id, lower(btrim(nome)) HAVING count(*) > 1) r;
  IF v_restam IS NOT NULL THEN
    RAISE EXCEPTION 'cargo repetido com os dois em uso: %. O RH escolhe qual fica.', v_restam;
  END IF;
END
$repetidos$;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cargos_empresa_nome_ativo
  ON public.cargos (empresa_id, lower(btrim(nome))) WHERE ativo;

-- O cadastro guarda o nome do cargo e a ligacao. Mudar um acerta o outro: antes, trocar so o nome
-- deixava a pessoa ligada ao cargo anterior.
CREATE OR REPLACE FUNCTION public.fn_colaborador_liga_cargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_nome text;
BEGIN
  IF NEW.cargo_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.cargo_id IS DISTINCT FROM OLD.cargo_id) THEN
    SELECT k.nome INTO v_nome FROM public.cargos k WHERE k.id = NEW.cargo_id AND k.empresa_id = NEW.empresa_id;
    IF v_nome IS NULL THEN
      RAISE EXCEPTION 'cargo nao e desta empresa' USING ERRCODE = '23514';
    END IF;
    NEW.cargo := v_nome;
  ELSIF TG_OP = 'INSERT' OR NEW.cargo IS DISTINCT FROM OLD.cargo OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id THEN
    SELECT k.id INTO NEW.cargo_id FROM public.cargos k
     WHERE k.empresa_id = NEW.empresa_id AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(NEW.cargo));
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_colaborador_liga_cargo() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_colaborador_liga_cargo ON public.colaboradores;
CREATE TRIGGER trg_colaborador_liga_cargo
  BEFORE INSERT OR UPDATE ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaborador_liga_cargo();
