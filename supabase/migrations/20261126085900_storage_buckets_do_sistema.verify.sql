-- Sidecar de verificacao da 20261126085900.
-- Afirma so a EXISTENCIA dos tres buckets (contagem, nunca string_agg: linha
-- vazia passaria pelo grep do gate). Limite e MIME nao entram aqui de
-- proposito -- quem os afirma e o fail-closed da 20261203200000; aqui a
-- pergunta e "o bucket que a policy referencia existe?".
SELECT CASE
  WHEN (
    SELECT count(*) FROM storage.buckets
    WHERE id IN ('medidas-disciplinares', 'medidas-contestacoes', 'contratos-trabalho')
  ) = 3
  THEN 'ok'
  ELSE 'FALHOU: bucket do sistema ausente em storage.buckets (medidas-disciplinares, medidas-contestacoes, contratos-trabalho)'
END;
