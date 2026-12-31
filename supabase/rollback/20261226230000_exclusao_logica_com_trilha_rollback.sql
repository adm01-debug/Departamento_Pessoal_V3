-- Desfaz 20261226230000_exclusao_logica_com_trilha.sql: o DELETE volta a apagar de verdade, como
-- era antes, e o cofre volta a aceitar exclusao de arquivo pelo usuario.
--
-- O QUE PERDE: a trilha de exclusao (registros_excluidos), a tela "Registros excluidos", a volta
-- de um registro excluido, a trava de exclusao em massa e a trava de TRUNCATE. A partir daqui,
-- excluir e definitivo outra vez.
--
-- O QUE NAO TOCA: A TABELA registros_excluidos FICA, COM TUDO O QUE JA FOI GRAVADO. Nenhuma linha
-- e apagada. Ela so deixa de receber exclusoes novas. Quem restaurar algum registro antes deste
-- desfazer nao perde nada.
--
-- OS GATILHOS zz_exclusao_logica* SAEM DE TODAS AS TABELAS: o bloco abaixo os remove em qualquer
-- tabela de public que ainda os tenha (eram ~300), sem precisar listar uma a uma.
-- AS 7 POLICIES DE DELETE DO COFRE VOLTAM IGUAIS AS DE PRODUCAO (lidas do banco em 30/12/2026).
-- As 2 que a migration preservou (pol_avatars_delete_owner e training_images_delete_admin) nao
-- sao tocadas: continuam como estao.

DO $r$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.oid::regclass AS rel
             FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND g.tgname LIKE 'zz_exclusao_logica%' AND NOT g.tgisinternal
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica ON %s', t.rel);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica_inicio ON %s', t.rel);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica_uma_por_vez ON %s', t.rel);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica_sem_truncate ON %s', t.rel);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica_barrada ON %s', t.rel);
  END LOOP;
END $r$;

-- Os dois gatilhos da propria trilha saem ANTES da funcao: o DROP FUNCTION falha com
-- "cannot drop function ... because other objects depend on it" enquanto eles existirem.
DROP TRIGGER IF EXISTS registros_excluidos_sem_truncate ON public.registros_excluidos;
DROP TRIGGER IF EXISTS registros_excluidos_imutavel ON public.registros_excluidos;

DROP FUNCTION IF EXISTS public.restaurar_registro_excluido(bigint);
DROP FUNCTION IF EXISTS public.listar_registros_excluidos(uuid, text, bigint, integer);
DROP FUNCTION IF EXISTS public.aplicar_trilha_exclusao();
DROP FUNCTION IF EXISTS public.barrar_exclusao_cadastro_principal();
DROP FUNCTION IF EXISTS public.barrar_truncate();
DROP FUNCTION IF EXISTS public.barrar_exclusao_em_massa();
DROP FUNCTION IF EXISTS public.arquivar_registro_excluido();
DROP FUNCTION IF EXISTS public.registros_excluidos_imutavel();

-- Cofre: volta a exclusao de arquivo que a migration retirou (definicoes lidas de producao).
DO $s$
BEGIN
  IF to_regclass('storage.objects') IS NULL THEN RETURN; END IF;
  DROP POLICY IF EXISTS assinaturas_delete_gestor ON storage.objects;
  CREATE POLICY assinaturas_delete_gestor ON storage.objects FOR DELETE TO authenticated
    USING ((bucket_id = 'assinaturas'::text) AND user_can_manage_tenant_storage(auth.uid(), storage_path_empresa_id(name)));
  DROP POLICY IF EXISTS contratacao_delete_gestor ON storage.objects;
  CREATE POLICY contratacao_delete_gestor ON storage.objects FOR DELETE TO authenticated
    USING ((bucket_id = 'contratacao'::text) AND user_can_manage_tenant_storage(auth.uid(), storage_path_empresa_id(name)));
  DROP POLICY IF EXISTS curriculos_delete_empresa ON storage.objects;
  CREATE POLICY curriculos_delete_empresa ON storage.objects FOR DELETE TO authenticated
    USING ((bucket_id = 'recrutamento-curriculos'::text) AND user_can_manage_tenant_storage(auth.uid(), storage_path_empresa_id(name)));
  DROP POLICY IF EXISTS docs_colab_delete_rh_admin ON storage.objects;
  CREATE POLICY docs_colab_delete_rh_admin ON storage.objects FOR DELETE TO authenticated
    USING ((bucket_id = 'documentos-colaboradores'::text) AND pode_gerir_rh(storage_path_empresa_id(name)));
  DROP POLICY IF EXISTS documentos_delete_rh_admin ON storage.objects;
  CREATE POLICY documentos_delete_rh_admin ON storage.objects FOR DELETE TO authenticated
    USING ((bucket_id = 'documentos'::text) AND pode_gerir_rh(storage_path_empresa_id(name)));
  DROP POLICY IF EXISTS tenant_delete_comprovantes_despesas ON storage.objects;
  CREATE POLICY tenant_delete_comprovantes_despesas ON storage.objects FOR DELETE TO authenticated
    USING ((bucket_id = 'comprovantes-despesas'::text) AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))
           AND ((owner = auth.uid()) OR user_can_manage_tenant_storage(auth.uid(), storage_path_empresa_id(name))));
  DROP POLICY IF EXISTS tenant_delete_contabilidade_anexos ON storage.objects;
  CREATE POLICY tenant_delete_contabilidade_anexos ON storage.objects FOR DELETE TO authenticated
    USING ((bucket_id = 'contabilidade-anexos'::text) AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))
           AND ((owner = auth.uid()) OR user_can_manage_tenant_storage(auth.uid(), storage_path_empresa_id(name))));
END $s$;
