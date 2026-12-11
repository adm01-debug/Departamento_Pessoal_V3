-- ok so se esocial_eventos.tipo_evento tiver o CHECK de formato (S-NNNN). QA-036.
--
-- CONTRATO DE SAIDA (.github/workflows/canonical-migrations.yml, steps de dry-run,
-- apply e verify): o gate aplica `grep -vx 'ok'` sobre a saida do sidecar -- QUALQUER
-- linha nao-vazia diferente do literal `ok` reprova o lote inteiro, e saida vazia
-- tambem reprova. Logo: UM statement de assercao, UMA coluna, UMA linha.
-- A versao anterior tinha dois defeitos de contrato:
--   (a) o primeiro SELECT listava as linhas fora do formato (`tipo_evento|N`), que o
--       proprio comentario dizia NAO bloquear -- mas cada linha reprovava o lote;
--   (b) o SELECT de assercao trazia a coluna de rotulo, emitindo
--       `esocial_eventos_check_tipo|ok` em vez do literal `ok`.
-- O diagnostico nao desapareceu: virou RAISE NOTICE, que sai no log do job e nao
-- entra na saida capturada por `\o` (o command tag `DO` e filtrado pelo gate desde
-- a PR #1380).
DO $diag$
DECLARE
  r record;
  total bigint := 0;
BEGIN
  FOR r IN
    SELECT tipo_evento, count(*) AS linhas
      FROM public.esocial_eventos
     WHERE tipo_evento !~ '^S-[0-9]{4}$'
     GROUP BY tipo_evento
     ORDER BY linhas DESC
     LIMIT 20
  LOOP
    total := total + r.linhas;
    RAISE NOTICE 'QA-036: tipo_evento fora do formato S-NNNN: % (% linha(s)) — limpeza com o dono, nao bloqueia', r.tipo_evento, r.linhas;
  END LOOP;
  IF total = 0 THEN
    RAISE NOTICE 'QA-036: nenhuma linha de public.esocial_eventos fora do formato S-NNNN';
  END IF;
END
$diag$;

SELECT CASE
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.esocial_eventos'::regclass
              AND conname = 'esocial_eventos_tipo_evento_formato'
         ) THEN 'FALHOU: constraint esocial_eventos_tipo_evento_formato ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.esocial_eventos'::regclass
              AND conname = 'esocial_eventos_tipo_evento_formato'
              AND pg_get_constraintdef(oid) LIKE '%S-[0-9]{4}%'
         ) THEN 'FALHOU: constraint sem a regra de formato S-NNNN'
         ELSE 'ok'
       END;
