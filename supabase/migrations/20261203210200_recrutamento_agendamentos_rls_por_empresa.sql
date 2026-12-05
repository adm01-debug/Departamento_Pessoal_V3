-- recrutamento_agendamentos: a policy `Gestores veem seus agendamentos` era SELECT aberta
-- para qualquer admin/gestor/rh de QUALQUER empresa, e nao havia policy de escrita.
--
-- As entrevistas agendadas (nome e contato do candidato, data, entrevistador) de TODAS as
-- empresas eram legiveis por qualquer admin/gestor/rh de QUALQUER empresa -- o nome da
-- policy dizia "seus agendamentos", o predicado nao filtrava nada. (policy de
-- 20260513191802).
--
-- `public.user_roles` nao tem coluna `empresa_id`: papel neste sistema e GLOBAL (a
-- decisao de papel por empresa e a etapa 030 do QA). O `.eq('empresa_id', ...)` da tela
-- nao e autorizacao, e so filtro de exibicao -- o gateway repassa o JWT do usuario e a
-- RLS e a unica barreira.
--
-- Correcao no par adotado pelo projeto: leitura por vinculo com a empresa --
-- get_user_empresas(auth.uid()); escrita por quem gere RH naquela empresa --
-- pode_gerir_rh(empresa_id).
--
-- Estado do catalogo conferido em 03/12/2026 pelo canonical-sql-diag.yml: exatamente a
-- policy listada abaixo, cmd = SELECT, roles = {public}.
--
-- Idempotente: derruba a policy aberta e recria as quatro por verbo.

ALTER TABLE public.recrutamento_agendamentos ENABLE ROW LEVEL SECURITY;

-- Fail-closed (E50-12 / A-036): os nomes de policy sao lidos ao vivo em
-- pg_policies antes do DROP, e o estado final e conferido depois. Um DROP
-- silencioso que nao casa o nome deixaria a policy aberta viva ao lado das
-- novas -- foi assim que a policy `Gestores e RH veem guias FGTS` sobreviveu
-- em producao em lotes anteriores do projeto.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'Gestores veem seus agendamentos',
    'recrutamento_agendamentos_select',
    'recrutamento_agendamentos_insert',
    'recrutamento_agendamentos_update',
    'recrutamento_agendamentos_delete'
  ];
  alvo text;
  existe boolean;
  restantes integer;
BEGIN
  -- A policy aberta pode ter sido RENOMEADA desde que esta migration foi
  -- escrita: o DROP so casaria o nome antigo, sobraria uma policy FOR SELECT
  -- TO public ao lado das novas e o bloco reprovaria o lote por um detalhe de
  -- nome, bloqueando tambem as migrations das outras tabelas. Derruba por
  -- NOME (registrando o que casou) e, em seguida, por FORMA: qualquer policy
  -- PERMISSIVA de SELECT/ALL cujos papeis incluam public ou anon (isto e, sem
  -- recorte de empresa) sai. As policies por verbo criadas abaixo sao TO
  -- authenticated e nao casam com esse criterio.
  FOREACH alvo IN ARRAY policies LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'recrutamento_agendamentos'
        AND policyname = alvo
    ) INTO existe;

    IF existe THEN
      EXECUTE format('DROP POLICY %I ON public.recrutamento_agendamentos', alvo);
      RAISE NOTICE 'recrutamento_agendamentos: policy % derrubada por nome', alvo;
    END IF;
  END LOOP;

  FOR alvo IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'recrutamento_agendamentos'
       AND permissive = 'PERMISSIVE'
       AND cmd IN ('SELECT', 'ALL')
       AND roles::text[] && ARRAY['public', 'anon']
  LOOP
    EXECUTE format('DROP POLICY %I ON public.recrutamento_agendamentos', alvo);
    RAISE NOTICE 'recrutamento_agendamentos: policy % derrubada por nao ter recorte de empresa', alvo;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'recrutamento_agendamentos'
    AND permissive = 'PERMISSIVE'
    AND cmd IN ('SELECT', 'ALL')
    AND roles::text[] && ARRAY['public', 'anon'];

  IF restantes > 0 THEN
    RAISE EXCEPTION
      'DROP das policies de public.recrutamento_agendamentos nao removeu % policy(ies) sem recorte de empresa -- conferir o estado vivo (pg_policies) antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

CREATE POLICY recrutamento_agendamentos_select ON public.recrutamento_agendamentos
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));

-- INSERT/UPDATE/DELETE sao escritas de RH. O navegador hoje so le estas
-- tabelas (as edges gravam com service_role, que nao passa por RLS); as
-- policies de escrita existem para que a operacao continue por papel de RH
-- e nao por "estar logado", sem depender de o cliente escolher o empresa_id.
CREATE POLICY recrutamento_agendamentos_insert ON public.recrutamento_agendamentos
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id));

CREATE POLICY recrutamento_agendamentos_update ON public.recrutamento_agendamentos
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));

CREATE POLICY recrutamento_agendamentos_delete ON public.recrutamento_agendamentos
  FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id));
