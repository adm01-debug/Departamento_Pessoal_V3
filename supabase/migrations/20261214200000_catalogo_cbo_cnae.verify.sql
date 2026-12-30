-- Sidecar de verificacao da 20261214200000_catalogo_cbo_cnae.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.

SELECT CASE
  WHEN count(*) >= 2000 THEN 'ok'
  ELSE 'FALHOU: public.cbo tem ' || count(*)::text || ' linha(s); esperado o catalogo CBO 2002 completo (>= 2000)'
END FROM public.cbo;

SELECT CASE
  WHEN count(*) >= 1300 THEN 'ok'
  ELSE 'FALHOU: public.cnae tem ' || count(*)::text || ' linha(s); esperado o catalogo CNAE 2.3 completo (>= 1300)'
END FROM public.cnae;

SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' linha(s) de public.cbo com codigo fora do formato NNNN-NN'
END FROM public.cbo WHERE codigo !~ '^[0-9]{4}-[0-9]{2}$';

SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' linha(s) de public.cnae com codigo fora do formato NNNN-N/NN'
END FROM public.cnae WHERE codigo !~ '^[0-9]{4}-[0-9]/[0-9]{2}$';
