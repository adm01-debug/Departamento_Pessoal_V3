-- Etapa 013 do QA (docs/qa/04-PLANO.md): escopo de empresa nos buckets
-- `contratacao` e `recrutamento-curriculos`.
--
-- Por que existe: no estado declarado pelas migrations,
--   `Auth users upload contratacao` (20260306010225:34-35) e `FOR ALL TO
--   authenticated USING (bucket_id = 'contratacao') WITH CHECK (bucket_id =
--   'contratacao')` -- qualquer logado le, grava, altera E APAGA arquivo de
--   contratacao de qualquer empresa; e as duas policies de
--   `recrutamento-curriculos` (20260513191802:8-13 e :16-19) exigem papel
--   admin/gestor/rh, que neste sistema e GLOBAL (public.user_roles nao tem
--   empresa_id), entao o RH de uma empresa le curriculo de todas.
--   Nenhum DROP posterior remove as tres.
--
-- Ressalva registrada na etapa 008 (runs 47225205995 / 47226008867 /
-- 47226764947 / 47229304961): os dois buckets NAO TEM policy no canonico hoje,
-- e nenhuma chamada `storage.from('contratacao')` ou
-- `from('recrutamento-curriculos')` existe em `src/` nem em
-- `supabase/functions/`. A migration sai assim mesmo, pela razao da etapa 009:
--   (a) se o bucket for criado um dia, as policies antigas nao "armam" sozinhas;
--   (b) o repositorio passa a declarar o conjunto final por bucket;
--   (c) o bloco fail-closed reprova o lote se sobrar policy aberta.
--
-- Por que o path passa a exigir empresa: sem `storage_path_empresa_id` na
-- primeira posicao do nome NAO HA como escopar por empresa no Storage. Como o
-- codigo atual nao usa esses buckets, nao ha upload que quebre; quando alguem
-- passar a usar, o caminho precisa ser `{empresa_id}/...` -- o mesmo contrato
-- dos buckets de documento.
--
-- `recrutamento-curriculos` usa `user_can_manage_tenant_storage` (papel +
-- vinculo com a empresa) na escrita, e leitura para quem pertence a empresa.
--
-- A lista de DROP inclui tambem os nomes que ESTA migration cria logo abaixo.
-- Sem isso, reaplicar o arquivo (ensaio, re-run apos falha no meio do lote)
-- batia em `policy "curriculos_select_empresa" ... already exists` e abortava
-- as 20 migrations seguintes.

-- Idempotente. Texto exato das tres policies antigas, para rollback:
--   Auth users upload contratacao           (FOR ALL, bucket_id = 'contratacao')
--   RH e gestores podem ver curriculos      (admin/gestor/rh, sem empresa)
--   Auth users upload recrutamento-curriculos (authenticated, sem empresa)

DO $migration$
DECLARE
  antigas text[] := ARRAY[
    'Auth users upload contratacao',
    'RH e gestores podem ver curriculos',
    'Auth users upload recrutamento-curriculos',
    'curriculos_select_gestores',
    'curriculos_insert_authenticated',
    'curriculos_delete_gestores',
    'curriculos_select_empresa',
    'curriculos_insert_empresa',
    'curriculos_update_empresa',
    'curriculos_delete_empresa',
    'contratacao_select_empresa',
    'contratacao_insert_empresa',
    'contratacao_update_empresa',
    'contratacao_delete_gestor',
    -- Medidas em 09/12/2026 (EX-66): o replay de todas as migrations do
    -- repositorio num Postgres virgem deixa estas duas vivas em
    -- `recrutamento-curriculos`. O cabecalho acima ja citava a familia
    -- "Auth users upload recrutamento-curriculos" / "RH e gestores podem ver
    -- curriculos", mas os nomes que a 20260513191802 realmente cria sao
    -- outros -- com acento e redacao diferente -- e por isso escapavam do
    -- laco. Sem elas, a pos-condicao no fim do arquivo reprovava o replay com
    -- "etapa 013: policy aberta nos buckets contratacao/recrutamento-curriculos:
    -- Gestores e RH podem ver currículos, Upload de currículos por usuários
    -- autenticados". Nenhuma das duas existe no canonico (pg_policies lido ao
    -- vivo em 09/12/2026: o cofre tem exatamente curriculos_select_empresa,
    -- curriculos_insert_empresa, curriculos_update_empresa e
    -- curriculos_delete_empresa), entao o DROP e no-op lá.
    --
    -- Rollback (texto exato da 20260513191802, linhas 6-18):
    --   "Gestores e RH podem ver currículos"
    --     SELECT TO authenticated USING (bucket_id = 'recrutamento-curriculos'
    --       AND (SELECT has_role(auth.uid(),'admin') OR has_role(auth.uid(),'rh')
    --            OR has_role(auth.uid(),'gestor')))
    --   "Upload de currículos por usuários autenticados"
    --     INSERT TO authenticated WITH CHECK (bucket_id = 'recrutamento-curriculos')
    -- A primeira escopa por papel e a segunda por nada: qualquer usuario
    -- autenticado subia curriculo em qualquer empresa, e um gestor da empresa
    -- A lia o curriculo da empresa B.
    'Gestores e RH podem ver currículos',
    'Upload de currículos por usuários autenticados'
  ];
  alvo text;
BEGIN
  FOREACH alvo IN ARRAY antigas LOOP
    IF EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname = alvo) THEN
      EXECUTE format('DROP POLICY %I ON storage.objects', alvo);
    END IF;
  END LOOP;
END
$migration$;

-- ─── contratacao ─────────────────────────────────────────────────────────────
CREATE POLICY "contratacao_select_empresa"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'contratacao'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "contratacao_insert_empresa"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'contratacao'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "contratacao_update_empresa"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'contratacao'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  )
  WITH CHECK (
    bucket_id = 'contratacao'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

-- Quem apaga precisa de papel de gestao E vinculo com a empresa: com FOR ALL,
-- era o mesmo predicado para tudo, e e assim que o bug nasceu.
CREATE POLICY "contratacao_delete_gestor"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'contratacao'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  );

-- ─── recrutamento-curriculos ────────────────────────────────────────────────
CREATE POLICY "curriculos_select_empresa"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'recrutamento-curriculos'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "curriculos_insert_empresa"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'recrutamento-curriculos'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "curriculos_update_empresa"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'recrutamento-curriculos'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  )
  WITH CHECK (
    bucket_id = 'recrutamento-curriculos'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "curriculos_delete_empresa"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'recrutamento-curriculos'
    AND public.user_can_manage_tenant_storage(auth.uid(), public.storage_path_empresa_id(name))
  );

-- Fail-closed: nenhuma policy dos dois buckets pode ter cmd = 'ALL' nem ficar
-- sem predicado de empresa.
DO $migration$
DECLARE
  abertas text[];
BEGIN
  SELECT coalesce(array_agg(policyname), '{}') INTO abertas
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND (coalesce(qual, '') LIKE '%''contratacao''%'
          OR coalesce(with_check, '') LIKE '%''contratacao''%'
          OR coalesce(qual, '') LIKE '%''recrutamento-curriculos''%'
          OR coalesce(with_check, '') LIKE '%''recrutamento-curriculos''%')
     AND (cmd = 'ALL'
          OR (coalesce(qual, with_check) NOT LIKE '%storage_path_empresa_id%'));

  IF array_length(abertas, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 013: policy aberta nos buckets contratacao/recrutamento-curriculos: %',
      array_to_string(abertas, ', ');
  END IF;
END
$migration$;
