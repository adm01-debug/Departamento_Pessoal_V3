-- Desfaz 20261228180000_colaborador_de_teste.sql: sai o caminho de criar colaborador de TESTE
-- usado nos testes entre sistemas.
--
-- O QUE PERDE: as funcoes colaborador_teste_criar e colaborador_teste_situacao deixam de existir
-- (erro "function does not exist" em quem as chama) e o banco deixa de proteger a marca
-- metadata.teste: um colaborador de teste poderia voltar a ser apagado ou virar empregado.
--
-- O QUE NAO TOCA: nenhum colaborador e apagado, inclusive os de teste que ja existem. Eles ficam
-- como estao, so perdem a protecao. A migration original nao cria ninguem, entao nao ha o que
-- "desfazer" em dado.
DROP TRIGGER IF EXISTS trg_colaborador_teste_protege ON public.colaboradores;
DROP FUNCTION IF EXISTS public.colaborador_teste_situacao(uuid, boolean);
DROP FUNCTION IF EXISTS public.colaborador_teste_criar(uuid, text, text, text);
DROP FUNCTION IF EXISTS public.fn_colaborador_teste_protege();
