-- Sidecar de 20261203200500_versiona_colunas_orfas.sql. SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml:639, :711 e
-- :947): a saída roda com `psql -At` e reprova se QUALQUER linha não vazia for
-- diferente de `ok` (`grep -vx ok`) E reprova se a saída for VAZIA. Por isso
-- cada asserção é um SELECT de UMA coluna e UMA linha, que devolve 'ok' ou a
-- mensagem de falha, e o arquivo termina com `SELECT 'ok';`. Bloco DO solto no
-- fim não emite linha nenhuma e reprovaria por saída vazia.
--
-- A migration é DDL de reconciliação: no canônico as 37 colunas já existem,
-- então as asserções provam o ESTADO — que é o que vale tanto no canônico
-- quanto em banco novo.
--
-- NÃO há asserção sobre medidas_ciencia_tokens.token: a migration
-- deliberadamente não a versiona (motivo (a) no cabeçalho dela) e no canônico
-- de hoje a coluna existe, herdada de antes do hardening de 20260728205814.
-- Asserção de ausência reprovaria o canônico; asserção de presença premiaria
-- justamente o token em texto claro. Fica de fora das duas formas.

-- 1. As 37 colunas existem com o tipo (e o comprimento) esperado.
--    Comparação contra a lista medida, não contagem: a mensagem de falha diz
--    QUAL coluna divergiu.
WITH esperado(tbl, col, tipo, len) AS (
  VALUES
    ('afastamentos',             'cid_descricao',          'character varying',          255::integer),
    ('afastamentos',             'created_by',             'uuid',                       NULL),
    ('auditoria',                'descricao',              'text',                       NULL),
    ('auditoria',                'entidade',               'text',                       NULL),
    ('auditoria',                'entidade_id',            'text',                       NULL),
    ('banco_horas',              'created_by',             'uuid',                       NULL),
    ('banco_horas',              'registro_ponto_id',      'uuid',                       NULL),
    ('beneficios',               'data_inicio',            'text',                       NULL),
    ('beneficios',               'data_fim',               'text',                       NULL),
    ('beneficios',               'descricao',              'text',                       NULL),
    ('beneficios',               'observacoes',            'text',                       NULL),
    ('beneficios',               'status',                 'text',                       NULL),
    ('beneficios',               'updated_at',             'timestamp with time zone',   NULL),
    ('cargos',                   'departamento_id',        'uuid',                       NULL),
    ('colaboradores',            'certificado_reservista', 'text',                       NULL),
    ('colaboradores',            'cnh_numero',             'text',                       NULL),
    ('colaboradores',            'naturalidade_cidade',    'text',                       NULL),
    ('colaboradores',            'rg_data_emissao',        'date',                       NULL),
    ('colaboradores',            'rg_orgao_emissor',       'text',                       NULL),
    ('colaboradores',            'titulo_secao',           'text',                       NULL),
    ('colaboradores',            'titulo_zona',            'text',                       NULL),
    ('esocial_lotes',            'ambiente',               'text',                       NULL),
    ('esocial_lotes',            'eventos',                'jsonb',                      NULL),
    ('esocial_lotes',            'progresso',              'integer',                    NULL),
    ('esocial_lotes',            'updated_at',             'timestamp with time zone',   NULL),
    ('integracao_logs',          'servico',                'text',                       NULL),
    ('integracao_logs',          'operacao',               'text',                       NULL),
    ('integracao_logs',          'status_code',            'integer',                    NULL),
    ('integracao_logs',          'duracao_ms',             'integer',                    NULL),
    ('integracao_logs',          'erro',                   'text',                       NULL),
    ('integracao_logs',          'payload_envio',          'jsonb',                      NULL),
    ('integracao_logs',          'payload_retorno',        'jsonb',                      NULL),
    ('medidas_disciplinares',    'data_inicio_efeito',     'date',                       NULL),
    ('recibos_ferias',           'ativo',                  'boolean',                    NULL),
    ('sindicatos',               'contribuicao_mensal',    'numeric',                    NULL),
    ('treinamento_certificados', 'empresa_id',             'uuid',                       NULL),
    ('workflows_execucoes',      'etapa_atual',            'integer',                    NULL)
),
divergente AS (
  SELECT e.tbl || '.' || e.col AS q
  FROM esperado e
  LEFT JOIN information_schema.columns c
         ON c.table_schema = 'public'
        AND c.table_name = e.tbl
        AND c.column_name = e.col
        AND c.data_type = e.tipo
        AND coalesce(c.character_maximum_length, -1) = coalesce(e.len, -1)
  WHERE c.column_name IS NULL
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM divergente) THEN 'ok'
         ELSE 'FALHOU: coluna(s) ausente(s) ou com tipo diferente do esperado: '
              || (SELECT string_agg(q, ', ' ORDER BY q) FROM divergente)
       END;

-- 1b. A conta fecha em 37: protege contra alguém encurtar a lista acima e a
--     asserção 1 passar por vacuidade.
WITH esperado(tbl, col) AS (
  VALUES
    ('afastamentos','cid_descricao'),('afastamentos','created_by'),
    ('auditoria','descricao'),('auditoria','entidade'),('auditoria','entidade_id'),
    ('banco_horas','created_by'),('banco_horas','registro_ponto_id'),
    ('beneficios','data_inicio'),('beneficios','data_fim'),('beneficios','descricao'),
    ('beneficios','observacoes'),('beneficios','status'),('beneficios','updated_at'),
    ('cargos','departamento_id'),
    ('colaboradores','certificado_reservista'),('colaboradores','cnh_numero'),
    ('colaboradores','naturalidade_cidade'),('colaboradores','rg_data_emissao'),
    ('colaboradores','rg_orgao_emissor'),('colaboradores','titulo_secao'),
    ('colaboradores','titulo_zona'),
    ('esocial_lotes','ambiente'),('esocial_lotes','eventos'),
    ('esocial_lotes','progresso'),('esocial_lotes','updated_at'),
    ('integracao_logs','servico'),('integracao_logs','operacao'),
    ('integracao_logs','status_code'),('integracao_logs','duracao_ms'),
    ('integracao_logs','erro'),('integracao_logs','payload_envio'),
    ('integracao_logs','payload_retorno'),
    ('medidas_disciplinares','data_inicio_efeito'),
    ('recibos_ferias','ativo'),
    ('sindicatos','contribuicao_mensal'),
    ('treinamento_certificados','empresa_id'),
    ('workflows_execucoes','etapa_atual')
),
presentes AS (
  SELECT count(*) AS n
  FROM esperado e
  JOIN information_schema.columns c
    ON c.table_schema = 'public' AND c.table_name = e.tbl AND c.column_name = e.col
)
SELECT CASE WHEN n = 37 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 37 colunas orfas presentes' END FROM presentes;

-- 2. As 2 colunas NOT NULL estão NOT NULL. É o passo que a seção 2 da migration
--    faz em três etapas (nullable -> backfill -> SET NOT NULL); sem esta
--    asserção um banco novo poderia ficar com a coluna nullable e divergir do
--    canônico em silêncio.
WITH nn AS (
  SELECT count(*) AS n
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'integracao_logs'
    AND column_name IN ('servico', 'operacao')
    AND is_nullable = 'NO'
)
SELECT CASE WHEN n = 2 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 2 colunas NOT NULL em integracao_logs (servico, operacao)' END FROM nn;

-- 2b. Nenhum NULL restou nas duas. É a invariante que a seção 2 da migration
--     tem de deixar e que a 2 acima só garante enquanto o NOT NULL estiver de
--     pé: se alguém derrubar o NOT NULL depois, a 2 reprova e esta diz se o
--     dado já divergiu. Vale pelo estado, sem olhar o valor do backfill —
--     num banco que tinha linhas antigas 'desconhecido' é legítimo.
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM public.integracao_logs WHERE servico IS NULL OR operacao IS NULL)
           THEN 'ok'
         ELSE 'FALHOU: integracao_logs tem linha com servico ou operacao NULL'
       END;

-- 3. Os DEFAULTs medidos no canônico. Fazem parte do formato que o banco novo
--    precisa reproduzir: coluna certa com DEFAULT errado muda o valor gravado.
WITH esperado(tbl, col, padrao) AS (
  VALUES
    ('beneficios',          'status',              '''ativo''::text'),
    ('beneficios',          'updated_at',          'now()'),
    ('esocial_lotes',       'ambiente',            '''producao_restrita''::text'),
    ('esocial_lotes',       'eventos',             '''[]''::jsonb'),
    ('esocial_lotes',       'progresso',           '0'),
    ('esocial_lotes',       'updated_at',          'now()'),
    ('recibos_ferias',      'ativo',               'true'),
    ('sindicatos',          'contribuicao_mensal', '0'),
    ('workflows_execucoes', 'etapa_atual',         '1')
),
divergente AS (
  SELECT e.tbl || '.' || e.col || ' (esperado ' || e.padrao || ', atual '
         || coalesce(c.column_default, 'NULO') || ')' AS q
  FROM esperado e
  LEFT JOIN information_schema.columns c
         ON c.table_schema = 'public' AND c.table_name = e.tbl AND c.column_name = e.col
  WHERE coalesce(c.column_default, '') <> e.padrao
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM divergente) THEN 'ok'
         ELSE 'FALHOU: DEFAULT divergente em ' || (SELECT string_agg(q, ', ' ORDER BY q) FROM divergente)
       END;

-- 4. Nenhuma FK ficou órfã. Vale para as 5 colunas de referência, inclusive as
--    3 que (por decisão registrada no cabeçalho da migration) não ganharam
--    constraint: sem a constraint, órfã é exatamente o que ninguém barraria.
WITH orfas AS (
  SELECT 'cargos.departamento_id' AS q,
         (SELECT count(*) FROM public.cargos c
           WHERE c.departamento_id IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.id = c.departamento_id)) AS n
  UNION ALL
  SELECT 'banco_horas.registro_ponto_id',
         (SELECT count(*) FROM public.banco_horas b
           WHERE b.registro_ponto_id IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM public.registros_ponto r WHERE r.id = b.registro_ponto_id))
  UNION ALL
  SELECT 'treinamento_certificados.empresa_id',
         (SELECT count(*) FROM public.treinamento_certificados t
           WHERE t.empresa_id IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = t.empresa_id))
  UNION ALL
  SELECT 'afastamentos.created_by',
         (SELECT count(*) FROM public.afastamentos a
           WHERE a.created_by IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = a.created_by))
  UNION ALL
  SELECT 'banco_horas.created_by',
         (SELECT count(*) FROM public.banco_horas b
           WHERE b.created_by IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = b.created_by))
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM orfas WHERE n > 0) THEN 'ok'
         ELSE 'FALHOU: linha(s) orfa(s) em ' || (SELECT string_agg(q || '=' || n, ', ' ORDER BY q) FROM orfas WHERE n > 0)
       END;

-- 4b. As 2 FKs que o canônico tem existem, com o ON DELETE medido (NO ACTION,
--     confdeltype = 'a'). Nome e ação conferidos, não só a presença.
WITH fk AS (
  SELECT count(*) AS n
  FROM pg_constraint
  WHERE contype = 'f'
    AND confdeltype = 'a'
    AND (
      (conrelid = 'public.cargos'::regclass
        AND conname = 'cargos_departamento_id_fkey'
        AND confrelid = 'public.departamentos'::regclass)
      OR (conrelid = 'public.banco_horas'::regclass
        AND conname = 'banco_horas_registro_ponto_id_fkey'
        AND confrelid = 'public.registros_ponto'::regclass)
    )
)
SELECT CASE WHEN n = 2 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 2 FKs (cargos.departamento_id, banco_horas.registro_ponto_id) com ON DELETE NO ACTION' END FROM fk;

-- 5. As 3 migrations que hoje abortam em banco virgem têm, agora, as colunas de
--    que dependem. É a razão de existir desta migration, asseverada no alvo e
--    não no texto dos arquivos.
WITH dep AS (
  SELECT count(*) AS n
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND (
      (table_name = 'treinamento_certificados' AND column_name = 'empresa_id')
      OR (table_name = 'colaboradores' AND column_name IN (
            'certificado_reservista', 'cnh_numero', 'naturalidade_cidade',
            'rg_data_emissao', 'rg_orgao_emissor', 'titulo_secao', 'titulo_zona'))
    )
)
SELECT CASE
         WHEN n = 8 THEN 'ok'
         ELSE 'FALHOU: ' || n || ' de 8 colunas exigidas por 20261203210700/20261203330000/20261207130100'
       END
FROM dep;

SELECT 'ok';
