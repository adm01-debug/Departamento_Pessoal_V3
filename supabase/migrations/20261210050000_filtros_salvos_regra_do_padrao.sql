-- Etapa 237 — public.saved_filters recebe as garantias que a versao que rodou
-- deixou de fora, e a regra do filtro padrao volta a existir.
--
-- O DEFEITO, medido no canonico `frjbfeamybqsejlvmqbl` em 09/12/2026.
-- A tabela existe, com RLS ligada e uma policy ALL para `authenticated`
-- (`Users manage own filters`, qual e with_check = `auth.uid() = user_id`).
-- Fora isso, nao tem nada:
--   • pg_constraint sobre a tabela: 1 linha, so `saved_filters_pkey`;
--   • pg_index sobre a tabela: 1 linha, so a PK;
--   • pg_trigger (tgisinternal = false): 0;
--   • nenhuma funcao de public cita `saved_filters` no corpo (pg_proc: 0);
--   • `filters` e `is_default` sao NULLABLE;
--   • `user_id` nao tem FK para auth.users;
--   • a tabela tem 0 linhas.
-- Ou seja: a coluna `is_default` nao garante nada. Dois registros do mesmo
-- usuario e do mesmo `entity_type` podem ser padrao ao mesmo tempo, e dois
-- podem ter o mesmo `name`.
--
-- POR QUE FALTOU, com procedencia. TRES migrations criam esta mesma tabela:
--   • 20240101000000_crud_improvements.sql — tabela + `entity_versions` + view
--     `v_filter_stats` + `get_default_filter(text)` +
--     `update_saved_filters_timestamp()` + `create_entity_version(...)` + 6
--     indices + gatilho;
--   • 20241231000000_saved_filters.sql — tabela com FK para auth.users,
--     NOT NULL em `filters`/`is_default`, UNIQUE (user_id, entity_type, name),
--     4 indices, 4 policies granulares, `update_saved_filters_updated_at()` e
--     `ensure_single_default_filter()` com gatilho;
--   • 20260306004825_da5427d3-….sql:54-67 — tabela SEM FK, SEM UNIQUE, SEM
--     NOT NULL nessas duas colunas, SEM indice e SEM gatilho, mais a policy
--     unica `Users manage own filters`.
-- O que vive no canonico e, objeto por objeto, a TERCEIRA. Das outras duas nao
-- restou um unico objeto alem da tabela: as 5 funcoes, a view, `entity_versions`,
-- os 10 indices e os 2 gatilhos nao existem (pg_proc / pg_class / pg_trigger:
-- 0 para cada). Elas constam do ledger, mas por REPARO: a 20240101000000 e a
-- 20241231000000 estao entre as 591 versoes que
-- 20261014170000_ledger_repair.sql (linhas 30-31) marcou como aplicadas —
-- "equivalente a `supabase migration repair --status applied`", diz o proprio
-- cabecalho. O corpo das duas nunca rodou.
--
-- E a 20260306004825 anota, na linha 54, para quem a tabela servia:
-- "Tabela saved_filters (usada em useSavedFilters.ts)". Esse hook foi escrito
-- (4b4e63d30, 166 linhas, com react-query e as 4 operacoes), degradado depois
-- para um esboco de localStorage de 31 linhas, e apagado por 784098567
-- ("Refactor project structure"); o dropdown que o consumia
-- (src/components/SavedFiltersDropdown.tsx, 223 linhas, 257f84a54) foi apagado
-- no mesmo commit. Sobrou o servico `savedFiltersService`
-- (src/services/tabelas/adminService.ts:52-73), que nenhuma tela chama.
-- Esta etapa devolve a regra ao banco; a PR devolve o hook e o dropdown.
--
-- O QUE NAO ENTRA AQUI, e por que. As orfas vizinhas tem sucessor vivo medido:
--   • `entity_versions` + `create_entity_version` + historico de entidade →
--     `public.audit_log_unified` (33.549 linhas em 09/12/2026, com
--     entity/entity_id/action/payload/user_id/occurred_at) alimentada por 121
--     gatilhos de auditoria vivos, mais `public.audit_log` (1.260 linhas) com
--     `prevent_audit_log_modification` e `mask_sensitive_audit_data` ativos.
--     Recriar seria um segundo subsistema de historico.
--   • `update_saved_filters_timestamp()` e `update_saved_filters_updated_at()`
--     → `public.update_updated_at_column()`, que ja vive e e o padrao do repo
--     (2025122813133907_create_adicionais.sql e irmas). Este arquivo reusa, em
--     vez de criar a sexta funcao de toque.
--   • `v_filter_stats` → relatorio administrativo sem consumidor; fica nos
--     proximos passos, nao neste diff.
--
-- NOMES. O gatilho e a funcao abaixo repetem os nomes da 20241231000000
-- (`ensure_single_default_filter`, `trigger_single_default_filter`) de
-- proposito: e a mesma regra que aquele agente escreveu, e repetir o nome
-- evita que a cadeia passe a ter duas implementacoes da mesma ideia. O que foi
-- acrescentado ao original: `SET search_path` (exigencia da
-- 20260807000000_p0_006), `SECURITY INVOKER` explicito e o indice unico
-- parcial, porque gatilho sozinho nao segura escrita que nao passe por ele.
--
-- Rollback (este repo nao usa supabase/rollbacks):
--   DROP TRIGGER trigger_single_default_filter ON public.saved_filters;
--   DROP TRIGGER trigger_saved_filters_updated_at ON public.saved_filters;
--   DROP FUNCTION public.ensure_single_default_filter();
--   DROP INDEX public.ux_saved_filters_um_padrao_por_entidade;
--   DROP INDEX public.idx_saved_filters_user_entity;
--   ALTER TABLE public.saved_filters DROP CONSTRAINT unique_filter_name_per_user_entity;
--   ALTER TABLE public.saved_filters DROP CONSTRAINT saved_filters_user_id_fkey;
--   ALTER TABLE public.saved_filters ALTER COLUMN filters DROP NOT NULL;
--   ALTER TABLE public.saved_filters ALTER COLUMN is_default DROP NOT NULL;
--   GRANT SELECT ON public.saved_filters TO anon;  -- so se o dono quiser o excedente de volta
-- Nenhum dado de usuario e tocado: a tabela tem 0 linhas.

-- 1) as garantias de coluna que a versao fraca deixou de fora ---------------
-- Seguro porque a tabela esta vazia; o COALESCE protege o caso de a etapa ser
-- reaplicada depois de a tela ja ter gravado linha com nulo.
UPDATE public.saved_filters SET filters = '{}'::jsonb WHERE filters IS NULL;
UPDATE public.saved_filters SET is_default = false WHERE is_default IS NULL;

ALTER TABLE public.saved_filters ALTER COLUMN filters SET NOT NULL;
ALTER TABLE public.saved_filters ALTER COLUMN is_default SET NOT NULL;

-- FK que a 20241231000000 declarava: sem ela, filtro de usuario excluido fica
-- para sempre.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.saved_filters'::regclass
       AND conname = 'saved_filters_user_id_fkey'
  ) THEN
    ALTER TABLE public.saved_filters
      ADD CONSTRAINT saved_filters_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Nome unico por usuario e entidade: e o que permite a tela dizer "esse nome
-- ja existe" em vez de criar dois filtros iguais.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.saved_filters'::regclass
       AND conname = 'unique_filter_name_per_user_entity'
  ) THEN
    ALTER TABLE public.saved_filters
      ADD CONSTRAINT unique_filter_name_per_user_entity
      UNIQUE (user_id, entity_type, name);
  END IF;
END $$;

-- 2) updated_at -------------------------------------------------------------
DROP TRIGGER IF EXISTS trigger_saved_filters_updated_at ON public.saved_filters;
CREATE TRIGGER trigger_saved_filters_updated_at
  BEFORE UPDATE ON public.saved_filters
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 3) a regra: um padrao por (user_id, entity_type) --------------------------
CREATE OR REPLACE FUNCTION public.ensure_single_default_filter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  -- SECURITY INVOKER de proposito: o UPDATE abaixo passa pela policy
  -- `Users manage own filters`, entao esta funcao nunca derruba o padrao de
  -- outro usuario. DEFINER daria esse poder de graca.
  UPDATE public.saved_filters
     SET is_default = false
   WHERE user_id = NEW.user_id
     AND entity_type = NEW.entity_type
     AND is_default IS TRUE
     AND id <> NEW.id;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.ensure_single_default_filter() IS
  'Etapa 237: no maximo um saved_filters.is_default por (user_id, entity_type). Mesma regra escrita em 20241231000000, que nunca chegou a produção; aqui com search_path fixado.';

DROP TRIGGER IF EXISTS trigger_single_default_filter ON public.saved_filters;
CREATE TRIGGER trigger_single_default_filter
  BEFORE INSERT OR UPDATE OF is_default, entity_type ON public.saved_filters
  FOR EACH ROW
  WHEN (NEW.is_default IS TRUE)
  EXECUTE FUNCTION public.ensure_single_default_filter();

-- Garantia dura, para escrita que nao passe pelo gatilho (service_role, SQL
-- direto, carga em lote).
CREATE UNIQUE INDEX IF NOT EXISTS ux_saved_filters_um_padrao_por_entidade
  ON public.saved_filters (user_id, entity_type)
  WHERE is_default IS TRUE;

-- Indice do caminho que a tela usa (user_id + entity_type), nome da
-- 20241231000000.
CREATE INDEX IF NOT EXISTS idx_saved_filters_user_entity
  ON public.saved_filters (user_id, entity_type);

COMMENT ON COLUMN public.saved_filters.is_default IS
  'Filtro aplicado ao abrir a tela. No maximo um por (user_id, entity_type): trigger_single_default_filter + ux_saved_filters_um_padrao_por_entidade (etapa 237).';

-- 4) as duas funcoes de toque duplicadas, se o replay as tiver criado -------
-- Nenhuma das duas existe no canonico (pg_proc: 0 para as duas, medido em
-- 09/12/2026) — mas o replay da cadeia cria as duas, cada uma usada por um
-- unico gatilho em saved_filters, que o passo 2 acabou de substituir pelo
-- padrao do repo. Sem isto, o banco reconstruido fica com duas funcoes
-- penduradas que a producao nao tem, e e exatamente esse tipo de diferenca que
-- faz `supabase db reset` deixar de ser prova. A guarda de dependencia e a
-- mesma do espelho de remocoes do Gifts: se alguem tiver prendido um gatilho
-- nelas, nao removemos e avisamos — perder regra de negocio por limpeza seria
-- pior que a duplicata. O corpo das duas segue no git (20240101000000:40 e
-- 20241231000000:70).
DO $$
DECLARE
  alvo text;
  reg record;
  dependentes int;
BEGIN
  FOREACH alvo IN ARRAY ARRAY['update_saved_filters_timestamp', 'update_saved_filters_updated_at'] LOOP
    FOR reg IN
      SELECT p.oid, p.oid::regprocedure::text AS assinatura
        FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace
         AND p.proname = alvo
    LOOP
      SELECT count(*) INTO dependentes FROM pg_trigger t WHERE t.tgfoid = reg.oid AND NOT t.tgisinternal;
      IF dependentes > 0 THEN
        RAISE WARNING 'etapa 237: % tem % gatilho(s) e NAO foi removida', reg.assinatura, dependentes;
      ELSE
        EXECUTE format('DROP FUNCTION %s', reg.assinatura);
        RAISE NOTICE 'etapa 237: removida % (duplicata de update_updated_at_column, sem gatilho)', reg.assinatura;
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- 5) excedente de privilegio ------------------------------------------------
-- has_table_privilege('anon','public.saved_filters','SELECT') era TRUE. Nao e
-- vazamento (a policy e so para `authenticated`, entao `anon` le zero linha),
-- mas e privilegio sem policy correspondente — o mesmo excedente que a
-- 20261124150000 ja revogou em outras tabelas.
REVOKE ALL ON public.saved_filters FROM anon;
