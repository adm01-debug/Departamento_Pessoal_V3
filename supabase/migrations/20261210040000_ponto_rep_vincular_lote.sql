-- Etapa 243 (parte 2/2) — vínculo automático em lote.
--
-- A parte 1 (leitura paginada de ponto_rep_funcionarios/colaboradores) já
-- tinha sido feita. Faltava trocar o UPDATE por iteração: index.ts fazia um
-- `admin.from('ponto_rep_funcionarios').update(...)` por funcionário
-- pendente, um round-trip HTTP->PostgREST->Postgres por vínculo — acima de
-- algumas centenas de funcionários sem vínculo (relógio novo, primeira
-- carga), o ingest ficava lento o bastante para competir com o timeout do
-- coletor.
--
-- public.ponto_rep_vincular_lote recebe todos os vínculos já resolvidos por
-- vincular() (logica.ts, que continua em TS: é regra de negócio pura, sem
-- I/O) em um único array JSON e grava em UMA chamada. Preserva exatamente a
-- semântica anterior:
--   - só grava se colaborador_id ainda for NULL (mesma guarda contra
--     corrida/duplo vínculo que o `.is('colaborador_id', null)` de antes);
--   - viola ux_ponto_rep_funcionarios_colaborador_por_empresa (ambiguidade:
--     código reaproveitado) -> fica pendente, conta em `ambiguos`, não
--     aborta os demais do lote (savepoint implícito do BEGIN/EXCEPTION);
--   - qualquer outro erro propaga e aborta a função inteira, igual ao
--     `throw` do index.ts para erro != 23505.
--
-- Fail-closed: se o bloco DO não puder aplicar, a migration aborta.

BEGIN;

CREATE OR REPLACE FUNCTION public.ponto_rep_vincular_lote(_vinculos jsonb)
RETURNS TABLE (vinculados integer, ambiguos integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v RECORD;
  v_vinculados integer := 0;
  v_ambiguos   integer := 0;
BEGIN
  IF _vinculos IS NULL OR jsonb_typeof(_vinculos) <> 'array' THEN
    RAISE EXCEPTION 'vinculos deve ser um array JSON' USING ERRCODE = '22023';
  END IF;

  FOR v IN
    SELECT * FROM jsonb_to_recordset(_vinculos)
      AS x(id uuid, colaborador_id uuid, vinculo_metodo text)
  LOOP
    IF v.id IS NULL OR v.colaborador_id IS NULL OR v.vinculo_metodo IS NULL THEN
      RAISE EXCEPTION 'vinculo incompleto: id/colaborador_id/vinculo_metodo obrigatorios' USING ERRCODE = '22023';
    END IF;

    BEGIN
      UPDATE public.ponto_rep_funcionarios
         SET colaborador_id = v.colaborador_id,
             vinculo_metodo = v.vinculo_metodo,
             vinculado_em = now()
       WHERE id = v.id
         AND colaborador_id IS NULL;
      IF FOUND THEN
        v_vinculados := v_vinculados + 1;
      END IF;
    EXCEPTION WHEN unique_violation THEN
      v_ambiguos := v_ambiguos + 1;
    END;
  END LOOP;

  RETURN QUERY SELECT v_vinculados, v_ambiguos;
END;
$$;

REVOKE ALL ON FUNCTION public.ponto_rep_vincular_lote(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ponto_rep_vincular_lote(jsonb) TO service_role;

COMMENT ON FUNCTION public.ponto_rep_vincular_lote(jsonb) IS
  'Etapa 243: grava em uma chamada os vínculos funcionário-colaborador já resolvidos por vincular() (logica.ts). Substitui N updates individuais do ingest-ponto-rep por 1 round-trip. Só service_role.';

DO $etapa243$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'ponto_rep_vincular_lote'
       AND pg_get_function_identity_arguments(p.oid) = '_vinculos jsonb'
  ) THEN
    RAISE EXCEPTION 'etapa 243: ponto_rep_vincular_lote(jsonb) nao criada';
  END IF;

  IF has_function_privilege('authenticated', 'public.ponto_rep_vincular_lote(jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'etapa 243: ponto_rep_vincular_lote executavel por authenticated';
  END IF;
  IF has_function_privilege('anon', 'public.ponto_rep_vincular_lote(jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'etapa 243: ponto_rep_vincular_lote executavel por anon';
  END IF;
END;
$etapa243$;

COMMIT;
