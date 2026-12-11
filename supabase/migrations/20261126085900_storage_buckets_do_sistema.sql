-- =============================================================================
-- Storage: declara os buckets do sistema que nenhuma migration cria
--
-- DIAGNOSTICO (replay de todas as migrations num Postgres virgem, 09/12/2026)
-- A 20261126090000 aborta no proprio primeiro passo:
--   ERROR:  buckets ausentes no canonico: medidas-contestacoes,
--           medidas-disciplinares, contratos-trabalho
-- Os outros 5 buckets que ela exige (avatars, documentos-admissao,
-- ferias-avisos, ferias-coletivas-comunicados, ponto-biometria) JA nascem no
-- replay, criados por migrations anteriores (20260315191331, 20260306010115,
-- 20260723113000, 20260723130000, 20260513191020 e vizinhas). Esses tres nao:
-- foram criados a mao no console do Supabase em 11/09/2026 e so aparecem em
-- migration na 20261203200000 (passo (c)), ou seja DEPOIS de quem depende
-- deles. Num banco reconstruido a policy de bucket chega antes do bucket.
--
-- CORRECAO
-- Declara os tres aqui, com timestamp anterior a 20261126090000, replicando os
-- atributos MEDIDOS no canonico em 09/12/2026 (SELECT id, name, public,
-- file_size_limit, allowed_mime_types FROM storage.buckets):
--   medidas-disciplinares  public=false  10485760  {pdf, html, html;charset, jpeg, png, webp}
--   medidas-contestacoes   public=false  10485760  {pdf, html, html;charset, jpeg, png, webp}
--   contratos-trabalho     public=false  10485760  {pdf, html, html;charset}
-- Sao exatamente os mesmos valores que a 20261203200000 insere/atualiza, logo o
-- estado final do replay nao muda com esta migration no meio.
--
-- NO-OP NO CANONICO: os tres ids existem la desde 11/09/2026, entao o INSERT
-- cai inteiro no ON CONFLICT (id) DO NOTHING. Nao atualiza atributo de bucket
-- que ja existe de proposito: se o dono mexeu em limite ou MIME pelo console,
-- quem reconcilia isso e a 20261203200000 (que tem a propria guarda
-- fail-closed sobre esses atributos), nao esta.
--
-- Idempotente: rodar duas vezes nao muda nada. Reversivel:
-- DELETE FROM storage.buckets WHERE id IN ('medidas-disciplinares',
-- 'medidas-contestacoes', 'contratos-trabalho'); (so num banco de rebuild --
-- no canonico isso apagaria bucket com objeto dentro).
-- =============================================================================

DO $$
DECLARE
  criados text;
BEGIN
  WITH novos AS (
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      ('medidas-disciplinares', 'medidas-disciplinares', false, 10485760,
       ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8',
             'image/jpeg', 'image/png', 'image/webp']),
      ('medidas-contestacoes', 'medidas-contestacoes', false, 10485760,
       ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8',
             'image/jpeg', 'image/png', 'image/webp']),
      ('contratos-trabalho', 'contratos-trabalho', false, 10485760,
       ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8'])
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  )
  SELECT coalesce(string_agg(id, ', ' ORDER BY id), '') INTO criados FROM novos;

  IF criados = '' THEN
    RAISE NOTICE 'storage.buckets: medidas-disciplinares, medidas-contestacoes e contratos-trabalho ja existem — nada a criar, atributos vivos preservados';
  ELSE
    RAISE NOTICE 'storage.buckets: criados %', criados;
  END IF;
END $$;
