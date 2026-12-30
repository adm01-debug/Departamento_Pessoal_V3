#!/usr/bin/env node
/**
 * Gate de regressão: política PERMISSIVA irrestrita sobre tabela multi-tenant.
 *
 * O INCIDENTE QUE MOTIVOU ESTE GATE
 * ---------------------------------
 * `rubricas_folha` já possuía a política correta:
 *
 *     rubricas_read: USING (empresa_id IS NULL OR pertence_a_empresa(empresa_id))
 *
 * ...e mesmo assim vazava as rubricas de folha de todas as empresas para
 * qualquer usuário autenticado. A causa era uma política legada que nunca
 * havia sido removida:
 *
 *     "Authenticated can read rubricas_folha": USING (true)
 *
 * Políticas PERMISSIVAS se combinam por **OU**: basta UMA liberar para o
 * acesso ser concedido. Escrever a política certa não protege nada enquanto a
 * errada continuar viva. É por isso que este gate existe e por que ele não
 * pode ser substituído por "revisar se existe uma política boa" — a boa
 * existia. O `audit-rls-pii` também não pegou o caso, porque rubrica de folha
 * não casa com a heurística de PII: são dados da empresa, não da pessoa.
 *
 * O QUE É AVALIADO
 * Toda tabela que possua `empresa_id` (marcador de multi-tenancy neste
 * schema) e tenha ao menos uma política PERMISSIVA cujo predicado não
 * correlacione com o solicitante — `true`, `IS NOT NULL` sozinho, ou
 * constantes equivalentes.
 *
 * O QUE NÃO É AVALIADO
 * - Políticas RESTRICTIVE: combinam por E, portanto restringem em vez de
 *   alargar; uma restritiva `true` é inócua.
 * - Políticas exclusivas de `service_role`: esse papel atravessa o RLS de
 *   qualquer forma, então a política não é a fronteira de segurança.
 * - Tabelas sem `empresa_id`: são catálogos de referência (CID-10, etnias,
 *   sindicatos), onde leitura compartilhada é o comportamento desejado.
 *
 * Saída: 0 limpo, 1 com regressão. Sem banco alcançável encerra em 0 avisando
 * — um gate que não pôde rodar não deve reprovar o build, mas também não deve
 * se declarar aprovado em silêncio.
 */

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { semAlvo } from './lib/audit-alvo.mjs';

/**
 * Predicados que NÃO correlacionam com quem está pedindo.
 * `empresa_id IS NOT NULL` é o caso traiçoeiro: menciona a coluna de tenant e
 * por isso parece isolar, mas é verdadeiro para toda linha de toda empresa.
 */
const SEM_CORRELACAO = [
  /^true$/i,
  /^\(?\s*true\s*\)?$/i,
  /^\(?\s*empresa_id\s+is\s+not\s+null\s*\)?$/i,
  /^\(?\s*1\s*=\s*1\s*\)?$/i,
  // "Está logado?" não é isolamento de tenant — é autenticação. Precisa vir
  // ANTES da checagem de CORRELACIONADORES, senão o `auth.uid()` presente na
  // expressão faz o predicado passar como se correlacionasse. Foi exatamente
  // esse o furo em premiacoes_pagamentos, treinamento_* e documentos_historico.
  /^\(?\s*auth\.uid\s*\(\s*\)\s+is\s+not\s+null\s*\)?$/i,
  /^\(?\s*auth\.uid\s*\(\s*\)\s*<>\s*null\s*\)?$/i,
  /^\(?\s*auth\.role\s*\(\s*\)\s*=\s*'authenticated'(::text)?\s*\)?$/i,
  // Mesmo furo, agora para os dois helpers de tenant-por-tabela: "existe
  // vinculo?" nao e "o vinculo e DESTA linha". `USING (user_empresa_id() IS NOT
  // NULL)` concede toda a tabela a qualquer usuario que tenha pelo menos uma
  // linha em `user_empresas` -- e a forma EXATA do incidente de
  // premiacoes_pagamentos, trocando `auth.uid()` pelo helper. Provado em clone:
  // usuario vinculado so a empresa A lia a linha da empresa B.
  /^\(?\s*(?:public\.)?user_empresa_id\s*\(\s*\)\s+is\s+not\s+null\s*\)?$/i,
  /^\(?\s*exists\s*\(\s*select\s+1\s+from\s+(?:public\.)?get_user_empresa_ids\s*\(\s*\)[^)]*\)\s*\)?$/i,
  /^\(?\s*\(\s*auth\.jwt\s*\(\s*\)\s*->>\s*'role'(::text)?\s*\)\s*=\s*'authenticated'(::text)?\s*\)?$/i,
];

/**
 * Expressões que provam correlação com o solicitante. `empresa_id` sozinho
 * não basta — é preciso amarrar ao usuário autenticado.
 *
 * Sobre os dois últimos: derivar o tenant de uma claim do JWT correlaciona
 * de fato (`get_auth_empresa_id()` lê `app_metadata.empresa_id`, gravável
 * apenas por `service_role`, portanto não forjável pelo titular do token).
 * Este gate mede APENAS ausência de correlação. A discussão sobre a robustez
 * da claim escolhida — `app_metadata` vs. `user_metadata` (este editável pelo
 * próprio usuário) — é responsabilidade do `audit-rls-pii`, que possui a
 * heurística FORGEABLE_CLAIM_RE para isso. Duplicar o julgamento aqui
 * produziria ruído e levaria o time a desligar o gate.
 */
const CORRELACIONADORES = [
  /auth\.uid\s*\(\s*\)/i,
  /\bpertence_a_empresa\b/i,
  /\bget_user_empresas\b/i,
  /\buser_belongs_to_empresa\b/i,
  // Helper canônico (migration 20261002102900): wrappeia
  // user_belongs_to_empresa(auth.uid(), id) OR is_admin(auth.uid()) —
  // ambos já correlacionadores nesta lista.
  /\brls_tenant_or_admin\b/i,
  /\bpode_gerir_rh\b/i,
  /\bpode_gerir_pessoas\b/i,
  /\bsou_o_colaborador\b/i,
  // 20261214160000: helper de tabela-filha criado para quebrar a recursao
  // entre folhas_pagamento e folha_itens. Corpo conferido na migration:
  // `LANGUAGE sql STABLE SECURITY DEFINER` com `search_path` fixo
  // (`pg_catalog, public, pg_temp`), recebe a PK da folha e resolve
  // `folha_itens -> colaboradores` exigindo `c.user_id = auth.uid()` (ou a
  // forma legada `c.id = auth.uid()`). Nao le claim do JWT e nao aceita
  // identificador de tenant do chamador -- correlaciona como `sou_o_colaborador`.
  // Sem o padrao, a policy CORRETA que substituiu a recursiva reprova o gate.
  /\bfolha_do_colaborador\b/i,
  /\bhas_role\b/i,
  /\bis_admin\b/i,
  /\bget_auth_empresa_id\b/i,
  /auth\.jwt\s*\(\s*\)/i,
  // Forma literal da mesma claim que `get_auth_empresa_id()` lê: policy que
  // deriva o tenant direto de `app_metadata.empresa_id` (gravavel apenas por
  // service_role, portanto nao forjavel pelo titular do token) correlaciona de
  // fato -- sem este padrao o gate reprovava a propria policy canonica de
  // INSERT de `logs_sistema` (migration 20260803000000) so por ela nao usar o
  // helper. `user_metadata` NAO casa aqui: aquela e editavel pelo usuario e
  // continua reprovada.
  // (movido para CORRELACIONADOR_EM_STRING: e o unico padrao desta auditoria
  // que precisa do CONTEUDO de um literal de string, e por isso e testado no
  // predicado original, antes da remocao de strings.)
  // Helpers de tabela-filha: recebem a FK do pai e resolvem o tenant lá dentro,
  // sempre amarrando em auth.uid(). Verificados um a um em pg_get_functiondef.
  /\bpcs_pode_ver_plano\b/i,
  /\bpcs_pode_gerir_plano\b/i,
  /\bcandidatura_na_minha_empresa\b/i,
  // 20261112010000: pertence_a_empresa(empresa) AND papel supervisor/coordenador
  // do próprio auth.uid() — os dois já correlacionadores.
  /\bpode_gerir_config_ponto\b/i,
  // Tenant resolvido por TABELA do banco, nao por claim do token. Conferido em
  // pg_get_functiondef no schema reconstruido (09/12/2026): as duas sao
  // `LANGUAGE sql STABLE SECURITY DEFINER` com `search_path` fixo
  // (`pg_catalog, public, pg_temp` na primeira, `public` na segunda) e resolvem
  // `public.user_empresas` por `auth.uid()` -- `user_empresa_id()` devolve uma
  // empresa (`ORDER BY COALESCE(is_default,false) DESC, created_at, id LIMIT 1`)
  // e `get_user_empresa_ids()` devolve o conjunto (`SETOF uuid`). Nao recebem
  // nenhum argumento do chamador, portanto correlacionam MAIS forte que
  // `get_auth_empresa_id()`, que esta lista ja aceita e que depende de uma claim
  // do JWT. Sem os dois padroes o gate reprova a policy canonica de INSERT de
  // `logs_sistema` que a migration 20261203230000 (lote pendente) recria com
  // `WITH CHECK (empresa_id = public.user_empresa_id())` -- uma policy CORRETA
  // reprovada no dia em que o lote for aplicado em producao.
  // Os dois padroes sao necessarios: `\buser_empresa_id\b` nao casa dentro de
  // `get_user_empresa_ids` (o `_` antes e o `s` depois nao sao fronteira).
  /\buser_empresa_id\b/i,
  /\bget_user_empresa_ids\b/i,
  // 20261215140000 (RD:17): `comissao_pode_ajustar(_empresa_id)` e
  // `LANGUAGE sql STABLE SECURITY DEFINER` com `search_path` fixo
  // (`pg_catalog, public, pg_temp`); corpo conferido na migration: exige
  // `public.is_admin(auth.uid())` OU linha em `comissao_percentual_autorizados`
  // com `a.user_id = auth.uid() AND a.revogado_em IS NULL`. Nao le claim do JWT
  // e so aceita o `empresa_id` da propria linha -- correlaciona como
  // `sou_o_colaborador`. Sem o padrao, as duas policies corretas que a lote
  // canonico aplicou em 17/12 reprovam o gate (`comissao_percentual_autz_select`
  // e `comissao_percentual_hist_select`).
  /\bcomissao_pode_ajustar\b/i,
];

/**
 * Único correlacionador cujo padrão depende do CONTEÚDO de um literal de
 * string: a forma literal da claim que `get_auth_empresa_id()` lê. Fica
 * separado porque `irrestrito()` testa os demais correlacionadores num
 * predicado com os literais ESVAZIADOS -- sem essa separação, a policy
 * canônica de INSERT de `logs_sistema` (migration 20260803000000) voltaria a
 * ser reprovada. `user_metadata` continua fora: é editável pelo usuário.
 */
const CORRELACIONADOR_EM_STRING = /'app_metadata'[\s\S]{0,60}->>\s*'empresa_id'/i;

/**
 * Isenções, com justificativa obrigatória.
 * Só entram tabelas cujo conteúdo é institucional e compartilhado de
 * propósito entre tenants. Nunca adicione aqui para "silenciar" o gate.
 */
const ALLOWLIST = new Map([
  [
    'medidas_ciencia_tokens',
    'Ciência de medida disciplinar por link, antes de existir sessão (mesmo ' +
      'padrão de contrato_consultar_por_token). O segredo é o próprio token ' +
      '(coluna token, opaco, gerado no servidor) que o cliente já filtra na ' +
      'query; a policy só soma "ainda não usado, ainda não expirado" — não ' +
      'abre para enumeração porque o predicado nunca é o único filtro. ' +
      'Acesso de RH à listagem tem policy própria escopada por empresa_id.',
  ],
]);

/**
 * Exceções por POLÍTICA (não pela tabela), presas ao comando e ao predicado exatos: se o predicado mudar, a política
 * volta a ser auditada; as outras políticas da tabela seguem auditadas. Mesma exceção de scripts/audit-rls-pii.mjs,
 * aprovada pelo dono em 06/12/2026 — mesmo padrão de token por link de medidas_ciencia_tokens acima.
 */
const POLICY_EXCEPTIONS = new Map([
  [
    'admissao_tokens.anon_select_own_token_via_header',
    {
      cmd: 'SELECT',
      predicado:
        "(token_hash = encode(extensions.digest(COALESCE(((current_setting('request.headers'::text, true))::jsonb ->> " +
        "'x-admissao-token'::text), ''::text), 'sha256'::text), 'hex'::text))",
      motivo:
        'Portal de admissão: candidato sem login (anon) vê só a linha cujo token_hash é o SHA-256 do token do link ' +
        '(uso único, migration 20261203280000); sem o token o predicado é falso.',
    },
  ],
  [
    'cargos.dp_reader_select',
    {
      cmd: 'SELECT',
      predicado: 'true',
      motivo:
        'Role `dp_reader` (medido em producao em 12/12/2026): login proprio (`rolcanlogin=t`), NAO e superuser nem `bypassrls`, e o unico membro e `postgres` — `anon`/`authenticated` nao sao membros, portanto nao existe caminho para `SET ROLE dp_reader` pela API. As duas policies (criadas fora do ledger de migrations, sem registro nenhum no repo) sao o unico mecanismo que deixa o leitor de servico enxergar `cargos`/`colaboradores` de todos os tenants: sem JWT, `USING (true)` e funcionalmente necessario. A exposicao fica limitada a quem detem a senha do dp_reader; `anon` e `authenticated` seguem restritos as policies proprias. Revisar quando o consumidor do dp_reader for documentado ou a role for aposentada.',
    },
  ],
  [
    'colaboradores.dp_reader_select',
    {
      cmd: 'SELECT',
      predicado: 'true',
      motivo:
        'Role `dp_reader` (medido em producao em 12/12/2026): login proprio (`rolcanlogin=t`), NAO e superuser nem `bypassrls`, e o unico membro e `postgres` — `anon`/`authenticated` nao sao membros, portanto nao existe caminho para `SET ROLE dp_reader` pela API. As duas policies (criadas fora do ledger de migrations, sem registro nenhum no repo) sao o unico mecanismo que deixa o leitor de servico enxergar `cargos`/`colaboradores` de todos os tenants: sem JWT, `USING (true)` e funcionalmente necessario. A exposicao fica limitada a quem detem a senha do dp_reader; `anon` e `authenticated` seguem restritos as policies proprias. Revisar quando o consumidor do dp_reader for documentado ou a role for aposentada.',
    },
  ],
  // Conteudo institucional, igual para toda empresa, compartilhado de proposito.
  // So entram na amostra porque o schema reconstruido ganhou `empresa_id` nessas
  // duas tabelas; em producao nenhuma das duas esta no escopo deste gate, e e por
  // isso que o CI passa la e reprovava aqui. Medido em 09/12/2026: `sindicatos`
  // existe em producao com ESTA mesma policy `USING (true)` e 8 colunas, NENHUMA
  // delas `empresa_id` (no reconstruido tem 14, incluindo `empresa_id`);
  // `feriados_brasileiros` NAO EXISTE em producao (5 colunas, so no reconstruido),
  // logo o achado nunca foi exposicao real de dado de tenant.
  // Excecao por POLICY e presa a cmd + predicado: a escrita de `sindicatos`
  // (is_admin) e qualquer policy nova nessas tabelas seguem auditadas, e se o
  // predicado mudar a excecao deixa de valer.
  [
    'sindicatos.Authenticated can read sindicatos',
    {
      cmd: 'SELECT',
      predicado: 'true',
      motivo:
        'Cadastro de sindicatos (CNPJ, codigo sindical, data-base, contribuicao): catalogo de referencia ' +
        'compartilhado entre tenants, como o cabecalho deste gate ja declara. Producao: 8 colunas, sem ' +
        'empresa_id, fora do escopo; reconstruido: 14 colunas, com empresa_id, dentro do escopo.',
    },
  ],
  [
    'feriados_brasileiros.authenticated_read_feriados_brasileiros',
    {
      cmd: 'SELECT',
      predicado: 'true',
      motivo:
        'Calendario de feriados nacionais (data, nome, tipo): mesmo conteudo para toda empresa. Tabela nao ' +
        'existe em producao -- existe apenas no schema reconstruido, com 5 colunas, uma delas empresa_id.',
    },
  ],
]);
const normalizaPredicado = (expr) => (expr ?? '').replace(/\s+/g, ' ').trim();

/**
 * Escopo do gate = tabelas cujo conteúdo pertence a um tenant.
 *
 * Ter a coluna `empresa_id` é o caso fácil. O caso que escapou por muito tempo
 * é a tabela-FILHA: `premiacoes_pagamentos` não tem `empresa_id`, herda o
 * tenant de `premiacoes_campanhas` pela FK. Como o gate original só enxergava
 * a coluna, essas tabelas ficavam fora da amostra — e foi justamente onde
 * `auth.uid() IS NOT NULL` sobreviveu, expondo valores de premiação entre
 * empresas.
 *
 * Por isso o alcance é o fechamento transitivo das FKs até uma tabela com
 * `empresa_id`. `documentos_historico` exige 2 saltos
 * (documentos -> colaboradores), então a profundidade precisa ser > 1. O teto
 * de 4 evita ciclos degenerados e mantém a consulta barata; FKs para `auth.users`
 * ficam de fora porque `auth` não é schema de tenant.
 */
const QUERY = `
-- pg_get_expr (usado por pg_policies) qualifica nomes conforme o search_path
-- da sessão. Vazio preserva auth.uid()/auth.jwt() e evita falsos positivos.
SET search_path = '';

WITH RECURSIVE alcanca_tenant(oid, profundidade) AS (
  -- base: a tabela carrega o próprio tenant
  SELECT c.oid, 0
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'empresa_id' AND NOT a.attisdropped
  -- 'p' = tabela particionada: a política vive no pai e vale para todo acesso por ele
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  UNION
  -- passo: filha que aponta, por FK, para algo que já alcança o tenant
  SELECT fk.conrelid, at.profundidade + 1
  FROM alcanca_tenant at
  JOIN pg_constraint fk ON fk.confrelid = at.oid AND fk.contype = 'f'
  JOIN pg_class c ON c.oid = fk.conrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
  WHERE at.profundidade < 4
)
SELECT
  p.tablename,
  p.policyname,
  p.cmd,
  p.permissive,
  array_to_string(p.roles, ','),
  replace(coalesce(p.qual, ''), E'\\n', ' '),
  replace(coalesce(p.with_check, ''), E'\\n', ' ')
FROM pg_policies p
JOIN pg_class pc ON pc.relname = p.tablename
JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = 'public'
WHERE p.schemaname = 'public'
  AND pc.oid IN (SELECT oid FROM alcanca_tenant)
ORDER BY p.tablename, p.policyname;
`;

function hasDatabase() {
  return Boolean(process.env.PGHOST || process.env.DATABASE_URL || process.env.SUPABASE_DB_URL);
}

function runQuery(sql) {
  const args = ['-Atq', '-F', '\t', '-c', sql];
  const conn = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  // Sem PGHOST o psql cairia num socket local inexistente; nesse caso a URL
  // explícita é a única forma de conexão.
  if (!process.env.PGHOST && conn) args.unshift(conn);
  return execFileSync('psql', args, { encoding: 'utf8' });
}

/**
 * Testes de "está logado?" são retirados do predicado antes de procurar um
 * correlacionador. SEM_CORRELACAO só casa o predicado INTEIRO; sem isto, o
 * mesmo teste na forma initplan `(SELECT auth.uid()) IS NOT NULL` (a que o
 * linter do Supabase recomenda) ou composto com outro termo que não isola
 * (`auth.uid() IS NOT NULL AND empresa_id IS NOT NULL`) passava como
 * correlacionado só por conter `auth.uid()`.
 */
const SO_AUTENTICACAO = [
  /(?:\(\s*select\s+)?auth\.uid\s*\(\s*\)(?:\s+as\s+\w+\s*\))?\s+is\s+not\s+null/gi,
  /(?:\(\s*select\s+)?auth\.jwt\s*\(\s*\)(?:\s+as\s+\w+\s*\))?\s*->>\s*'role'(?:::text)?\s*\)?\s*=\s*'authenticated'/gi,
  // Pelo mesmo motivo do `auth.uid() IS NOT NULL`: "tem vinculo" composto com
  // outro termo que nao isola (`user_empresa_id() IS NOT NULL AND empresa_id IS
  // NOT NULL`) passava como correlacionado so por conter o nome do helper.
  /(?:\(\s*select\s+)?(?:public\.)?user_empresa_id\s*\(\s*\)(?:\s+as\s+\w+\s*\))?\s+is\s+not\s+null/gi,
  /exists\s*\(\s*select\s+1\s+from\s+(?:public\.)?get_user_empresa_ids\s*\(\s*\)[^)]*\)/gi,
];

/**
 * Remove so o parentese que envolve a expressao INTEIRA: `((false))` -> `false`,
 * mas `(a) AND (b)` fica intacto, porque o primeiro `(` fecha antes do fim.
 */
function semParentesesExternos(pred) {
  let p = normalizaPredicado(pred);
  while (p.startsWith('(') && p.endsWith(')')) {
    let nivel = 0;
    let envolveTudo = true;
    for (let i = 0; i < p.length; i += 1) {
      if (p[i] === '(') nivel += 1;
      else if (p[i] === ')') {
        nivel -= 1;
        if (nivel === 0 && i < p.length - 1) {
          envolveTudo = false;
          break;
        }
      }
    }
    if (!envolveTudo) break;
    p = p.slice(1, -1).trim();
  }
  return p;
}

/** Um predicado vazio em política PERMISSIVA equivale a `true`. */
function irrestrito(pred) {
  const p = (pred ?? '').trim();
  if (p === '') return true;
  // `false` nao concede nada: a policy e FECHADA, nao irrestrita. Medido no
  // schema reconstruido (09/12/2026): `auditoria.no_direct_insert`
  // (INSERT, WITH CHECK false) era 1 dos 61 achados deste gate e o unico dessa
  // forma -- ruido que ensina o time a ignorar a saida. A comparacao e com o
  // predicado INTEIRO depois de normalizar espacos e descascar o parentese
  // externo: `COALESCE(x, false)`, `(empresa_id IS NULL) OR false` e qualquer
  // predicado que apenas CONTENHA a palavra seguem auditados.
  if (/^false$/i.test(semParentesesExternos(p))) return false;
  if (SEM_CORRELACAO.some((r) => r.test(p))) return true;

  // TAUTOLOGIA: `OR true` em qualquer posição anula o correlacionador que
  // estiver do outro lado. Sem este teste, `USING (true OR (empresa_id =
  // user_empresa_id()))` e `USING ((empresa_id = user_empresa_id()) OR true)`
  // passavam como correlacionados -- concedendo a tabela inteira. Postgres
  // guarda a árvore de parse da policy e não faz constant-folding no deparse,
  // então o `true` reaparece literal em `pg_policies.qual`: a detecção é
  // exata. As strings são esvaziadas ANTES para que `descricao = 'OR true'`
  // não dispare.
  const semStrings = p.replace(/'(?:[^']|'')*'/g, "''");
  if (/(^|\bor\s+)true\b/i.test(semStrings) || /\btrue\s+or\b/i.test(semStrings)) return true;

  // NOME DENTRO DE STRING não correlaciona: `(empresa_id IS NOT NULL) OR
  // (descricao = 'user_empresa_id')` passava só por conter o nome do helper
  // num literal. Valia para TODOS os correlacionadores (`is_admin`,
  // `has_role`, `pertence_a_empresa`), não só para os novos.
  if (CORRELACIONADOR_EM_STRING.test(p)) return false;
  const semLogin = SO_AUTENTICACAO.reduce((s, r) => s.replace(r, ''), semStrings);
  return !CORRELACIONADORES.some((r) => r.test(semLogin));
}

function main() {
  if (!hasDatabase()) {
    return semAlvo('rls-tenant-open');
  }

  let saida;
  try {
    saida = runQuery(QUERY);
  } catch (err) {
    console.error('[rls-tenant-open] A consulta de auditoria falhou — gate reprovado.');
    console.error(String(err.stderr || err.message).trim());
    return 1;
  }

  const linhas = saida
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => l.split('\t'));

  // Guard de false-green: num sistema em produção, tabelas com empresa_id têm
  // ao menos uma política. 0 linhas indica schema vazio ou permissão ausente.
  if (linhas.length === 0) {
    console.error(
      '[rls-tenant-open] ERRO: consulta retornou 0 políticas em tabelas multi-tenant — ' +
        'schema vazio ou sem permissão em pg_policies.'
    );
    return 1;
  }

  const violacoes = [];
  let avaliadas = 0;

  for (const [tabela, politica, cmd, permissive, roles, qual, withCheck] of linhas) {
    // RESTRICTIVE combina por E: restringe, nunca alarga.
    if ((permissive ?? '').toUpperCase() !== 'PERMISSIVE') continue;
    // service_role atravessa o RLS; a política não é a fronteira aqui.
    const papeis = (roles ?? '')
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);
    if (papeis.length > 0 && papeis.every((r) => r === 'service_role')) continue;
    if (ALLOWLIST.has(tabela)) continue;
    avaliadas++;

    const excecao = POLICY_EXCEPTIONS.get(`${tabela}.${politica}`);
    if (excecao && excecao.cmd === cmd && normalizaPredicado(qual) === excecao.predicado) continue;

    // INSERT usa with_check; os demais usam qual. Para UPDATE/ALL SEM
    // with_check o Postgres reaproveita o qual como check, então avaliar o
    // qual já cobre o caso.
    //
    // EXCEÇÃO MEDIDA, policy `ALL`: ela governa também o INSERT, e no INSERT
    // não existe `USING` -- só o `WITH CHECK` decide. Então
    // `FOR ALL USING (false) WITH CHECK (true)` é INSERT irrestrito com cara
    // de policy fechada, e escapava quando só o `qual` era olhado (provado em
    // clone: INSERT em empresa alheia aceito, ver `rev_probe.b4`). Por isso o
    // `with_check` de uma policy `ALL` é avaliado por conta própria.
    //
    // Por que NÃO vale para UPDATE/DELETE: lá o `USING` já limita QUAIS linhas
    // podem ser afetadas, então um `WITH CHECK` largo não alcança linha de
    // outro tenant. Medido: `notificacoes.notificacoes_update_policy`
    // (`USING (user_id = auth.uid())`, `WITH CHECK (lida IS NOT NULL)`) só
    // deixa o dono mexer na própria notificação -- avaliar o `with_check` dela
    // produziria achado falso. `wc === ''` também não é tratado como
    // irrestrito: nesse caso o Postgres reusa o `qual`, já avaliado.
    const wc = (withCheck ?? '').trim();
    const abreLeitura = irrestrito(cmd === 'INSERT' ? withCheck : qual);
    const abreEscrita = cmd === 'ALL' && wc !== '' && irrestrito(wc);
    const pred = abreEscrita && !abreLeitura ? wc : (cmd === 'INSERT' ? withCheck : qual);
    if (abreLeitura || abreEscrita) {
      violacoes.push({
        tabela,
        politica,
        cmd,
        papeis: papeis.join(',') || 'public',
        pred: (pred ?? '').trim() || '(vazio)',
      });
    }
  }

  if (violacoes.length === 0) {
    console.log(
      `[rls-tenant-open] OK — ${avaliadas} política(s) permissiva(s) em tabelas multi-tenant, todas correlacionadas.`
    );
    return 0;
  }

  console.error(
    `\n[rls-tenant-open] ${violacoes.length} política(s) permissiva(s) irrestrita(s) em tabela multi-tenant:\n`
  );
  for (const v of violacoes) {
    console.error(`  ✗ ${v.tabela}.${v.politica}  [${v.cmd}, roles: ${v.papeis}]`);
    console.error(`      predicado: ${v.pred}`);
  }
  console.error(`
  Políticas PERMISSIVAS se combinam por OU: basta UMA liberar. Uma política
  irrestrita ANULA todas as outras da mesma tabela, inclusive as corretas.

  Antes de "adicionar a política certa", confirme se já existe uma e remova a
  legada:

      SELECT policyname, cmd, qual FROM pg_policies WHERE tablename = '<tabela>';
      DROP POLICY "<legada>" ON public.<tabela>;

  O predicado precisa amarrar ao solicitante, não só mencionar o tenant:

      USING (empresa_id IS NULL OR public.pertence_a_empresa(empresa_id))
`);
  return 1;
}

export { irrestrito, POLICY_EXCEPTIONS };

const SELF = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  process.exit(main());
}
