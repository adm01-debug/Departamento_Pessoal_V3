-- ok somente se nenhum registro de documentos_admissao aponta para o prefixo
-- antigo `admissao_%` e todo path vigente comeca pelo uuid da empresa da
-- admissao, no formato <empresa_id>/admissao/<admissao_id>/...
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                    WHERE n.nspname = 'public' AND p.proname = 'admissao_registrar_documento')
    THEN 'FALHOU: admissao_registrar_documento ausente'
  WHEN EXISTS (SELECT 1 FROM public.documentos_admissao WHERE url LIKE 'admissao_%')
    THEN 'FALHOU: documento de admissao ainda no prefixo admissao_<id>'
  WHEN EXISTS (
         SELECT 1
           FROM public.documentos_admissao d
           JOIN public.admissoes a ON a.id = d.admissao_id
          WHERE a.empresa_id IS NOT NULL
            AND d.url NOT LIKE a.empresa_id::text || '/%'
       )
    THEN 'FALHOU: documento de admissao fora do prefixo da empresa'
  ELSE 'ok'
END AS resultado;
