-- E039 (Hello): o leitor de servico (`dp_reader`) lia a tabela `colaboradores`
-- inteira, mas nao recebia a coluna `supervisor_id` na visao dele de diretorio
-- em que a tela de estrutura monta a hierarquia. Resultado: 16 de 16 pessoas
-- sem superior. Aqui a coluna entra na lista publica, sem nenhum dado pessoal.
--
-- Regra do dono: nada e apagado, e a superficie do leitor so muda por adicao.
--
-- Como a visao era montada: `colaboradores_publicos` e a lista de trabalho que
-- telas de ponto e de estrutura usam. Ela nao trazia `supervisor_id`, entao
-- quem le so por ela nao consegue desenhar a linha de subordinacao.

DO $migration$
DECLARE
  tem_coluna boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'public.colaboradores'::regclass
       AND attname = 'supervisor_id'
       AND NOT attisdropped
  ) INTO tem_coluna;

  IF NOT tem_coluna THEN
    RAISE EXCEPTION
      'Migration esperava public.colaboradores.supervisor_id viva e nao a encontrou -- conferir o estado real antes de reaplicar.';
  END IF;
END
$migration$;

CREATE OR REPLACE VIEW public.colaboradores_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento, c.status, c.foto_url,
       c.matricula, c.supervisor_id
  FROM public.colaboradores c
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated'
        AND (c.user_id = auth.uid() OR public.pode_gerir_pessoas(c.empresa_id)));

COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao, foto, matricula e superior. RH e gestor veem a empresa; os demais, a si mesmos. Nao acrescentar dado pessoal.';

REVOKE ALL ON public.colaboradores_publicos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.colaboradores_publicos TO authenticated, service_role;
