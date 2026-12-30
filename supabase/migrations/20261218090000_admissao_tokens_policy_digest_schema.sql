-- `anon_select_own_token_via_header` (criada em 20261203280000) chama
-- `digest(...)` sem qualificar o schema dentro do USING da policy. pgcrypto
-- vive em `extensions` neste projeto (ver 20261121220000, que ja usa
-- `extensions.digest`) -- as outras tres chamadas de digest() nesta mesma
-- migration ja estao qualificadas (dentro de funcoes com
-- SET search_path = public), so esta ficou de fora.
--
-- Diferenca que importa: a migration em si roda como role de administracao
-- (search_path inclui extensions, por isso aplicou sem erro) mas o USING de
-- uma policy roda com o search_path de quem CONSULTA -- aqui, anon/
-- authenticated, cujo search_path padrao e "$user", public, sem extensions.
-- Resultado: toda leitura de public.admissao_tokens por este caminho (o
-- portal publico de admissao verificando o token do header) falha com
-- "function digest(text, unknown) does not exist" -- a verificacao do link
-- publico de admissao esta quebrada em producao desde que esta policy foi
-- criada.
--
-- Achado em levantamento exaustivo de PRs fechadas sem merge (#1207/#1226/#1232).
--
-- Fail-closed: aborta se a policy tiver sido renomeada/alterada de um jeito
-- que este DROP por nome nao alcance.
DO $migration$
DECLARE
  existe boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'admissao_tokens'
      AND policyname = 'anon_select_own_token_via_header'
  ) INTO existe;

  IF NOT existe THEN
    RAISE EXCEPTION
      'policy "anon_select_own_token_via_header" ausente em public.admissao_tokens -- nome pode ter mudado, conferir pg_policies antes de aplicar.';
  END IF;
END
$migration$;

DROP POLICY "anon_select_own_token_via_header" ON public.admissao_tokens;
CREATE POLICY "anon_select_own_token_via_header" ON public.admissao_tokens
  FOR SELECT TO anon, authenticated
  USING (
    token_hash = encode(extensions.digest(COALESCE(
      (current_setting('request.headers', true)::jsonb ->> 'x-admissao-token'), ''), 'sha256'), 'hex')
  );
