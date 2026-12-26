-- Sidecar da 20261223190000. Contrato: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
--
-- O sidecar da 20261217100000 verificou existencia, SECURITY DEFINER e grants
-- das duas funcoes e passou verde sobre codigo que falhava em 100% das
-- execucoes do cron, porque nenhuma asserção EXECUTAVA a funcao. Aqui a
-- asserção 3 executa as duas de verdade, num bloco que desfaz as escritas.

-- 1) As duas funcoes existem e mantiveram o padrao de rotina interna.
SELECT CASE
  WHEN to_regprocedure('public.notificar_asos_vencendo()') IS NULL
  THEN 'FALHOU: notificar_asos_vencendo() nao existe'
  WHEN to_regprocedure('public.notificar_backup_parado()') IS NULL
  THEN 'FALHOU: notificar_backup_parado() nao existe'
  WHEN NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.notificar_asos_vencendo()'::regprocedure)
    OR NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.notificar_backup_parado()'::regprocedure)
  THEN 'FALHOU: funcoes de notificacao sem SECURITY DEFINER'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc p
     WHERE p.oid = 'public.notificar_asos_vencendo()'::regprocedure
       AND EXISTS (SELECT 1 FROM unnest(COALESCE(p.proconfig, '{}')) c WHERE c LIKE 'search_path=%')
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_proc p
     WHERE p.oid = 'public.notificar_backup_parado()'::regprocedure
       AND EXISTS (SELECT 1 FROM unnest(COALESCE(p.proconfig, '{}')) c WHERE c LIKE 'search_path=%')
  )
  THEN 'FALHOU: notificacao de ASO/backup sem search_path fixo'
  WHEN has_function_privilege('anon', 'public.notificar_asos_vencendo()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.notificar_asos_vencendo()', 'EXECUTE')
    OR has_function_privilege('anon', 'public.notificar_backup_parado()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.notificar_backup_parado()', 'EXECUTE')
  THEN 'FALHOU: notificacao de ASO/backup exposta a anon ou authenticated'
  WHEN NOT has_function_privilege('service_role', 'public.notificar_asos_vencendo()', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.notificar_backup_parado()', 'EXECUTE')
  THEN 'FALHOU: service_role perdeu a execucao das notificacoes de ASO/backup'
  ELSE 'ok'
END;

-- 2) Nenhuma das duas volta a citar as colunas inexistentes, e o alvo real
--    (nivel, mensagem, contexto) continua existindo em logs_sistema.
SELECT CASE
  -- `[^()]*` prende a busca a PRIMEIRA lista de colunas depois do nome da
  -- tabela: o `)` que fecha a lista corta o casamento. Sem isso o padrao
  -- tambem casava o jsonb_build_object('categoria', ...) do VALUES, que e o
  -- formato CORRETO, e o sidecar reprovava a propria correcao (medido).
  WHEN EXISTS (
    SELECT 1 FROM pg_proc p
     WHERE p.oid IN ('public.notificar_asos_vencendo()'::regprocedure,
                     'public.notificar_backup_parado()'::regprocedure)
       AND p.prosrc ~* 'logs_sistema\s*\(\s*[^()]*\mcategoria\M'
  )
  THEN 'FALHOU: funcao de notificacao voltou a gravar logs_sistema.categoria'
  WHEN EXISTS (
    SELECT 1 FROM pg_proc p
     WHERE p.oid IN ('public.notificar_asos_vencendo()'::regprocedure,
                     'public.notificar_backup_parado()'::regprocedure)
       AND p.prosrc ~* 'logs_sistema\s*\(\s*[^()]*\mmetadata\M'
  )
  THEN 'FALHOU: funcao de notificacao voltou a gravar logs_sistema.metadata'
  WHEN (SELECT count(*) FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'logs_sistema'
           AND column_name IN ('nivel', 'mensagem', 'contexto')) <> 3
  THEN 'FALHOU: logs_sistema nao tem (nivel, mensagem, contexto)'
  ELSE 'ok'
END;

-- 3) As duas EXECUTAM. O bloco interno BEGIN/EXCEPTION do plpgsql abre um
--    subtransaction: o RAISE da sonda desfaz as notificacoes e o log que a
--    funcao gravou, entao a verificacao nao deixa rastro. Qualquer erro real
--    (coluna inexistente, dependencia faltando) sobe como FALHOU e aborta o
--    lote ANTES do COMMIT.
--    mode=verify roda o sidecar com default_transaction_read_only=on (passo
--    "Verificar sidecars" do canonical-migrations.yml): as duas funcoes
--    escrevem, entao ali a sonda e pulada e valem as asserções 1, 2 e 4. Em
--    mode=apply, que e onde o sidecar decide o COMMIT, ela roda.
DO $sonda$
DECLARE
  v_fn TEXT;
BEGIN
  IF current_setting('transaction_read_only') = 'on' THEN
    RAISE NOTICE 'sonda de execucao pulada: transacao read-only (mode=verify)';
    RETURN;
  END IF;

  FOREACH v_fn IN ARRAY ARRAY['notificar_asos_vencendo', 'notificar_backup_parado'] LOOP
    BEGIN
      EXECUTE format('SELECT public.%I()', v_fn);
      RAISE EXCEPTION 'SONDA_DESFAZ';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM <> 'SONDA_DESFAZ' THEN
        RAISE EXCEPTION 'FALHOU: public.%() nao executa: %', v_fn, SQLERRM;
      END IF;
    END;
  END LOOP;
END;
$sonda$;

SELECT 'ok';

-- 4) Os dois cron jobs continuam agendados e ativos.
SELECT CASE
  WHEN (SELECT count(*) FROM cron.job
         WHERE jobname IN ('notificar-asos-vencendo-diario', 'notificar-backup-parado-diario')
           AND active) <> 2
  THEN 'FALHOU: cron de ASO/backup ausente ou inativo'
  ELSE 'ok'
END;

-- 5) A lista fechada de notificacoes aceita os dois avisos e nao perdeu os antigos.
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: chk_notificacoes_tipo sem os avisos de ASO/backup' END
  FROM pg_constraint
 WHERE conrelid = 'public.notificacoes'::regclass AND conname = 'chk_notificacoes_tipo'
   AND pg_get_constraintdef(oid) LIKE '%aso_vencendo%'
   AND pg_get_constraintdef(oid) LIKE '%backup_parado%'
   AND pg_get_constraintdef(oid) LIKE '%ferias_pagamento_d5%'
   AND pg_get_constraintdef(oid) LIKE '%sst_regimento_pendente%';
