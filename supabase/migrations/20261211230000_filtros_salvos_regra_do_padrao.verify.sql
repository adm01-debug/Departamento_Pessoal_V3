-- Contrato do canonical-migrations.yml: UMA coluna, UMA linha, valor 'ok'.
--
-- Afirma o ESTADO FINAL da etapa 237, pelos sete lados:
--   (a) a funcao da regra existe, NAO e SECURITY DEFINER (se virar definer,
--       um usuario passa a poder derrubar o padrao de outro por dentro dela)
--       e tem search_path fixado;
--   (b) os dois gatilhos estao presos a public.saved_filters, o da regra antes
--       de INSERT e de UPDATE;
--   (c) o indice unico e PARCIAL de fato (indpred nao nulo): sem o predicado
--       ele proibiria dois filtros NAO padrao do mesmo usuario na mesma tela;
--   (d) as tres garantias de coluna/constraint que a versao fraca da tabela
--       deixou de fora: FK para auth.users, UNIQUE do nome e os dois NOT NULL;
--   (e) o excedente de `anon` acabou;
--   (f) `authenticated` continua com os quatro privilegios — a tela le e
--       escreve com o cliente do usuario, que fala como `authenticated`, e sem
--       GRANT o Postgres nega antes de a policy ser avaliada;
--   (g) a RLS continua ligada com policy de dono, porque a funcao da regra
--       depende dela para nao virar porta de escrita sobre linha de terceiro;
--   (h) nao sobrou funcao de toque duplicada sem gatilho, e o gatilho de
--       updated_at aponta para update_updated_at_column — e o que iguala o
--       banco reconstruido pela cadeia ao canonico.
SELECT CASE
         WHEN to_regprocedure('public.ensure_single_default_filter()') IS NULL
           THEN 'FALHOU: public.ensure_single_default_filter() ausente'
         WHEN (
           SELECT p.prosecdef FROM pg_proc p
            WHERE p.oid = to_regprocedure('public.ensure_single_default_filter()')::oid
         )
           THEN 'FALHOU: ensure_single_default_filter virou SECURITY DEFINER'
         WHEN (
           SELECT count(*) FROM pg_proc p
            WHERE p.oid = to_regprocedure('public.ensure_single_default_filter()')::oid
              AND array_to_string(coalesce(p.proconfig, ARRAY[]::text[]), ',') LIKE '%search_path%'
         ) <> 1
           THEN 'FALHOU: ensure_single_default_filter sem search_path fixado'
         WHEN (
           SELECT count(*) FROM pg_trigger t
            WHERE t.tgrelid = 'public.saved_filters'::regclass
              AND NOT t.tgisinternal
              AND t.tgname = 'trigger_single_default_filter'
              AND (t.tgtype & 2) = 2            -- BEFORE
              AND (t.tgtype & 4) = 4            -- INSERT
              AND (t.tgtype & 16) = 16          -- UPDATE
         ) <> 1
           THEN 'FALHOU: trigger_single_default_filter ausente ou nao e BEFORE INSERT OR UPDATE'
         WHEN (
           SELECT count(*) FROM pg_trigger t
            WHERE t.tgrelid = 'public.saved_filters'::regclass
              AND NOT t.tgisinternal
              AND t.tgname = 'trigger_saved_filters_updated_at'
         ) <> 1
           THEN 'FALHOU: trigger_saved_filters_updated_at ausente'
         WHEN (
           SELECT count(*) FROM pg_index ix
            JOIN pg_class i ON i.oid = ix.indexrelid
            WHERE ix.indrelid = 'public.saved_filters'::regclass
              AND i.relname = 'ux_saved_filters_um_padrao_por_entidade'
              AND ix.indisunique
              AND ix.indpred IS NOT NULL
         ) <> 1
           THEN 'FALHOU: ux_saved_filters_um_padrao_por_entidade ausente, nao unico ou nao parcial'
         WHEN (
           SELECT count(*) FROM pg_index ix
            JOIN pg_class i ON i.oid = ix.indexrelid
            WHERE ix.indrelid = 'public.saved_filters'::regclass
              AND i.relname = 'idx_saved_filters_user_entity'
         ) <> 1
           THEN 'FALHOU: idx_saved_filters_user_entity ausente'
         WHEN (
           SELECT count(*) FROM pg_constraint
            WHERE conrelid = 'public.saved_filters'::regclass
              AND conname = 'saved_filters_user_id_fkey'
              AND contype = 'f'
              AND confdeltype = 'c'             -- ON DELETE CASCADE
         ) <> 1
           THEN 'FALHOU: FK saved_filters_user_id_fkey ausente ou sem ON DELETE CASCADE'
         WHEN (
           SELECT count(*) FROM pg_constraint
            WHERE conrelid = 'public.saved_filters'::regclass
              AND conname = 'unique_filter_name_per_user_entity'
              AND contype = 'u'
         ) <> 1
           THEN 'FALHOU: UNIQUE unique_filter_name_per_user_entity ausente'
         WHEN (
           SELECT count(*) FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'saved_filters'
              AND column_name IN ('filters', 'is_default')
              AND is_nullable = 'NO'
         ) <> 2
           THEN 'FALHOU: saved_filters.filters ou saved_filters.is_default voltou a aceitar nulo'
         WHEN (
           SELECT count(*) FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace
              AND p.proname IN ('update_saved_filters_timestamp', 'update_saved_filters_updated_at')
              AND NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgfoid = p.oid AND NOT t.tgisinternal)
         ) <> 0
           THEN 'FALHOU: funcao de toque duplicada e sem gatilho sobrou em public'
         WHEN (
           SELECT count(*) FROM pg_trigger t
            JOIN pg_proc p ON p.oid = t.tgfoid
            WHERE t.tgrelid = 'public.saved_filters'::regclass
              AND NOT t.tgisinternal
              AND t.tgname = 'trigger_saved_filters_updated_at'
              AND p.proname = 'update_updated_at_column'
         ) <> 1
           THEN 'FALHOU: trigger_saved_filters_updated_at nao aponta para update_updated_at_column'
         WHEN has_table_privilege('anon', 'public.saved_filters', 'SELECT')
           OR has_table_privilege('anon', 'public.saved_filters', 'INSERT')
           OR has_table_privilege('anon', 'public.saved_filters', 'UPDATE')
           OR has_table_privilege('anon', 'public.saved_filters', 'DELETE')
           THEN 'FALHOU: anon ainda tem privilegio em public.saved_filters'
         WHEN NOT (
           has_table_privilege('authenticated', 'public.saved_filters', 'SELECT')
           AND has_table_privilege('authenticated', 'public.saved_filters', 'INSERT')
           AND has_table_privilege('authenticated', 'public.saved_filters', 'UPDATE')
           AND has_table_privilege('authenticated', 'public.saved_filters', 'DELETE')
         )
           THEN 'FALHOU: authenticated perdeu privilegio em public.saved_filters e a tela morre com ele'
         WHEN NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.saved_filters'::regclass)
           THEN 'FALHOU: RLS desligada em public.saved_filters'
         WHEN (
           SELECT count(*) FROM pg_policies
            WHERE schemaname = 'public' AND tablename = 'saved_filters'
              AND coalesce(qual, '') LIKE '%auth.uid()%'
              AND coalesce(with_check, '') LIKE '%auth.uid()%'
         ) < 1
           THEN 'FALHOU: public.saved_filters sem policy de dono (auth.uid() nos dois lados)'
         ELSE 'ok'
       END;
