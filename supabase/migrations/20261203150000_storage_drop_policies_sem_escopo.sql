-- Etapa 009 do QA (docs/qa/04-PLANO.md): derruba as policies SEM escopo de
-- empresa dos cofres `documentos-colaboradores` e `afastamentos`.
--
-- Por que existe: policy PERMISSIVE se soma por OU. As policies escopadas de
-- `20261117193000_storage_documentos_tenant_scope.sql` foram criadas com NOME
-- NOVO (`docs_colab_*`, `afastamentos_*`), e os DROP dessa migration so citam
-- os nomes novos. As antigas sem escopo (`Auth users view
-- documentos-colaboradores` e `Autenticados podem ver arquivos de
-- afastamento`) ficaram vivas em producao e tornavam o escopo por empresa
-- INERTE: bastava a antiga ser verdadeira para o acesso passar.
--
-- Estado conferido no canonico em 03/12/2026 pelo workflow
-- canonical-sql-diag.yml (runs 47225205995, 47226008867, 47226764947 e
-- 47229304961): as 41 policies de storage.objects foram lidas ao vivo e os
-- dois nomes antigos NAO aparecem. A migration sai assim mesmo porque:
--   (a) e a fonte declarada do estado e precisa descreve-lo;
--   (b) se algum ambiente (preview, restore de backup) ainda tiver o nome
--       antigo, ele cai aqui em vez de sobreviver calado;
--   (c) o bloco fail-closed reprova o lote se sobrar policy sem escopo.
-- Ver docs/auditoria/STORAGE_POLICIES_CANONICO_2026-12-03.md.
--
-- Recriacao das duas antigas, para rollback (texto exato do repositorio):
--   CREATE POLICY "Auth users view documentos-colaboradores"
--     ON storage.objects FOR SELECT TO authenticated
--     USING (bucket_id = 'documentos-colaboradores');
--     (supabase/migrations/20260712214124_67343278-b8c1-4404-988f-4eb9e39d2fe7.sql:75)
--   CREATE POLICY "Autenticados podem ver arquivos de afastamento"
--     ON storage.objects FOR SELECT TO authenticated
--     USING (bucket_id = 'afastamentos');
--     (supabase/migrations/20260619150830_34f9cfef-7240-434f-82f0-08c6759a322d.sql:3)
--
--   CREATE POLICY "Auth users upload documentos-colaboradores"
--     ON storage.objects FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'documentos-colaboradores');
--     (supabase/migrations/20260712214124_67343278-b8c1-4404-988f-4eb9e39d2fe7.sql:69)
--   CREATE POLICY "Auth users delete documentos-colaboradores"
--     ON storage.objects FOR DELETE TO authenticated
--     USING (bucket_id = 'documentos-colaboradores');
--     (supabase/migrations/20260712214124_67343278-b8c1-4404-988f-4eb9e39d2fe7.sql:63)
--   CREATE POLICY "Auth users upload afastamentos"
--     ON storage.objects FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'afastamentos');
--     (supabase/migrations/20260712214124_67343278-b8c1-4404-988f-4eb9e39d2fe7.sql:56)
--   CREATE POLICY "afastamentos_delete_rh_admin"
--     ON storage.objects FOR DELETE TO authenticated
--     USING (bucket_id = 'afastamentos'
--            AND auth.uid() IN (SELECT user_id FROM user_roles
--                                WHERE role = ANY (ARRAY['admin','rh']::app_role[])));
--     (supabase/migrations/20260719150000_storage_bucket_security_hardening.sql:30)
--
-- Lista completa (medida em 09/12/2026, EX-66): o replay de TODAS as
-- migrations do repositorio num Postgres virgem deixa SEIS policies sem
-- escopo de empresa nos dois cofres -- as duas do texto original mais as
-- quatro acima. Sem as quatro, a propria pos-condicao deste bloco reprovava o
-- replay com "etapa 009: 4 policy(ies) ... sem escopo de empresa": o
-- repositorio nao conseguia reconstruir o proprio banco.
--
-- Estado-alvo, lido ao vivo no canonico em 09/12/2026 (pg_policies de
-- storage.objects): os dois cofres tem EXATAMENTE seis policies, todas
-- escopadas -- `docs_colab_select_authenticated`,
-- `docs_colab_insert_authenticated`, `docs_colab_delete_rh_admin`,
-- `afastamentos_select_authenticated`, `afastamentos_insert_authenticated`,
-- `afastamentos_update_authenticated`. Nenhum dos seis nomes antigos aparece
-- lá, e nao existe DELETE em `afastamentos` no canonico -- por isso
-- `afastamentos_delete_rh_admin` (que restringe por papel, nunca por empresa:
-- um RH da empresa A apagava arquivo da empresa B) sai da lista e nao e
-- recriado.
--
-- Nao toca: bucket `documentos` (as tres policies sem escopo foram recriadas
-- COM escopo sob o MESMO nome pela 20261117193000 e ja nao existem) nem as
-- duas `TO service_role` (`relatorios_service_role_all`,
-- `backups_service_role_all`).
--
-- Idempotente. Se o nome antigo nao existir, o DROP e no-op; a reprovacao
-- e pelo estado final, nao pela existencia previa.

-- Fail-closed: derruba por nome, reprova se o nome sobreviver e reprova se
-- algum predicado dos dois buckets ficar sem escopo de empresa. O role de
-- leitura do CI (ci_auditor) nao tem USAGE em `storage`, entao o filtro de
-- bucket e por texto do predicado, nao por storage.buckets.
DO $migration$
DECLARE
  abertas text[] := ARRAY[
    'Auth users view documentos-colaboradores',
    'Autenticados podem ver arquivos de afastamento',
    -- Medidas de 09/12/2026 (ver bloco "Lista completa" no cabecalho): as
    -- quatro abaixo tambem citam os dois cofres SEM escopo de empresa e o
    -- repositorio nunca as derrubou. Nao existem no canonico -- o DROP e
    -- no-op lá e fecha o buraco em qualquer ambiente reconstruido.
    'Auth users upload documentos-colaboradores',
    'Auth users delete documentos-colaboradores',
    'Auth users upload afastamentos',
    'afastamentos_delete_rh_admin'
  ];
  alvo text;
  sem_escopo integer;
BEGIN
  FOREACH alvo IN ARRAY abertas LOOP
    IF EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname = alvo) THEN
      EXECUTE format('DROP POLICY %I ON storage.objects', alvo);
      RAISE NOTICE 'etapa 009: policy % derrubada', alvo;
    ELSE
      RAISE NOTICE 'etapa 009: policy % nao existe (nada a fazer)', alvo;
    END IF;
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'storage' AND tablename = 'objects'
                AND policyname = ANY (abertas)) THEN
    RAISE EXCEPTION 'etapa 009: policy sem escopo sobreviveu ao DROP';
  END IF;

  SELECT count(*) INTO sem_escopo
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND (coalesce(qual, '') LIKE '%''documentos-colaboradores''%'
          OR coalesce(qual, '') LIKE '%''documentos-colaboradores''%'
          OR coalesce(qual, '') LIKE '%''afastamentos''%'
          OR coalesce(with_check, '') LIKE '%''documentos-colaboradores''%'
          OR coalesce(with_check, '') LIKE '%''afastamentos''%')
     AND coalesce(qual, with_check) NOT LIKE '%storage_path_empresa_id%'
     AND coalesce(qual, with_check) NOT LIKE '%user_belongs_to_empresa%';

  IF sem_escopo > 0 THEN
    RAISE EXCEPTION 'etapa 009: % policy(ies) de documentos-colaboradores/afastamentos sem escopo de empresa', sem_escopo;
  END IF;
END
$migration$;

-- Reafirma (idempotente) as policies escopadas dos dois buckets, no texto de
-- `20261117193000`, para um ambiente que nao as tenha.

-- ─── documentos-colaboradores ────────────────────────────────────────────────
-- audit-migration-style: allow-silent-drop policy inexistente no canonico (conferido: 0 policies no bucket); DROP e so para reaplicacao
DROP POLICY IF EXISTS "docs_colab_select_authenticated" ON storage.objects;
CREATE POLICY "docs_colab_select_authenticated"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos-colaboradores'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

-- audit-migration-style: allow-silent-drop policy inexistente no canonico (conferido: 0 policies no bucket); DROP e so para reaplicacao
DROP POLICY IF EXISTS "docs_colab_insert_authenticated" ON storage.objects;
CREATE POLICY "docs_colab_insert_authenticated"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documentos-colaboradores'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

-- ─── afastamentos ─────────────────────────────────────────────────────────────
-- Bucket de atestado/pericia: o conteudo e dado de saude, entao o isolamento
-- por empresa aqui nao e conveniencia, e requisito.
-- audit-migration-style: allow-silent-drop policy inexistente no canonico (conferido: 0 policies no bucket); DROP e so para reaplicacao
DROP POLICY IF EXISTS "afastamentos_select_authenticated" ON storage.objects;
CREATE POLICY "afastamentos_select_authenticated"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'afastamentos'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

-- audit-migration-style: allow-silent-drop policy inexistente no canonico (conferido: 0 policies no bucket); DROP e so para reaplicacao
DROP POLICY IF EXISTS "afastamentos_insert_authenticated" ON storage.objects;
CREATE POLICY "afastamentos_insert_authenticated"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'afastamentos'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

-- audit-migration-style: allow-silent-drop policy inexistente no canonico (conferido: 0 policies no bucket); DROP e so para reaplicacao
DROP POLICY IF EXISTS "afastamentos_update_authenticated" ON storage.objects;
CREATE POLICY "afastamentos_update_authenticated"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'afastamentos'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  )
  WITH CHECK (
    bucket_id = 'afastamentos'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );
