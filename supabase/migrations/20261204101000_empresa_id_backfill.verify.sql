-- Verificacao da etapa 148: nenhuma linha derivavel ficou orfa.
-- As tabelas sem derivacao (rubricas_folha, times, departamentos) NAO entram
-- aqui: elas estao registradas no QA-148 aguardando decisao do dono.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml): o sidecar roda
-- com `psql -At`, SEM -q, e o gate reprova se QUALQUER linha nao vazia for
-- diferente de `ok` E tambem se a saida for VAZIA. Um bloco DO/PL-pgSQL imprime
-- o rotulo de comando `DO` no stdout, o que por si so reprova o deploy; por isso
-- este arquivo e so SELECT e comentario, sem bloco DO e sem meta-comando de psql.
--
-- Cada asercao do bloco original virou UM SELECT agregado que devolve SEMPRE
-- exatamente uma linha e uma coluna: `ok` quando passa, a mensagem do autor
-- original quando falha. As 2 asercoes do bloco DO original estao as duas aqui,
-- com o mesmo texto de falha; nenhuma foi afrouxada nem removida.

-- 1. Nenhum afastamento derivavel (tem colaborador com empresa_id) ficou com
--    empresa_id NULL.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE format('VERIFY_148: %s afastamento(s) derivavel(is) continuam sem empresa_id',
                     count(*))
       END
  FROM public.afastamentos a
 WHERE a.empresa_id IS NULL
   AND EXISTS (SELECT 1 FROM public.colaboradores c
                WHERE c.id = a.colaborador_id AND c.empresa_id IS NOT NULL);

-- 2. O log nao pode existir sem o dado ter sido aplicado.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE format('VERIFY_148: %s linha(s) do log divergem do dado aplicado', count(*))
       END
  FROM public.qa148_backfill_log l
  JOIN public.afastamentos a ON a.id = l.registro_id
 WHERE l.tabela = 'afastamentos' AND a.empresa_id IS DISTINCT FROM l.empresa_id_novo;

-- VERIFY_148 ok.
SELECT 'ok';
