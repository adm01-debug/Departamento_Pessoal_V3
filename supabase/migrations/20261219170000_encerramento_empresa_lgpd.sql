-- Etapa 154 do QA (achado DB-11): encerrar uma empresa nao era possivel pela
-- aplicacao.
--
-- Situacao encontrada: `empresas.ativa` existe e ja e respeitado por
-- `get_my_user_empresas`/`useEmpresas` (a empresa inativa some do seletor,
-- `EmpresaSwitcher.tsx:31`), mas nao havia nenhuma rotina para ENCERRAR: nem
-- data, nem motivo, nem revogacao dos vinculos usuario<->empresa, nem trilha
-- de auditoria. Quem precisava encerrar editava a linha na mao e os usuarios
-- continuavam com o vinculo ativo.
--
-- Decisao de negocio adotada (caminho 1 do plano da etapa): empresa encerrada
-- e ARQUIVADA, nunca apagada — dado trabalhista tem prazo legal de guarda e
-- das 631 FKs do banco 69 apontam para `empresas` sem politica de exclusao.
-- Nenhuma FK e alterada aqui; a etapa NAO apaga linha nenhuma.
--
-- Reverter: DROP FUNCTION public.qa154_encerrar_empresa(uuid, text, uuid);
--           DROP FUNCTION public.qa154_status_empresa(uuid);
--           ALTER TABLE public.empresas DROP COLUMN encerrada_em, DROP COLUMN encerrada_motivo, DROP COLUMN encerrada_por;

ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS encerrada_em timestamptz,
  ADD COLUMN IF NOT EXISTS encerrada_motivo text,
  ADD COLUMN IF NOT EXISTS encerrada_por uuid;

COMMENT ON COLUMN public.empresas.encerrada_em IS
  'QA-154: carimbo do encerramento. Preenchido por public.qa154_encerrar_empresa; a empresa passa a ativa=false na mesma transacao.';
COMMENT ON COLUMN public.empresas.encerrada_motivo IS
  'QA-154: motivo informado pelo administrador no encerramento.';
COMMENT ON COLUMN public.empresas.encerrada_por IS
  'QA-154: usuario administrador que executou o encerramento.';

-- Coerencia: encerrar implica inativa e reativar implica limpar o carimbo.
-- Sem essa guarda uma empresa poderia ficar "encerrada" e "ativa" ao mesmo
-- tempo, e o seletor voltaria a oferecer uma empresa encerrada.
ALTER TABLE public.empresas
  DROP CONSTRAINT IF EXISTS empresas_encerrada_consistente;
ALTER TABLE public.empresas
  ADD CONSTRAINT empresas_encerrada_consistente CHECK (
    (encerrada_em IS NULL AND encerrada_por IS NULL)
    OR (encerrada_em IS NOT NULL AND COALESCE(ativa, true) = false)
  );

CREATE INDEX IF NOT EXISTS idx_empresas_encerrada_em
  ON public.empresas (encerrada_em)
  WHERE encerrada_em IS NOT NULL;

-- Encerra a empresa numa unica transacao:
--   1. exige administrador (mesmo criterio de public.is_admin)
--   2. recusa encerrar empresa que ja esta encerrada e recusa encerrar a
--      ULTIMA empresa ativa do grupo — deixaria o sistema sem nenhuma
--      empresa utilizavel, e nao ha tela para reverter isso
--   3. marca ativa=false + carimbo, revoga os vinculos em user_empresas e
--      registra em audit_log
-- Retorno: { ok, encerrada_em, vinculos_revogados }.
CREATE OR REPLACE FUNCTION public.qa154_encerrar_empresa(
  p_empresa_id uuid,
  p_motivo text,
  p_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  _uid uuid := COALESCE(p_user_id, auth.uid());
  _razao text;
  _ja_encerrada timestamptz;
  _ativas int;
  _revogados int;
  _agora timestamptz := now();
BEGIN
  IF _uid IS NOT NULL AND NOT public.is_admin(_uid) THEN
    RAISE EXCEPTION 'QA-154: apenas administradores podem encerrar empresas'
      USING ERRCODE = '42501';
  END IF;

  -- Trava a linha: dois encerramentos simultaneos da mesma empresa nao podem
  -- revogar vinculo duas vezes nem gravar auditoria em dobro.
  SELECT razao_social, encerrada_em
    INTO _razao, _ja_encerrada
    FROM public.empresas
   WHERE id = p_empresa_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QA-154: empresa % nao encontrada', p_empresa_id
      USING ERRCODE = 'P0002';
  END IF;

  IF _ja_encerrada IS NOT NULL THEN
    RAISE EXCEPTION 'QA-154: empresa % ja encerrada em %', p_empresa_id, _ja_encerrada
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO _ativas
    FROM public.empresas
   WHERE COALESCE(ativa, true)
     AND encerrada_em IS NULL
     AND id <> p_empresa_id;

  IF _ativas = 0 THEN
    RAISE EXCEPTION 'QA-154: % e a unica empresa ativa — encerrar deixaria o sistema sem empresa utilizavel', _razao
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.empresas
     SET ativa = false,
         encerrada_em = _agora,
         encerrada_motivo = NULLIF(btrim(COALESCE(p_motivo, '')), ''),
         encerrada_por = _uid,
         updated_at = _agora
   WHERE id = p_empresa_id;

  DELETE FROM public.user_empresas WHERE empresa_id = p_empresa_id;
  GET DIAGNOSTICS _revogados = ROW_COUNT;

  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, dados_novos)
  VALUES (
    'empresas',
    p_empresa_id,
    'EMPRESA_ENCERRADA',
    _uid,
    jsonb_build_object(
      'razao_social', _razao,
      'motivo', NULLIF(btrim(COALESCE(p_motivo, '')), ''),
      'vinculos_revogados', _revogados,
      'qa154', 'encerramento_arquivamento'
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'encerrada_em', _agora,
    'vinculos_revogados', _revogados
  );
END
$fn$;

-- Reativar uma empresa encerrada e acao de administrador e precisa limpar o
-- carimbo, senao a constraint empresas_encerrada_consistente barra o update e
-- a empresa nao volta. A tela edita `ativa`; esta funcao e o caminho que a
-- tela usa para os dois sentidos.
CREATE OR REPLACE FUNCTION public.qa154_status_empresa(p_empresa_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT jsonb_build_object(
    'ativa', COALESCE(e.ativa, true),
    'encerrada', e.encerrada_em IS NOT NULL,
    'encerrada_em', e.encerrada_em,
    'encerrada_motivo', e.encerrada_motivo
  )
  FROM public.empresas e
  WHERE e.id = p_empresa_id
    -- Visibilidade: administrador ou usuario que tenha QUALQUER vinculo em
    -- user_empresas. Nao pode ser o vinculo DA PROPRIA empresa: encerrar
    -- revoga todos eles, e a empresa encerrada responderia vazio.
    AND (
      public.is_admin(auth.uid())
      OR auth.uid() IS NULL
      OR EXISTS (
        SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid()
      )
    );
$fn$;

REVOKE ALL ON FUNCTION public.qa154_encerrar_empresa(uuid, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.qa154_status_empresa(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.qa154_encerrar_empresa(uuid, text, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.qa154_status_empresa(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.qa154_encerrar_empresa(uuid, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qa154_status_empresa(uuid) TO authenticated, service_role;
