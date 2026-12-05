-- whatsapp_mensagens_logs: a policy `Gestores veem logs de mensagens WhatsApp` era SELECT
-- aberta para qualquer admin/gestor/rh de QUALQUER empresa, e nao havia policy de
-- escrita.
--
-- O historico de mensagens de WhatsApp (telefone do destinatario e conteudo) de TODAS as
-- empresas era legivel por qualquer admin/gestor/rh de QUALQUER empresa -- esta foi
-- reescrita com has_role(), que nao filtra empresa por construcao -- policy de
-- 20260728215504).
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

ALTER TABLE public.whatsapp_mensagens_logs ENABLE ROW LEVEL SECURITY;

-- Fail-closed (E50-12 / A-036): os nomes de policy sao lidos ao vivo em
-- pg_policies antes do DROP, e o estado final e conferido depois. Um DROP
-- silencioso que nao casa o nome deixaria a policy aberta viva ao lado das
-- novas -- foi assim que a policy `Gestores e RH veem guias FGTS` sobreviveu
-- em producao em lotes anteriores do projeto.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'Gestores veem logs de mensagens WhatsApp',
    'whatsapp_mensagens_logs_select',
    'whatsapp_mensagens_logs_insert',
    'whatsapp_mensagens_logs_update',
    'whatsapp_mensagens_logs_delete'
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
        AND tablename = 'whatsapp_mensagens_logs'
        AND policyname = alvo
    ) INTO existe;

    IF existe THEN
      EXECUTE format('DROP POLICY %I ON public.whatsapp_mensagens_logs', alvo);
      RAISE NOTICE 'whatsapp_mensagens_logs: policy % derrubada por nome', alvo;
    END IF;
  END LOOP;

  FOR alvo IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'whatsapp_mensagens_logs'
       AND permissive = 'PERMISSIVE'
       AND cmd IN ('SELECT', 'ALL')
       AND roles::text[] && ARRAY['public', 'anon']
  LOOP
    EXECUTE format('DROP POLICY %I ON public.whatsapp_mensagens_logs', alvo);
    RAISE NOTICE 'whatsapp_mensagens_logs: policy % derrubada por nao ter recorte de empresa', alvo;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'whatsapp_mensagens_logs'
    AND permissive = 'PERMISSIVE'
    AND cmd IN ('SELECT', 'ALL')
    AND roles::text[] && ARRAY['public', 'anon'];

  IF restantes > 0 THEN
    RAISE EXCEPTION
      'DROP das policies de public.whatsapp_mensagens_logs nao removeu % policy(ies) sem recorte de empresa -- conferir o estado vivo (pg_policies) antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

CREATE POLICY whatsapp_mensagens_logs_select ON public.whatsapp_mensagens_logs
  FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT public.get_user_empresas(auth.uid())));

-- INSERT/UPDATE/DELETE sao escritas de RH. O navegador hoje so le estas
-- tabelas (as edges gravam com service_role, que nao passa por RLS); as
-- policies de escrita existem para que a operacao continue por papel de RH
-- e nao por "estar logado", sem depender de o cliente escolher o empresa_id.
CREATE POLICY whatsapp_mensagens_logs_insert ON public.whatsapp_mensagens_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id));

CREATE POLICY whatsapp_mensagens_logs_update ON public.whatsapp_mensagens_logs
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.pode_gerir_rh(empresa_id));

CREATE POLICY whatsapp_mensagens_logs_delete ON public.whatsapp_mensagens_logs
  FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id));
