-- Etapa 029 do QA (RLS-05 / RLS-06): duas convencoes contraditorias de "quem e o
-- colaborador logado" convivem, e uma delas deixa fluxo legal inteiro inoperante.
--
-- (a) `sou_o_colaborador` e, na definicao viva (20261024000000_qa_r4_fixes.sql:596),
--     `SELECT _colaborador_id = auth.uid();` -- compara id de CADASTRO com id de
--     LOGIN. A justificativa de setembro era que `colaboradores.user_id` nao existia;
--     a coluna foi criada em outubro e existe no canonico. A versao anterior
--     (20260729151433) fazia o join correto por `user_id`.
--
-- (b) `ponto_espelhos_assinados` tem uma unica policy de SELECT,
--     `auth.uid() = colaborador_id`, sendo `colaborador_id` FK para
--     `public.colaboradores(id)`: o colaborador nao ve o proprio espelho e o RH nao
--     ve o da empresa. Nao ha policy de INSERT. A escrita real passa por RPCs
--     SECURITY DEFINER (`assinar_espelho_ponto`, `revogar_espelho_ponto`,
--     `gerar_canonical_espelho_ponto`), que ignoram RLS -- por isso o INSERT/UPDATE
--     nao precisa de policy, e `REVOKE UPDATE, DELETE` de 20261023000000 continua de
--     pe.
--
-- Correcao: a funcao aceita AS DUAS convencoes (vinculo por `user_id` OU cadastro
-- com o mesmo id do login). Nao se troca uma pela outra: a medicao que decidiria
-- entre elas depende de acesso ao banco vivo, e e justamente o vinculo por
-- `user_id` que a tela de colaboradores grava hoje (useColaboradoresMutation).
-- Aceitar as duas nao amplia acesso: as duas so valem quando o vínculo e do proprio
-- usuario logado, e o `colaborador_id` vem da linha protegida.
--
-- Policies do espelho: leitura pelo proprio colaborador OU por quem gere RH da
-- empresa da linha; insert/update/delete por quem gere RH. As RPCs continuam sendo
-- o caminho de escrita; as policies existem para o que for direto pela API e para
-- o RH enxergar o controle.
--
-- Idempotente: `CREATE OR REPLACE` da funcao e CREATE POLICY guardado.

CREATE OR REPLACE FUNCTION public.sou_o_colaborador(_colaborador_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND _colaborador_id IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.colaboradores c
       WHERE c.id = _colaborador_id
         AND (c.user_id = auth.uid() OR c.id = auth.uid())
     );
$function$;

REVOKE EXECUTE ON FUNCTION public.sou_o_colaborador(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sou_o_colaborador(uuid) TO authenticated, service_role;

-- Derruba a policy morta de SELECT do espelho (auth.uid() = colaborador_id) pelo
-- nome, com guarda em pg_policies.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'Colaboradores podem ver seus próprios espelhos'
  ];
  alvo text;
  existe boolean;
  restantes integer;
BEGIN
  FOREACH alvo IN ARRAY policies LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'ponto_espelhos_assinados'
        AND policyname = alvo
    ) INTO existe;

    IF existe THEN
      EXECUTE format('DROP POLICY %I ON public.ponto_espelhos_assinados', alvo);
    END IF;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'ponto_espelhos_assinados'
    AND policyname = ANY (policies);

  IF restantes > 0 THEN
    RAISE EXCEPTION
      'DROP da policy morta de public.ponto_espelhos_assinados nao removeu % policy(ies) -- conferir o estado vivo (pg_policies) antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

DO $migration$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                 AND tablename = 'ponto_espelhos_assinados'
                 AND policyname = 'ponto_espelhos_assinados_select') THEN
    CREATE POLICY ponto_espelhos_assinados_select ON public.ponto_espelhos_assinados
      FOR SELECT TO authenticated
      USING (
        public.sou_o_colaborador(colaborador_id)
        OR public.pode_gerir_rh(empresa_id)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                 AND tablename = 'ponto_espelhos_assinados'
                 AND policyname = 'ponto_espelhos_assinados_insert') THEN
    CREATE POLICY ponto_espelhos_assinados_insert ON public.ponto_espelhos_assinados
      FOR INSERT TO authenticated
      WITH CHECK (public.pode_gerir_rh(empresa_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                 AND tablename = 'ponto_espelhos_assinados'
                 AND policyname = 'ponto_espelhos_assinados_update') THEN
    CREATE POLICY ponto_espelhos_assinados_update ON public.ponto_espelhos_assinados
      FOR UPDATE TO authenticated
      USING (public.pode_gerir_rh(empresa_id))
      WITH CHECK (public.pode_gerir_rh(empresa_id));
  END IF;
END
$migration$;

-- UPDATE/DELETE continuam revogados da tabela (20261023000000_qa_r3_fixes.sql:45):
-- o registro de assinatura e trilha de auditoria e so a RPC o muta.
