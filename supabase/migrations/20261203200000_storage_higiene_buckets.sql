-- Etapa 014 do QA (docs/qa/04-PLANO.md): higiene dos cofres.
-- Achados TR-01, TR-06, TR-33 e TR-34.
--
-- (a) Policy PUBLICA (sem clausula TO, ou seja, inclui `anon`) em `assinaturas`:
--     20251220180636:14-21 cria `Public can upload signatures via token` (INSERT)
--     e `Public can view signatures via token` (SELECT), sem condicao nenhuma alem
--     do bucket. Nada vaza hoje -- nao existe `storage.from('assinaturas')` no
--     codigo (as assinaturas reais vao para a PASTA `assinaturas/` de
--     `documentos`, src/components/portal/PortalDocumentosTab.tsx:30) -- mas e
--     bomba armada. Derrubadas aqui; a de escrita legitima de `assinaturas`
--     pelo RH entra escopada por empresa no mesmo arquivo.
--
-- (b) Oito buckets criados sem `file_size_limit` nem `allowed_mime_types`
--     (`documentos`, `contratacao`, `assinaturas`, `ponto-biometria`,
--     `recrutamento-curriculos`, `afastamentos`, `documentos-admissao`,
--     `avatars`). O unico teto de 10 MB esta no navegador
--     (src/utils/uploadValidation.ts:23) -- que nao vale para upload feito por
--     service_role nem por quem chamar a API direto.
--
-- (c) `medidas-disciplinares`, `medidas-contestacoes` e `contratos-trabalho`
--     tem policies em migration (20261126090000) mas nenhuma migration os CRIA:
--     reconstruir o banco do zero quebra o lote anterior. Criados aqui.
--
-- (d) `avatars` era publico: `getPublicUrl` em src/pages/PerfilPage.tsx
--     gravava URL publica em `profiles.avatar_url`. Fechado, e PerfilPage passa
--     a gravar o PATH e a assinar na exibicao (`src/hooks/useSignedUrl.ts`).
--     Sem essa troca de leitura NAO fechar o bucket -- as duas saem na mesma PR.
--     Nao toca nas policies corretas de `avatars`
--     (`pol_avatars_{select,insert,update,delete}_owner`).
--
-- Rollback: UPDATE storage.buckets SET file_size_limit = NULL,
-- allowed_mime_types = NULL WHERE id IN (...os oito...); e, para `avatars`,
-- UPDATE storage.buckets SET public = true WHERE id = 'avatars';
-- e recriar as duas policies PUBLIC de `assinaturas` com o texto acima.

-- ─── (a) derruba as policies publicas de `assinaturas` ──────────────────────
DO $migration$
DECLARE
  alvo text;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'Public can upload signatures via token',
    'Public can view signatures via token',
    'Authenticated users can upload signatures',
    'Authenticated users can view signatures',
    'assinaturas_insert_empresa',
    'assinaturas_select_empresa',
    'assinaturas_delete_gestor'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname = alvo) THEN
      EXECUTE format('DROP POLICY %I ON storage.objects', alvo);
    END IF;
  END LOOP;
END
$migration$;

-- ─── (c) os tres buckets que so existiam a mao ──────────────────────────────
-- Nascem sem limite e o passo (b)/(d) logo abaixo os preenche. O fail-closed do
-- fim so roda depois do UPDATE -- por isso os tres precisam estar na lista
-- dele, e estao.
-- ATENCAO: este INSERT nao define file_size_limit/allowed_mime_types de
-- proposito; se algum dos tres faltar no VALUES do UPDATE, o lote reprova aqui.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('medidas-disciplinares',   'medidas-disciplinares',   false, 10485760,
   ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8',
        'image/jpeg', 'image/png', 'image/webp']),
  ('medidas-contestacoes',    'medidas-contestacoes',    false, 10485760,
   ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8',
        'image/jpeg', 'image/png', 'image/webp']),
  ('contratos-trabalho',      'contratos-trabalho',      false, 10485760,
   ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8'])
ON CONFLICT (id) DO NOTHING;

-- ─── (b) e (d) limite, MIME e visibilidade dos oito sem teto ────────────────
-- Lista de MIME de referencia: `documentos-colaboradores` (20251220131149:2-8).
-- Onde o formato real e mais largo que a referencia (HTML gerado para contrato e
-- medida disciplinar, CSV/planilha da contabilidade), a lista segue o formato
-- que o proprio codigo gera -- apertar demais bloquearia upload legitimo.
UPDATE storage.buckets
   SET public = false,
       file_size_limit = v.limite,
       allowed_mime_types = v.mimes
  FROM (VALUES
    ('documentos',                10485760::bigint,
     ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp',
           'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
           'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
           'text/csv', 'text/plain', 'text/html', 'text/html; charset=utf-8']::text[]),
    ('contratacao',               10485760::bigint,
     ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp',
           'application/vnd.openxmlformats-officedocument.wordprocessingml.document']::text[]),
    ('assinaturas',               10485760::bigint,
     ARRAY['application/pdf']::text[]),
    ('ponto-biometria',           10485760::bigint,
     ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]),
    ('recrutamento-curriculos',   10485760::bigint,
     ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp',
           'application/vnd.openxmlformats-officedocument.wordprocessingml.document']::text[]),
    ('afastamentos',              10485760::bigint,
     ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']::text[]),
    ('documentos-admissao',       10485760::bigint,
     ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']::text[]),
    ('avatars',                   2097152::bigint,
     ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]),
    -- Os tres abaixo nasceram no passo (c) deste mesmo arquivo, sem limite nem
    -- MIME. Sem entrada aqui, o fail-closed do fim reprovava o lote
    -- ("bucket(s) sem limite nem MIME: contratos-trabalho, medidas-contestacoes,
    -- medidas-disciplinares"). MIME identico ao do INSERT do passo (c).
    ('medidas-disciplinares',     10485760::bigint,
     ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8',
           'image/jpeg', 'image/png', 'image/webp']::text[]),
    ('medidas-contestacoes',      10485760::bigint,
     ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8',
           'image/jpeg', 'image/png', 'image/webp']::text[]),
    ('contratos-trabalho',        10485760::bigint,
     ARRAY['application/pdf', 'text/html', 'text/html; charset=utf-8']::text[])
  ) AS v(id, limite, mimes)
 WHERE storage.buckets.id = v.id;

-- ─── escritas legadas de `assinaturas` escopadas por empresa ────────────────
-- O bucket nao e usado pelo codigo hoje; as policies nascem com o contrato dos
-- demais cofres (`{empresa_id}/...`) para que um uso futuro nao caia numa regra
-- aberta. Fechadas para `anon` por nao terem clausula TO permissiva.
CREATE POLICY "assinaturas_insert_empresa"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'assinaturas'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "assinaturas_select_empresa"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'assinaturas'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "assinaturas_delete_gestor"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'assinaturas'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  );

-- ─── fail-closed: nada pode voltar a ficar aberto ───────────────────────────
DO $migration$
DECLARE
  publicos text[];
  sem_limite text[];
  abertas text[];
BEGIN
  SELECT coalesce(array_agg(id), '{}') INTO publicos
    FROM storage.buckets WHERE public;

  IF array_length(publicos, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 014: bucket(s) publico(s): %', array_to_string(publicos, ', ');
  END IF;

  -- Restrito aos buckets que esta etapa governa. A checagem global
  -- (qualquer bucket com os dois campos nulos) reprovava os que ja nasceram
  -- com teto em outra migration -- `backups`, `training-images`,
  -- `relatorios-privados` e os demais -- e travava o lote inteiro por um
  -- escopo que nao e desta etapa.
  SELECT coalesce(array_agg(id), '{}') INTO sem_limite
    FROM storage.buckets
   WHERE id IN ('documentos', 'contratacao', 'assinaturas', 'ponto-biometria',
                'recrutamento-curriculos', 'afastamentos', 'documentos-admissao',
                'avatars', 'medidas-disciplinares', 'medidas-contestacoes',
                'contratos-trabalho')
     AND file_size_limit IS NULL AND allowed_mime_types IS NULL;

  IF array_length(sem_limite, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 014: bucket(s) sem limite nem MIME: %', array_to_string(sem_limite, ', ');
  END IF;

  SELECT coalesce(array_agg(policyname), '{}') INTO abertas
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND (coalesce(qual, '') LIKE '%''assinaturas''%'
          OR coalesce(with_check, '') LIKE '%''assinaturas''%')
     AND (cmd = 'ALL' OR roles::text LIKE '%anon%');

  IF array_length(abertas, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 014: policy aberta em assinaturas: %', array_to_string(abertas, ', ');
  END IF;

  SELECT coalesce(array_agg(b.id), '{}') INTO sem_limite
    FROM storage.buckets b
   WHERE b.id IN ('documentos', 'contratacao', 'assinaturas', 'ponto-biometria',
                  'recrutamento-curriculos', 'afastamentos', 'documentos-admissao',
                  'avatars', 'medidas-disciplinares', 'medidas-contestacoes',
                  'contratos-trabalho')
     AND (b.file_size_limit IS NULL OR b.allowed_mime_types IS NULL);

  IF array_length(sem_limite, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 014: bucket(s) alvo ainda sem limite/MIME: %', array_to_string(sem_limite, ', ');
  END IF;
END
$migration$;
