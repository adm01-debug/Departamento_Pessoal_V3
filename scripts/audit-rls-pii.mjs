#!/usr/bin/env node
/**
 * Gate de regressão de RLS: políticas sobre tabelas com PII precisam
 * correlacionar com o usuário (`auth.uid()`) ou com o escopo de empresa.
 *
 * Contexto dos incidentes que motivaram este gate:
 * - 19 tabelas com política `USING (true)` expondo PII e dados bancários;
 * - políticas legadas atribuídas à role `public` (que inclui `anon`) em
 *   `vagas`, `cnab_remessas` e `audit_log`;
 * - predicados que "pareciam" seguros mas testavam claim do próprio JWT
 *   (`auth.jwt() ->> 'role' = 'service_role'`), controlada por quem emite o token.
 *
 * Nenhum desses casos é acusado pelo Postgres nem pelo typecheck: a política
 * é sintaticamente válida e o app funciona. Só um leitor humano — ou este
 * gate — percebe que o predicado não isola ninguém.
 *
 * ESTRATÉGIA
 * 1. Identifica tabelas com PII por heurística de nome de coluna (CPF, PIS,
 *    salário, conta bancária, endereço, biometria, token, ...).
 * 2. Expande o predicado da política inlineando o corpo das funções `public`
 *    que ele invoca. Isso é essencial: `pcs_pode_ver_plano(plano_id)` parece
 *    opaco, mas seu corpo correlaciona por empresa — reprovar isso seria
 *    ruído que leva o time a desligar o gate.
 * 3. Reprova quando, após a expansão, o predicado não contém NENHUM
 *    correlacionador de tenant/usuário, ou quando a política alcança `anon`.
 *
 * A profundidade de inlining é limitada (MAX_DEPTH) para evitar recursão
 * infinita em funções mutuamente recursivas.
 *
 * Saída: 0 quando limpo, 1 quando há regressão. Sem banco acessível encerra
 * em 0 avisando — um gate que não pôde rodar não deve reprovar o build, mas
 * também não deve se declarar aprovado em silêncio.
 */

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { semAlvo } from './lib/audit-alvo.mjs';

/** Profundidade máxima de inlining de funções dentro de um predicado. */
const MAX_DEPTH = 3;

/**
 * Colunas que caracterizam PII / dado sensível sob LGPD e sigilo bancário.
 * Deliberadamente amplo: um falso positivo custa uma linha de allowlist,
 * um falso negativo custa um vazamento.
 */
const PII_COLUMN_RE =
  '(cpf|^rg$|rg_numero|pis|pasep|ctps|salario|remuneracao|vencimento_liquido|' +
  'conta_bancaria|numero_conta|agencia|chave_pix|iban|email|telefone|celular|' +
  'endereco|logradouro|cep|data_nascimento|nome_mae|nome_pai|passaporte|' +
  'titulo_eleitor|cnh|biometri|senha|password|token|secret)';

/**
 * Expressões que comprovam correlação com o solicitante.
 * `empresa_id` sozinho NÃO entra aqui: `empresa_id IS NOT NULL` correlaciona
 * com nada. Exigimos o vínculo com o usuário autenticado.
 */
const TENANT_CORRELATORS = [
  /auth\.uid\s*\(\s*\)/i,
  /\bget_user_empresas\b/i,
  /\bpertence_a_empresa\b/i,
  /\bhas_role\b/i,
  /\bis_admin\b/i,
];

/**
 * Anti-padrão: derivar o tenant de uma claim arbitrária do próprio JWT.
 * A claim é escrita por quem emite/edita o token (user_metadata é editável
 * pelo próprio usuário via API de auth), então o predicado só "parece"
 * isolar. `auth.uid()` é a única parte do token verificada pelo banco.
 * Detectado ANTES dos correlacionadores, porque uma política pode conter
 * `auth.uid()` num ramo e a claim forjável em outro, unidos por OR.
 */
// `(?:\s+as\s+\w+\s*\))?` cobre a forma initplan: `(select auth.jwt()) ->> 'x'`
// é decompilado como `( SELECT auth.jwt() AS jwt) ->> 'x'::text`.
const FORGEABLE_CLAIM_RE =
  /auth\.jwt\s*\(\s*\)(?:\s+as\s+\w+\s*\))?\s*(->>?|#>>?)|current_setting\s*\(\s*'request\.jwt/i;

/**
 * Acesso a uma claim que o banco valida e que, portanto, não é forjável.
 * Casa o ACESSO inteiro (e tolera o espaço que o Postgres põe após `->>`),
 * para ser descontado ocorrência a ocorrência — ver usesForgeableClaim.
 */
const TRUSTED_CLAIM_RE =
  /(?:auth\.jwt\s*\(\s*\)(?:\s+as\s+\w+\s*\))?|current_setting\s*\(\s*'request\.jwt\.claims'[^)]*\)\s*\)?(?:::\w+)?)\s*->>\s*'(?:sub|aud|exp|iat|iss)'/gi;

/**
 * Tabelas isentas, com justificativa obrigatória.
 * Regra de manutenção: só entram tabelas de REFERÊNCIA compartilhada, cujo
 * conteúdo é institucional e não descreve nenhuma pessoa natural. Nunca
 * adicione aqui uma tabela para "silenciar" o gate.
 */
const ALLOWLIST = new Map([
  [
    'sindicatos',
    'Cadastro institucional de sindicatos (CNPJ, telefone e e-mail da entidade). ' +
      'Dado público de contato da pessoa jurídica, compartilhado entre tenants — não é PII de colaborador.',
  ],
  ['cid10', 'Tabela de referência da CID-10 (OMS). Conteúdo público e imutável, sem vínculo com pessoa.'],
  ['nacionalidades', 'Domínio de referência do eSocial. Lista fechada de códigos, sem vínculo com pessoa.'],
  ['etnias', 'Domínio de referência do eSocial. Lista fechada de códigos, sem vínculo com pessoa.'],
]);

/**
 * Exceções por POLÍTICA (não por tabela), presas ao comando e ao predicado exatos. Se o predicado mudar, a exceção
 * deixa de valer e a política volta a ser auditada; as outras políticas da tabela seguem auditadas normalmente.
 * Aprovada pelo dono em 06/12/2026.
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
        'Portal de admissão: o candidato não tem login (anon) e abre o link com o token. A linha só é visível a quem ' +
        'manda no cabeçalho x-admissao-token o token cujo SHA-256 está gravado (uso único, migration ' +
        '20261203280000); sem o token o predicado é falso. O isolamento é pelo segredo do link, não por auth.uid().',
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
]);

/** Predicado como sai da query (`qual | with_check`), sem espaços repetidos e sem o ` |` final de with_check vazio. */
const normalizaPredicado = (expr) =>
  expr
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*\|\s*$/, '');

const QUERY = `
-- Torna a decompilação de pg_policies determinística e mantém auth.uid()
-- qualificado; com search_path padrão ele pode aparecer apenas como uid().
SET search_path = '';

WITH pii_tables AS (
  -- Codex review (P1, PR #238): information_schema.columns só lista colunas
  -- de tabelas em que o role atual tem ALGUM privilégio concedido (regra do
  -- padrão SQL, aplicada pelo Postgres). ci_auditor (W23/W24) não tem
  -- NENHUM privilégio em public -- a CTE ficava sempre vazia e este gate
  -- reportava sucesso sem checar nenhuma policy. pg_attribute/pg_class são
  -- catálogo puro (pg_catalog): visíveis para qualquer role com USAGE em
  -- pg_catalog, sem o filtro de privilégio por objeto do information_schema.
  SELECT DISTINCT pc.relname AS table_name
  FROM pg_attribute a
  JOIN pg_class pc ON pc.oid = a.attrelid
  JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = 'public'
  -- 'p' = tabela particionada: a política vive no pai e vale para todo acesso por ele
  WHERE pc.relkind IN ('r', 'p')
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND a.attname ~* '${PII_COLUMN_RE}'
)
SELECT
  p.tablename,
  p.policyname,
  p.cmd,
  array_to_string(p.roles, ','),
  replace(coalesce(p.qual, '') || ' | ' || coalesce(p.with_check, ''), E'\\n', ' '),
  -- 'PERMISSIVE' | 'RESTRICTIVE' (pg_policies.permissive). Regra RESTRICTIVE só
  -- TIRA acesso; nunca concede. Sozinha, ela não abre a tabela — por isso não
  -- exige escopo por empresa/usuário (ver o loop em main()).
  -- p.permissive é text ('PERMISSIVE'/'RESTRICTIVE'), não boolean: CASE WHEN
  -- direto sobre ele estoura "argument of CASE/WHEN must be type boolean".
  CASE WHEN p.permissive = 'RESTRICTIVE' THEN 'RESTRICTIVE' ELSE 'PERMISSIVE' END
FROM pg_policies p
JOIN pii_tables t ON t.table_name = p.tablename
WHERE p.schemaname = 'public'
ORDER BY p.tablename, p.policyname;
`;

/** Corpo de todas as funções de `public`, para inlining dos predicados. */
const FUNCTIONS_QUERY = `
SELECT p.proname, replace(p.prosrc, E'\\n', ' ')
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.prokind = 'f';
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

function parseRows(output, arity) {
  return output
    .split('\n')
    .map((line) => line.replace(/\r$/, ''))
    .filter((line) => line.trim().length > 0)
    .map((line) => line.split('\t'))
    .filter((cols) => cols.length >= arity);
}

/**
 * Substitui chamadas a funções de `public` pelo respectivo corpo, para que a
 * checagem enxergue a correlação real por trás de um helper.
 */
function inlineFunctions(expression, bodies, depth = 0) {
  if (depth >= MAX_DEPTH) return expression;
  let expanded = expression;
  let changed = false;
  for (const [name, body] of bodies) {
    const call = new RegExp(`\\b${name}\\s*\\(`, 'i');
    if (call.test(expanded)) {
      expanded += ` /*${name}*/ ${body}`;
      changed = true;
    }
  }
  return changed ? inlineFunctions(expanded, bodies, depth + 1) : expanded;
}

function isCorrelated(expression) {
  return TENANT_CORRELATORS.some((re) => re.test(expression));
}

function usesForgeableClaim(expression) {
  // `auth.jwt() ->> 'sub'` é equivalente a auth.uid() e é verificado pelo
  // banco; só as claims livres (empresa_id, role, tenant, ...) são o problema.
  // Desconta cada acesso confiável e julga o que sobra: uma claim confiável
  // num ramo não pode absolver uma claim livre em outro.
  return FORGEABLE_CLAIM_RE.test(expression.replace(TRUSTED_CLAIM_RE, ''));
}

/**
 * Decide o veredito de UMA política sobre tabela com PII.
 * Separado para que os testes possam provar a regra sem banco:
 * - PERMISSIVE sem escopo (nem auth.uid() nem empresa) reprova — ela CONCEDE
 *   acesso a linha alheia;
 * - RESTRICTIVE sem escopo não reprova por isso — ela só RETIRA linhas que
 *   outras políticas já permitiram (ver comentário no loop de main()). Claim
 *   forjável continua reprovada para os dois tipos: pode cooperar com outra
 *   regra para liberar o que não deveria.
 */
function policyViolation({ cmd, kind, rawExpr, expanded }) {
  const restritiva =
    String(kind ?? '')
      .trim()
      .toUpperCase() === 'RESTRICTIVE';
  const correlated = isCorrelated(expanded);
  const entry = { tablename: '', policyname: '', cmd, kind, expr: rawExpr };
  if (usesForgeableClaim(expanded)) {
    return {
      ...entry,
      reason:
        'deriva o tenant de uma claim livre do JWT (auth.jwt() / request.jwt) — ' +
        'essa claim não é verificada pelo banco e é influenciável pelo próprio usuário',
    };
  }
  if (!correlated && !restritiva) {
    return {
      ...entry,
      reason: 'predicado não correlaciona com auth.uid() nem com o escopo de empresa',
    };
  }
  return null;
}

function main() {
  if (!hasDatabase()) {
    return semAlvo('rls-pii');
  }

  let policyOutput;
  let functionOutput;
  try {
    policyOutput = runQuery(QUERY);
    functionOutput = runQuery(FUNCTIONS_QUERY);
  } catch (error) {
    // Havendo alvo configurado, erro de rede e erro SQL impedem o veredito.
    console.error('[rls-pii] A consulta de auditoria falhou — gate reprovado.');
    console.error(String(error.stderr || error.message).trim());
    return 1;
  }

  // O corpo pode conter TAB (indentação), que é também o separador de campos:
  // reagrupa tudo após o nome, senão o helper era truncado no primeiro TAB.
  const bodies = parseRows(functionOutput, 2).map(([name, ...src]) => [name, src.join(' ')]);

  // Guard: banco respondeu mas sem nenhuma função pública → schema vazio ou
  // sem SELECT em pg_proc; o inlining fica cego e pode deixar passar violações.
  if (bodies.length === 0) {
    console.warn(
      '[rls-pii] Aviso: 0 funções públicas — inlining de predicados desativado. Verifique permissão em pg_proc.'
    );
  }

  /** Reprovam o build: a PII fica de fato acessível a quem não deveria. */
  const violations = [];
  /** Não reprovam: higiene de política, sem exposição comprovada. */
  const warnings = [];
  let inspected = 0;

  for (const [tablename, policyname, cmd, roles, rawExpr, kind] of parseRows(policyOutput, 6)) {
    if (ALLOWLIST.has(tablename)) continue;
    inspected += 1;

    const entry = { tablename, policyname, kind, expr: rawExpr };

    const excecao = POLICY_EXCEPTIONS.get(`${tablename}.${policyname}`);
    if (excecao && excecao.cmd === cmd && normalizaPredicado(rawExpr) === excecao.predicado) continue;

    const roleList = roles
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);
    const reachesAnon = roleList.includes('anon') || roleList.includes('public');

    // INSERT não tem USING; o predicado relevante é o WITH CHECK. A expressão
    // concatenada já cobre os dois casos.
    const expanded = inlineFunctions(rawExpr, bodies);
    const correlated = isCorrelated(expanded);
    const violation = policyViolation({ cmd, kind, rawExpr: normalizaPredicado(rawExpr), expanded });

    if (violation) {
      violations.push({ ...entry, ...violation, policyname });
      continue;
    }

    // Predicado correlacionado + role `public`: `anon` tem auth.uid() nulo, então
    // o predicado já retorna falso e NÃO há exposição. Fica como aviso porque
    // `TO authenticated` é defesa em profundidade e evita que uma edição futura
    // do predicado transforme isso em vazamento silencioso.
    if (reachesAnon) {
      warnings.push({
        ...entry,
        reason: `atribuída à role "${roleList.join(', ')}" (inclui anon); restrinja para "authenticated"`,
      });
    }
  }

  // Guard de false-green: com alvo conectado, 0 políticas auditadas nunca é
  // "tudo correlacionado" — é schema vazio/alvo errado, heurística de PII
  // desatualizada ou tabelas com PII silenciosamente movidas para o ALLOWLIST.
  // Reprova, como os gates irmãos (least-privilege, tenant-open, secdef).
  if (inspected === 0) {
    console.error(
      '[rls-pii] ERRO: 0 políticas sobre tabelas com PII auditadas — schema vazio ou alvo errado; ' +
        'revise também a heurística PII_COLUMN_RE e o ALLOWLIST. Falso verde bloqueado.'
    );
    return 1;
  }

  for (const w of warnings) {
    console.warn(`[rls-pii] aviso — ${w.tablename}."${w.policyname}" (${w.cmd}): ${w.reason}`);
  }

  if (violations.length === 0) {
    console.log(
      `[rls-pii] OK — ${inspected} política(s) sobre tabelas com PII, todas correlacionadas ` +
        `(${warnings.length} aviso(s) não bloqueante(s)).`
    );
    return 0;
  }

  console.error(`\n[rls-pii] ${violations.length} política(s) sobre PII sem isolamento comprovado:\n`);
  for (const v of violations) {
    console.error(`  ✖ ${v.tablename}."${v.policyname}" (${v.cmd})`);
    console.error(`      ${v.reason}`);
    console.error(`      predicado: ${v.expr.trim().slice(0, 200)}`);
  }
  console.error(
    '\n  Correção: escope a política com public.pertence_a_empresa(empresa_id) ou\n' +
      '  com auth.uid(), e restrinja a role para "authenticated".\n' +
      '  Tabela de referência sem PII de pessoa? Justifique na ALLOWLIST de scripts/audit-rls-pii.mjs.\n'
  );
  return 1;
}

const SELF = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  process.exit(main());
}

export { policyViolation, QUERY, isCorrelated, usesForgeableClaim, inlineFunctions, parseRows };
