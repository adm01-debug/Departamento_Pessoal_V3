-- Desfaz 20261228150000_aviso_ferias_sem_aprovacao.sql. Os avisos já enviados ficam.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'notificar-ferias-sem-aprovacao';
DROP FUNCTION IF EXISTS public.notificar_ferias_sem_aprovacao();
