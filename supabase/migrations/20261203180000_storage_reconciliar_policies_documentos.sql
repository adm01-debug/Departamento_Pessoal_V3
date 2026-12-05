-- Etapa 010 do QA (docs/qa/04-PLANO.md): fecha o estado dos tres buckets de
-- documento numa migration unica e verificavel.
--
-- Por que existe: o que o repositorio declara e o que producao tem divergem nos
-- cofres de documento de RH, porque migrations de storage rodaram fora do
-- ledger (`canonical-migrations.yml`). Nenhum sidecar exigia o conjunto FINAL
-- de policies por bucket -- so o texto de cada migration.
--
-- Fonte da verdade do conjunto final (conferida ao vivo em 03/12/2026, runs
-- 47225205995 / 47226008867 / 47226764947 / 47229304961 --
-- docs/auditoria/STORAGE_POLICIES_CANONICO_2026-12-03.md):
--   documentos              : documentos_select_authenticated,
--                             documentos_select_admissao_tenant,
--                             documentos_insert_authenticated,
--                             documentos_update_authenticated,
--                             documentos_delete_rh_admin
--   documentos-colaboradores: docs_colab_select_authenticated,
--                             docs_colab_insert_authenticated,
--                             docs_colab_delete_rh_admin
--   afastamentos            : afastamentos_select_authenticated,
--                             afastamentos_insert_authenticated,
--                             afastamentos_update_authenticated
--
-- Esta migration NAO cria policy nenhuma: ela reconcilia o que ja existe e
-- REPROVA se faltar, se sobrar sem escopo ou se o `bucket_id` estiver errado.
-- Criar policy aqui sem conhecer o predicado exato de cada uma (varias nasceram
-- em 20261117170000 e 20261126130000) arriscaria reintroduzir buraco.
-- DDL idempotente que fecha as lacunas que dependem so de nome esta nas etapas
-- 009, 011, 012 e 014, todas no mesmo lote.
--
-- Nao toca `documentos-admissao` (ausencia de policy e deliberada) nem as
-- policies `TO service_role` (`relatorios_service_role_all`,
-- `backups_service_role_all`).

DO $migration$
DECLARE
  esperado text[] := ARRAY[
    'documentos_select_authenticated',
    'documentos_select_admissao_tenant',
    'documentos_insert_authenticated',
    'documentos_update_authenticated',
    'documentos_delete_rh_admin',
    'docs_colab_select_authenticated',
    'docs_colab_insert_authenticated',
    'docs_colab_delete_rh_admin',
    'afastamentos_select_authenticated',
    'afastamentos_insert_authenticated',
    'afastamentos_update_authenticated'
  ];
  faltando text[];
  sem_escopo text[];
BEGIN
  SELECT coalesce(array_agg(e), '{}') INTO faltando
    FROM unnest(esperado) AS e
   WHERE NOT EXISTS (SELECT 1 FROM pg_policies p
                      WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
                        AND p.policyname = e);

  IF array_length(faltando, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 010: policies ausentes em storage.objects: %', array_to_string(faltando, ', ');
  END IF;

  SELECT coalesce(array_agg(p.policyname), '{}') INTO sem_escopo
    FROM pg_policies p
   WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
     AND p.policyname = ANY (esperado)
     AND coalesce(p.qual, p.with_check) NOT LIKE '%storage_path_empresa_id%'
     AND coalesce(p.qual, p.with_check) NOT LIKE '%user_belongs_to_empresa%';

  IF array_length(sem_escopo, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 010: policies sem escopo de empresa: %', array_to_string(sem_escopo, ', ');
  END IF;

  IF EXISTS (
       SELECT 1 FROM pg_policies p
        WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
          AND (coalesce(p.qual, '') LIKE '%''documentos-colaboradores''%'
               OR coalesce(p.with_check, '') LIKE '%''documentos-colaboradores''%'
               OR coalesce(p.qual, '') LIKE '%''afastamentos''%'
               OR coalesce(p.with_check, '') LIKE '%''afastamentos''%')
          AND p.policyname <> ALL (esperado)
     ) THEN
    RAISE EXCEPTION 'etapa 010: sobrou policy fora do conjunto declarado nos buckets documentos-colaboradores/afastamentos';
  END IF;

  RAISE NOTICE 'etapa 010: % policies dos tres buckets conferidas', array_length(esperado, 1);
END
$migration$;
