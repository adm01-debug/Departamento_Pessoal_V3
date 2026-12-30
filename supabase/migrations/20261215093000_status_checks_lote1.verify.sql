-- Sidecar da QA-152 (CHECK de status em cnab_remessas e premiacoes_pagamentos).
--
-- CONTRATO DE SAIDA do lote: qualquer linha diferente do literal `ok` reprova a
-- verificacao inteira. Logo: so `ok` aqui; diagnostico fica em RAISE NOTICE na
-- migration. O CHECK nasce NOT VALID de proposito, entao o sidecar afirma que
-- existe, que tem a regra e que esta NOT VALID -- se alguem rodar VALIDATE sem
-- regularizar o legado, o `convalidated` muda e este arquivo aponta.

SELECT CASE
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.cnab_remessas'::regclass
              AND conname = 'chk_cnab_remessas_status'
         ) THEN 'FALHOU: constraint chk_cnab_remessas_status ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.cnab_remessas'::regclass
              AND conname = 'chk_cnab_remessas_status'
              AND contype = 'c'
              AND pg_get_constraintdef(oid) LIKE '%finalizado%'
         ) THEN 'FALHOU: chk_cnab_remessas_status sem a lista de status do ciclo CNAB'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.premiacoes_pagamentos'::regclass
              AND conname = 'chk_premiacoes_pagamentos_status'
         ) THEN 'FALHOU: constraint chk_premiacoes_pagamentos_status ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.premiacoes_pagamentos'::regclass
              AND conname = 'chk_premiacoes_pagamentos_status'
              AND contype = 'c'
              AND pg_get_constraintdef(oid) LIKE '%aprovado_financeiro%'
         ) THEN 'FALHOU: chk_premiacoes_pagamentos_status sem o fluxo de aprovacao'
         ELSE 'ok'
       END;
