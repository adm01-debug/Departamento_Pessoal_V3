-- Sidecar de verificacao da 20261229180000_leitor_de_servico_ve_o_superior.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN EXISTS (
         SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'colaboradores_publicos'
            AND column_name = 'supervisor_id')
       THEN 'ok' ELSE 'FALHOU: diretorio de trabalho sem a coluna do superior' END;

-- Nenhum dado pessoal pode ter entrado junto com o superior.
SELECT CASE WHEN NOT EXISTS (
         SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'colaboradores_publicos'
            AND column_name IN ('cpf', 'salario_base', 'salario_proj', 'conta', 'data_nascimento', 'rg'))
       THEN 'ok' ELSE 'FALHOU: diretorio de trabalho passou a expor dado pessoal' END;

SELECT CASE WHEN has_table_privilege('authenticated', 'public.colaboradores_publicos', 'SELECT')
             AND has_table_privilege('service_role', 'public.colaboradores_publicos', 'SELECT')
             AND NOT has_table_privilege('anon', 'public.colaboradores_publicos', 'SELECT')
       THEN 'ok' ELSE 'FALHOU: quem le o diretorio de trabalho' END;
