-- ============================================================================
-- TIRA OS SEGREDOS EM TEXTO CLARO DE dp_mcp_config E IMPEDE QUE VOLTEM
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ O QUE ESTÁ EXPOSTO — medido no canônico em 09/12/2026                    ║
-- ║                                                                          ║
-- ║ São TRÊS linhas em texto claro, não duas:                                ║
-- ║   auth_api_key ....... 48 chars — o próprio bearer                       ║
-- ║   auth_path_token .... 64 chars — o próprio bearer                       ║
-- ║   auth_new_url ...... 119 chars — EMBUTE o auth_path_token no path:      ║
-- ║     https://supabase-mcp.<dominio>/deptopessoal/<TOKEN DE 64>/mcp        ║
-- ║                                                                          ║
-- ║ A terceira é a que se perde de vista. Trocar só as duas primeiras por    ║
-- ║ ponteiro deixaria o token legível na URL — conserto pela metade, que em  ║
-- ║ segredo não vale nada. Verificado por comparação de substring que são    ║
-- ║ exatamente estas 3 de 39 linhas, e nenhuma outra, que contêm os valores. ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ POR QUE REMOVER NÃO PERDE NADA — medido antes de mexer                   ║
-- ║                                                                          ║
-- ║ O Vault deste projeto JÁ guarda os dois segredos, e são byte a byte os   ║
-- ║ mesmos. Comparação feita em 09/12/2026 contra vault.decrypted_secrets:   ║
-- ║   dp_mcp_api_key    vs auth_api_key    --> IDENTICOS (48 = 48)           ║
-- ║   dp_mcp_path_token vs auth_path_token --> IDENTICOS (64 = 64)           ║
-- ║ vault.secrets tem 5 nomes: dados_bancarios_key, dp_mcp_api_key,          ║
-- ║ dp_mcp_path_token, dp_mcp_user_password, dp_pii_master_key. O padrão de  ║
-- ║ leitura por vault.decrypted_secrets já é usado no repositório            ║
-- ║ (20261207130100, 20261014160000, 20261013152000).                        ║
-- ║                                                                          ║
-- ║ Logo a cópia em dp_mcp_config é DUPLICATA, não a fonte. Esta migration   ║
-- ║ não rotaciona nem invalida nada: ela apaga a duplicata exposta e deixa   ║
-- ║ no lugar um ponteiro para a cópia que já existe no lugar certo.          ║
-- ║                                                                          ║
-- ║ E não rompe integração em uso: auth_status = 'PRONTO_PARA_ATIVAR', isto  ║
-- ║ é, os tokens foram gerados e NUNCA foram ativados no conector. Nenhum    ║
-- ║ arquivo do repositório lê auth_api_key ou auth_path_token (grep em       ║
-- ║ *.ts, *.tsx, *.sql, *.js, *.mjs, *.yml: zero ocorrências fora do         ║
-- ║ baseline e dos cabeçalhos de migration). De dp_mcp_config o repositório  ║
-- ║ só lê schema_version.                                                    ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ESTA MIGRATION NÃO ROTACIONA OS SEGREDOS. Rotação é gerar token novo e
-- cadastrá-lo no conector, o que depende do dono. O que ela faz é tirar a
-- exposição, de modo reversível: o valor continua íntegro no Vault.
--
-- FAIL-SAFE: cada substituição só acontece se a cópia do Vault existir E for
-- idêntica. Se divergir ou faltar, a linha fica INTOCADA e sai um aviso. Nunca
-- se apaga a única cópia de um segredo.
-- ============================================================================

-- ------------------------------------------------------------------ 1. troca
DO $troca$
DECLARE
  v_api_claro  text;
  v_tok_claro  text;
  v_api_vault  text;
  v_tok_vault  text;
  v_url        text;
  v_trocou     int := 0;
BEGIN
  IF to_regclass('public.dp_mcp_config') IS NULL THEN
    RAISE NOTICE 'dp_mcp_config nao existe neste banco; nada a fazer.';
    RETURN;
  END IF;

  SELECT config_val INTO v_api_claro FROM public.dp_mcp_config WHERE config_key = 'auth_api_key';
  SELECT config_val INTO v_tok_claro FROM public.dp_mcp_config WHERE config_key = 'auth_path_token';
  SELECT config_val INTO v_url       FROM public.dp_mcp_config WHERE config_key = 'auth_new_url';

  -- O Vault pode não existir num banco recém-criado: aí não há segredo nenhum
  -- para proteger e a migration é no-op, como deve ser.
  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
    RAISE NOTICE 'vault.decrypted_secrets nao existe; nada a trocar.';
    RETURN;
  END IF;

  EXECUTE $q$SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'dp_mcp_api_key'$q$
     INTO v_api_vault;
  EXECUTE $q$SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'dp_mcp_path_token'$q$
     INTO v_tok_vault;

  -- 1a. auth_api_key -> ponteiro
  IF v_api_claro IS NOT NULL AND v_api_claro NOT LIKE 'vault:%' THEN
    IF v_api_vault IS NOT NULL AND v_api_vault = v_api_claro THEN
      UPDATE public.dp_mcp_config
         SET config_val = 'vault:dp_mcp_api_key',
             description = coalesce(description, '')
                        || ' [valor movido para o Vault em 2026-12-09; ler por'
                        || ' vault.decrypted_secrets where name=''dp_mcp_api_key'']',
             updated_at = now()
       WHERE config_key = 'auth_api_key';
      v_trocou := v_trocou + 1;
    ELSE
      RAISE WARNING 'auth_api_key INTOCADA: copia do Vault ausente ou divergente. '
                    'Guarde o valor no Vault como dp_mcp_api_key antes de repetir.';
    END IF;
  END IF;

  -- 1b. auth_path_token -> ponteiro
  IF v_tok_claro IS NOT NULL AND v_tok_claro NOT LIKE 'vault:%' THEN
    IF v_tok_vault IS NOT NULL AND v_tok_vault = v_tok_claro THEN
      UPDATE public.dp_mcp_config
         SET config_val = 'vault:dp_mcp_path_token',
             description = coalesce(description, '')
                        || ' [valor movido para o Vault em 2026-12-09; ler por'
                        || ' vault.decrypted_secrets where name=''dp_mcp_path_token'']',
             updated_at = now()
       WHERE config_key = 'auth_path_token';
      v_trocou := v_trocou + 1;
    ELSE
      RAISE WARNING 'auth_path_token INTOCADA: copia do Vault ausente ou divergente. '
                    'Guarde o valor no Vault como dp_mcp_path_token antes de repetir.';
    END IF;
  END IF;

  -- 1c. auth_new_url -> molde. Preserva a forma da URL (que é documentação útil)
  --     e troca só o segmento do token por um placeholder nomeado. Quem ativa
  --     substitui pelo valor do Vault.
  IF v_url IS NOT NULL AND v_tok_claro IS NOT NULL
     AND v_tok_claro NOT LIKE 'vault:%' AND position(v_tok_claro IN v_url) > 0 THEN
    IF v_tok_vault IS NOT NULL AND v_tok_vault = v_tok_claro THEN
      UPDATE public.dp_mcp_config
         SET config_val = replace(v_url, v_tok_claro, '{vault:dp_mcp_path_token}'),
             description = coalesce(description, '')
                        || ' [token removido do path em 2026-12-09; substituir'
                        || ' {vault:dp_mcp_path_token} pelo segredo do Vault na ativacao]',
             updated_at = now()
       WHERE config_key = 'auth_new_url';
      v_trocou := v_trocou + 1;
    ELSE
      RAISE WARNING 'auth_new_url INTOCADA: o token do path nao confere com o Vault.';
    END IF;
  END IF;

  RAISE NOTICE 'dp_mcp_config: % linha(s) com segredo substituida(s) por ponteiro.', v_trocou;
END
$troca$;

-- ------------------------------------------------- 2. impede que o claro volte
-- A regra foi CALIBRADA contra as 39 linhas reais da tabela. Resultado medido:
--   regra (a) sozinha ........ pega 2 (auth_api_key, auth_path_token)
--   regra (b) sozinha ........ pega 3 (as duas acima + auth_new_url)
--   (a) OR (b) ............... pega exatamente as 3 linhas expostas
--   falso positivo nas outras 36 linhas ........................ ZERO
-- Sem a calibração, só o nome da chave pegaria pii_key_backup_status
-- ('PENDENTE') e pii_key_vault_name ('dp_pii_master_key'), e só a forma do
-- valor pegaria auth_new_url e cicd_baseline_advisors ('RLS_DISABLED...').
-- É a CONJUNÇÃO em (a) que elimina esses quatro.
CREATE OR REPLACE FUNCTION public.dp_mcp_config_recusa_segredo_claro()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_sem_placeholder text;
BEGIN
  IF NEW.config_val IS NULL OR NEW.config_val LIKE 'vault:%' THEN
    RETURN NEW;
  END IF;

  -- (a) o nome da chave sugere segredo E o valor tem forma de segredo
  IF NEW.config_key ~* '(token|key|secret|password|bearer|credential|senha)'
     AND NEW.config_val !~ '\s'
     AND length(NEW.config_val) >= 24
     AND NEW.config_val ~ '[a-z]'
     AND NEW.config_val ~ '[A-Z0-9]' THEN
    RAISE EXCEPTION
      'dp_mcp_config.% recusada: valor de % chars parece segredo em texto claro. '
      'Guarde no Vault e grave aqui o ponteiro vault:<nome>.',
      NEW.config_key, length(NEW.config_val)
      USING ERRCODE = 'check_violation';
  END IF;

  -- (b) o valor embute uma corrida alfanumerica longa fora de placeholder
  --     {vault:...}. É o que pega o segredo escondido dentro de uma URL.
  v_sem_placeholder := regexp_replace(NEW.config_val, '\{vault:[a-z0-9_]+\}', '', 'g');
  IF v_sem_placeholder ~ '[A-Za-z0-9]{32,}' THEN
    RAISE EXCEPTION
      'dp_mcp_config.% recusada: o valor embute uma sequencia alfanumerica de 32+ '
      'chars, que e a forma de um token. Use o molde {vault:<nome>} no lugar dele.',
      NEW.config_key
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END
$fn$;

COMMENT ON FUNCTION public.dp_mcp_config_recusa_segredo_claro() IS
  'Recusa segredo em texto claro em dp_mcp_config.config_val. Regra calibrada '
  'contra as 39 linhas reais da tabela em 2026-12-09: pega as 3 expostas, zero '
  'falso positivo nas outras 36. Ver 20261209230000.';

DO $trg$
BEGIN
  IF to_regclass('public.dp_mcp_config') IS NULL THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.dp_mcp_config'::regclass
       AND tgname = 'dp_mcp_config_recusa_segredo_claro'
       AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER dp_mcp_config_recusa_segredo_claro
      BEFORE INSERT OR UPDATE OF config_val ON public.dp_mcp_config
      FOR EACH ROW EXECUTE FUNCTION public.dp_mcp_config_recusa_segredo_claro();
  END IF;
END
$trg$;

-- --------------------------------------------- 3. fecha o acesso amplo à tabela
-- Medido em 09/12/2026: anon e authenticated tinham
-- DELETE,INSERT,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE nesta tabela, que é
-- configuração interna do gateway. O RLS tem uma única policy, para
-- service_role, então leitura e escrita já estavam barradas — mas TRUNCATE não
-- é coberto por RLS (ver 20261209220000) e aqui esvaziaria a configuração
-- inteira do gateway. Nada no front lê esta tabela: o único consumidor do
-- repositório é schema_version, lido no CI.
REVOKE ALL ON TABLE public.dp_mcp_config FROM anon;
REVOKE ALL ON TABLE public.dp_mcp_config FROM authenticated;
