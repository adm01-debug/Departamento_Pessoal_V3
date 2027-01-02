-- Arquivar com motivo: nas telas de cadastro, tirar um registro passa a pedir o porque.
--
-- A 20261226230000 ja guarda toda linha excluida em registros_excluidos e a restaura. Aqui entram so o motivo e o
-- caminho unico das telas (arquivar_registro). Quem pode arquivar nao muda: vale a regra de exclusao de cada tabela.

ALTER TABLE public.registros_excluidos ADD COLUMN IF NOT EXISTS motivo text;
COMMENT ON COLUMN public.registros_excluidos.motivo IS 'Por que o registro saiu, escrito por quem arquivou. Vazio em rotina e em tabela que nao pede motivo.';

-- Tabelas cujas telas pedem o motivo. Tela nova que arquiva entra aqui.
CREATE OR REPLACE FUNCTION public.tabelas_que_pedem_motivo()
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT ARRAY['periodos_aquisitivos', 'competencias_config', 'clinicas_partners_servicos', 'clinicas_partners_horarios',
               'documentos', 'premiacoes_campanhas']
$fn$;
REVOKE ALL ON FUNCTION public.tabelas_que_pedem_motivo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tabelas_que_pedem_motivo() TO authenticated, service_role;

-- A trilha passa a guardar o motivo e a empresa de quem nao a tem na linha: servico e horario da clinica, e todo
-- filho levado junto com o pai. Sem ela, o RH restauraria so o pai. O resto do corpo fica igual ao da 20261226230000.
DO $trilha$
DECLARE
  v_def text := pg_get_functiondef('public.arquivar_registro_excluido()'::regprocedure);
BEGIN
  IF strpos(v_def, 'app.arquivar_motivo') = 0 THEN
    IF strpos(v_def, 'excluido_por, origem)') = 0 OR strpos(v_def, 'v_omitir, auth.uid(),') = 0 THEN
      RAISE EXCEPTION 'arquivar_registro_excluido mudou: ponto de gravacao nao encontrado';
    END IF;
    v_def := replace(v_def, 'excluido_por, origem)', 'excluido_por, motivo, origem)');
    v_def := replace(v_def, 'v_omitir, auth.uid(),', 'v_omitir, auth.uid(), NULLIF(btrim(current_setting(''app.arquivar_motivo'', true)), ''''),');
    v_def := replace(v_def, 'INSERT INTO public.registros_excluidos', $novo$IF v_empresa IS NULL AND v_dados->>'clinica_id' IS NOT NULL THEN
    SELECT c.empresa_id INTO v_empresa FROM public.clinicas_partners c
     WHERE c.id::text = v_dados->>'clinica_id';
  END IF;
  -- filho levado junto: o pai ja saiu da tabela, mas esta na trilha, no mesmo lote
  IF v_empresa IS NULL AND pg_trigger_depth() > 1 THEN
    SELECT e.empresa_id INTO v_empresa FROM public.registros_excluidos e
     WHERE e.lote = pg_catalog.txid_current() AND e.empresa_id IS NOT NULL AND e.registro_id ~ '^[0-9a-f-]{36}$'
       AND e.registro_id IN (SELECT j.value FROM jsonb_each_text(v_dados) j)
     ORDER BY e.id DESC LIMIT 1;
  END IF;

  INSERT INTO public.registros_excluidos$novo$);
    EXECUTE v_def;
  END IF;
END
$trilha$;

-- Sem motivo, usuario nao tira registro dessas tabelas. Cascata e funcao do servidor rodam como dono e nao contam.
CREATE OR REPLACE FUNCTION public.exigir_motivo_ao_arquivar()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NULLIF(btrim(current_setting('app.arquivar_motivo', true)), '') IS NULL THEN
    RAISE EXCEPTION 'Informe o motivo para arquivar este registro' USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END
$fn$;
REVOKE ALL ON FUNCTION public.exigir_motivo_ao_arquivar() FROM PUBLIC, anon, authenticated;

DO $gatilhos$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY public.tabelas_que_pedem_motivo() LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = format('public.%I', v_tabela)::regclass AND tgname = 'zz_exclusao_logica') THEN
      RAISE EXCEPTION 'public.% ainda nao guarda o que e excluido', v_tabela;
    END IF;
    EXECUTE format('DROP TRIGGER IF EXISTS aa_motivo_ao_arquivar ON public.%I', v_tabela);
    EXECUTE format('CREATE TRIGGER aa_motivo_ao_arquivar BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.exigir_motivo_ao_arquivar()', v_tabela);
  END LOOP;
END
$gatilhos$;

-- Caminho das telas. Roda com a permissao de quem chama: a regra de acesso da tabela decide.
CREATE OR REPLACE FUNCTION public.arquivar_registro(p_tabela text, p_id uuid, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_motivo text := btrim(COALESCE(p_motivo, ''));
  v_linhas integer;
BEGIN
  IF p_tabela IS NULL OR p_tabela <> ALL (public.tabelas_que_pedem_motivo()) THEN
    RAISE EXCEPTION 'Este cadastro não é arquivado por aqui' USING ERRCODE = '22023';
  END IF;
  IF length(v_motivo) < 5 OR length(v_motivo) > 500 THEN
    RAISE EXCEPTION 'Informe o motivo, de 5 a 500 letras' USING ERRCODE = '22023';
  END IF;
  IF p_tabela = 'premiacoes_campanhas' AND NOT EXISTS (
       SELECT 1 FROM public.premiacoes_campanhas c WHERE c.id = p_id AND c.status = 'rascunho'
          AND NOT EXISTS (SELECT 1 FROM public.premiacoes_pagamentos p WHERE p.campanha_id = c.id)) THEN
    RAISE EXCEPTION 'Só campanha em rascunho e sem pagamento pode ser arquivada' USING ERRCODE = 'P0001';
  END IF;
  PERFORM set_config('app.arquivar_motivo', v_motivo, true);
  EXECUTE format('DELETE FROM public.%I WHERE id = $1', p_tabela) USING p_id;
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  PERFORM set_config('app.arquivar_motivo', '', true);
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'Registro não encontrado ou sem permissão para arquivar' USING ERRCODE = '42501';
  END IF;
END
$fn$;
REVOKE ALL ON FUNCTION public.arquivar_registro(text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arquivar_registro(text, uuid, text) TO authenticated;
COMMENT ON FUNCTION public.arquivar_registro(text, uuid, text) IS
  'Tira um registro das telas guardando a linha inteira e o motivo em registros_excluidos. Volta por restaurar_registro_excluido.';

-- A lista mostra o motivo. O retorno ganhou coluna, e o Postgres pede recriar a funcao.
DO $lista$
DECLARE
  v_def text := pg_get_functiondef('public.listar_registros_excluidos(uuid,text,bigint,integer)'::regprocedure);
BEGIN
  IF strpos(v_def, 'r.motivo') = 0 THEN
    IF strpos(v_def, 'restaurado_em timestamp with time zone)') = 0 OR strpos(v_def, 'r.restaurado_em' || E'\n    FROM') = 0 THEN
      RAISE EXCEPTION 'listar_registros_excluidos mudou: retorno esperado nao encontrado';
    END IF;
    v_def := replace(v_def, 'restaurado_em timestamp with time zone)', 'restaurado_em timestamp with time zone, motivo text)');
    v_def := replace(v_def, 'r.restaurado_em' || E'\n    FROM', 'r.restaurado_em,' || E'\n         r.motivo\n    FROM');
    DROP FUNCTION public.listar_registros_excluidos(uuid, text, bigint, integer);
    EXECUTE v_def;
    REVOKE ALL ON FUNCTION public.listar_registros_excluidos(uuid, text, bigint, integer) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.listar_registros_excluidos(uuid, text, bigint, integer) TO authenticated;
  END IF;
END
$lista$;
