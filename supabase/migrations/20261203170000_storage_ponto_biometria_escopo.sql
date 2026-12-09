-- Etapa 012 do QA (docs/qa/04-PLANO.md): a foto do ponto entra e sai pelo
-- escopo da empresa.
--
-- Tres defeitos no mesmo ponto (policies de `20260712214124`):
--   (a) "Colab ver próprias fotos ponto" exige `(storage.foldername(name))[1] =
--       auth.uid()`, mas o app grava `{empresa_id}/{colaborador_id}/...`
--       (PontoClockRegister.tsx e processar-ponto-offline). O colaborador nunca
--       via a propria foto — e a convencao `{empresa_id}/...` e a do resto do
--       sistema, nao `{auth.uid()}/...`.
--   (b) "Colab upload fotos ponto" aceita QUALQUER path para qualquer logado:
--       da para gravar em `{outra_empresa}/...`.
--   (c) "Gestores ver fotos ponto empresa" so olha o PAPEL, que neste sistema e
--       global (public.user_roles nao tem empresa_id): admin/gestor de uma
--       empresa abre foto de qualquer outra.
--
-- O que muda: as tres policies passam a usar
-- `public.storage_path_empresa_id(name)` + `public.user_belongs_to_empresa`,
-- e a leitura do gestor exige `public.pode_gerir_rh(empresa_id)`. A leitura do
-- proprio colaborador passa a aceitar o `colaborador_id` no segundo segmento,
-- que e o id que o app grava.
--
-- Idempotente. Bloco fail-closed: reprova se os nomes antigos sobreviverem ou se
-- alguma policy do bucket ficar sem escopo de empresa.
-- Nao apaga nenhum objeto; fotos antigas em path fora do padrao continuam no
-- bucket e passam a ser legiveis pelo gestor porque a policy casa pelo
-- primeiro segmento (empresa), que o app ja gravava.

DO $migration$
DECLARE
  antigas text[] := ARRAY[
    'Colab upload fotos ponto',
    'Colab ver próprias fotos ponto',
    'Gestores ver fotos ponto empresa',
    -- Medidas em 09/12/2026 (EX-66): o replay de todas as migrations do
    -- repositorio num Postgres virgem deixa estas tres vivas no mesmo cofre,
    -- criadas pela 20260513191020 e nunca derrubadas. Sem elas na lista, a
    -- pos-condicao abaixo reprovava o replay com "etapa 012: 3 policy(ies)
    -- de ponto-biometria sem escopo de empresa". Nenhuma existe no canonico
    -- (pg_policies lido ao vivo em 09/12/2026: o cofre tem exatamente
    -- `pol_ponto_biometria_insert_tenant`, `ponto_biometria_insert_empresa` e
    -- `ponto_biometria_select_proprio_ou_empresa`), entao o DROP e no-op lá.
    --
    -- Rollback (texto exato da 20260513191020, linhas 8-25):
    --   "Colaboradores podem dar upload de sua própria biometria"
    --     INSERT TO authenticated WITH CHECK (bucket_id = 'ponto-biometria'
    --       AND (storage.foldername(name))[1] = auth.uid()::text)
    --   "Colaboradores podem ver sua própria biometria"
    --     SELECT TO authenticated USING (mesmo predicado)
    --   "Gestores podem ver todas as biometrias"
    --     SELECT TO authenticated USING (bucket_id = 'ponto-biometria'
    --       AND (SELECT has_role(auth.uid(),'admin') OR has_role(auth.uid(),'gestor')))
    -- As tres escopam por usuario ou por papel, nunca por empresa: um gestor
    -- da empresa A via a biometria da empresa B.
    'Colaboradores podem dar upload de sua própria biometria',
    'Colaboradores podem ver sua própria biometria',
    'Gestores podem ver todas as biometrias'
  ];
  alvo text;
  sem_escopo integer;
BEGIN
  FOREACH alvo IN ARRAY antigas LOOP
    IF EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname = alvo) THEN
      EXECUTE format('DROP POLICY %I ON storage.objects', alvo);
    END IF;
  END LOOP;

  -- Reaplicacao: as tres novas nascem fora do laco para o CREATE ficar visivel
  -- ao auditor de estilo; o DROP abaixo so roda se o nome ja existir.
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'storage' AND tablename = 'objects'
                AND policyname = 'ponto_biometria_insert_empresa') THEN
    EXECUTE 'DROP POLICY "ponto_biometria_insert_empresa" ON storage.objects';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'storage' AND tablename = 'objects'
                AND policyname = 'ponto_biometria_select_proprio_ou_empresa') THEN
    EXECUTE 'DROP POLICY "ponto_biometria_select_proprio_ou_empresa" ON storage.objects';
  END IF;
END
$migration$;

CREATE POLICY "ponto_biometria_insert_empresa"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'ponto-biometria'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
  );

CREATE POLICY "ponto_biometria_select_proprio_ou_empresa"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'ponto-biometria'
    AND public.user_belongs_to_empresa(auth.uid(), public.storage_path_empresa_id(name))
    AND (
      -- gestor da empresa ve todas as fotos dela
      public.pode_gerir_rh(public.storage_path_empresa_id(name))
      -- o colaborador ve a propria: segundo segmento e o id do colaborador
      OR EXISTS (
        SELECT 1 FROM public.colaboradores c
         WHERE c.id::text = (storage.foldername(storage.objects.name))[2]
           AND c.user_id = auth.uid()
      )
    )
  );

-- Fail-closed: nenhuma policy do bucket pode ficar sem predicado de empresa.
DO $migration$
DECLARE
  sem_escopo integer;
BEGIN
  SELECT count(*) INTO sem_escopo
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND (coalesce(qual, '') LIKE '%''ponto-biometria''%'
          OR coalesce(with_check, '') LIKE '%''ponto-biometria''%')
     AND coalesce(qual, with_check) NOT LIKE '%storage_path_empresa_id%';

  IF sem_escopo > 0 THEN
    RAISE EXCEPTION 'etapa 012: % policy(ies) de ponto-biometria sem escopo de empresa', sem_escopo;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'storage' AND tablename = 'objects'
                AND policyname IN ('Colab upload fotos ponto',
                                   'Colab ver próprias fotos ponto',
                                   'Gestores ver fotos ponto empresa',
                                   'Colaboradores podem dar upload de sua própria biometria',
                                   'Colaboradores podem ver sua própria biometria',
                                   'Gestores podem ver todas as biometrias')) THEN
    RAISE EXCEPTION 'etapa 012: policy antiga de ponto-biometria sobreviveu';
  END IF;
END
$migration$;
