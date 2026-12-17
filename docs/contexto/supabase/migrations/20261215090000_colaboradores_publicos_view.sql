-- =============================================================================
-- QA-153 -- o diretorio traz o nome do colaborador; o dado sensivel fica atras
--
-- PROBLEMA: `colaboradores` e RLS por empresa (correto), mas o sistema nao tem
-- como listar quem trabalha na empresa sem abrir a tabela inteira. As telas que
-- precisam so de nome/cargo/status usam `.from('colaboradores')`, e qualquer
-- policy nova que alguem escreva para "poder listar" acaba liberando tambem
-- `salario_base`, `cpf`, `pis` e `data_nascimento` -- exatamente a linha de
-- falha que o achado DB-10 descreve.
--
-- POR QUE UMA VIEW E NAO UMA POLICY MAIS AMPLA: policy em tabela nao escolhe
-- coluna. A view escolhe: expoe 6 colunas de identificacao profissional e nada
-- de remuneracao ou documento. `security_invoker = true` faz a view rodar com
-- as permissoes de quem consulta, entao a RLS de `colaboradores` continua
-- valendo -- a view NAO e um caminho de bypass. Quem nao tem vinculo com a
-- empresa continua vendo zero linha.
--
-- ADITIVO: cria um objeto novo. Nao altera tabela, policy, funcao nem trigger.
-- Nada que existe hoje muda de comportamento.
--
-- MEDIDO ANTES DE ESCREVER: `grep -rn 'colaboradores_publicos' src/
-- supabase/functions/` -> 0 referencias. O nome nao colide com nada.
--
-- `departamento` e TEXTO LIVRE em `colaboradores`: nao existe `departamento_id`
-- (a coluna que a primeira versao desta view usava; o lote foi reprovado no
-- job canonico com `column c.departamento_id does not exist`). O mesmo achado ja
-- esta registrado em `src/hooks/ferias/useProgramacaoFerias.ts`, que documenta o
-- 42703 do PostgREST nessa coluna.
-- =============================================================================

CREATE OR REPLACE VIEW public.colaboradores_publicos
WITH (security_invoker = true) AS
SELECT
  c.id,
  c.empresa_id,
  c.nome_completo,
  c.cargo,
  c.departamento,
  c.status
FROM public.colaboradores c;

COMMENT ON VIEW public.colaboradores_publicos IS
  'QA-153: diretorio de colaboradores sem dado sensivel (sem CPF, salario, PIS ou nascimento). security_invoker: a RLS de colaboradores continua valendo.';

-- `anon` ja nao le a tabela base desde a 20261214150000; a view nao pode ser a
-- porta dos fundos. authenticated recebe SELECT e a RLS decide as linhas.
REVOKE ALL ON public.colaboradores_publicos FROM PUBLIC;
REVOKE ALL ON public.colaboradores_publicos FROM anon;
GRANT SELECT ON public.colaboradores_publicos TO authenticated;
GRANT SELECT ON public.colaboradores_publicos TO service_role;
