-- ok se o job refresh-passivo-23h existe, ativo, roda a hora certa (02h UTC
-- = 23h BRT) e chama a função certa.
WITH job AS (
  SELECT jobname, schedule, command, active FROM cron.job WHERE jobname = 'refresh-passivo-23h'
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM job) THEN
    'FALHOU: job refresh-passivo-23h ausente'
  WHEN NOT EXISTS (SELECT 1 FROM job WHERE active) THEN
    'FALHOU: job refresh-passivo-23h inativo'
  WHEN NOT EXISTS (SELECT 1 FROM job WHERE schedule = '0 2 * * *') THEN
    'FALHOU: schedule errado (esperado 0 2 * * * = 23h BRT)'
  WHEN NOT EXISTS (SELECT 1 FROM job WHERE command ILIKE '%refresh_passivo_trabalhista%') THEN
    'FALHOU: job nao chama refresh_passivo_trabalhista'
  ELSE 'ok'
END;
