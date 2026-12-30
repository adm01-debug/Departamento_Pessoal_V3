#!/usr/bin/env node
/**
 * Toda função que grava em tabela usa só colunas que existem e preenche as obrigatórias.
 *
 * O INCIDENTE QUE MOTIVOU ESTE GATE
 * O PostgreSQL aceita criar uma função PL/pgSQL que grava em coluna inexistente: o corpo só é conferido
 * quando roda. `registrar_batida_ponto` foi consertada em julho/2026 e voltou a gravar em três colunas que
 * não existem em setembro e em dezembro, recriada a partir do texto antigo. Bater ponto pela tela falhava
 * em toda chamada. A simulação da migration passava porque a tabela de teste tinha as colunas inventadas.
 *
 * DOIS MODOS, O MESMO LEITOR
 *   padrão      a última definição de cada função em supabase/migrations contra as colunas de
 *               src/integrations/supabase/types.ts, mais as que as próprias migrations criam. Não precisa de
 *               banco: roda na PR, antes de aplicar.
 *   --banco     as funções e as colunas de um banco de verdade (DATABASE_URL, SUPABASE_DB_URL ou PG*).
 *
 * Coluna obrigatória que um gatilho BEFORE INSERT da tabela preenche (`NEW.coluna := ...`) não é cobrada.
 *
 * O QUE NÃO É AVALIADO: SQL montado em texto (EXECUTE) e tabela temporária. Exceção revisada, dentro da
 * função: `-- audit-funcoes-gravacao: ignorar <tabela> <motivo>`.
 *
 * Saída: 0 limpo, 1 com função que falharia ao gravar. `--warn-only` avisa sem reprovar: na PR, o banco de
 * produção ainda não tem o conserto que ela traz.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { semAlvo } from './lib/audit-alvo.mjs';

const RAIZ = resolve(import.meta.dirname, '..');

/**
 * Defeitos conhecidos, com a PR que conserta cada um. Só encolhe: quem entra com o conserto tira a linha.
 * Sem o número da PR ao lado, a verificação reprova. Função nova nunca entra aqui.
 */
export const PENDENTES = new Map([['solicitar_adiantamento_13_ferias', '#2093']]);

/** Apaga comentários e o miolo dos textos entre aspas simples, sem mudar o tamanho. */
export function limpar(sql) {
  let saida = '';
  for (let i = 0; i < sql.length;) {
    const dois = sql.slice(i, i + 2);
    if (dois === '--') {
      const fim = sql.indexOf('\n', i);
      const j = fim < 0 ? sql.length : fim;
      saida += ' '.repeat(j - i);
      i = j;
    } else if (dois === '/*') {
      const fim = sql.indexOf('*/', i + 2);
      const j = fim < 0 ? sql.length : fim + 2;
      saida += sql.slice(i, j).replace(/[^\n]/g, ' ');
      i = j;
    } else if (sql[i] === "'") {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1;
      saida += `'${sql.slice(i + 1, j).replace(/[^\n]/g, ' ')}'`;
      i = j + 1;
    } else {
      saida += sql[i];
      i += 1;
    }
  }
  return saida;
}

const nome = (s) => s.trim().replace(/^"|"$/g, '').toLowerCase();

/** Parte uma lista por vírgula, respeitando parênteses. */
function partes(texto) {
  const lista = [];
  let nivel = 0;
  let atual = '';
  for (const c of texto) {
    if (c === '(' || c === '[') nivel += 1;
    if (c === ')' || c === ']') nivel -= 1;
    if (c === ',' && nivel === 0) {
      lista.push(atual);
      atual = '';
    } else atual += c;
  }
  return [...lista, atual].map((p) => p.trim()).filter(Boolean);
}

/** Trecho até a palavra de parada (ou `;`, ou o parêntese que fecha o comando), no nível de fora. */
function ateParada(texto, parada) {
  let nivel = 0;
  for (let i = 0; i < texto.length; i += 1) {
    if (texto[i] === '(') nivel += 1;
    else if (texto[i] === ')') {
      if (nivel === 0) return texto.slice(0, i);
      nivel -= 1;
    } else if (nivel === 0 && (texto[i] === ';' || (/\s/.test(texto[i]) && parada.test(texto.slice(i + 1))))) {
      return texto.slice(0, i);
    }
  }
  return texto;
}

function colunasDoSet(texto) {
  return partes(ateParada(texto, /^(FROM|WHERE|RETURNING)\b/i)).flatMap((p) => {
    const varias = /^\(([^)]*)\)\s*=/.exec(p);
    if (varias) return varias[1].split(',').map(nome);
    const uma = /^("?\w+"?)\s*(?:\[[^\]]*\]\s*)*(?:\.\s*\w+\s*)?=/.exec(p);
    return uma ? [nome(uma[1])] : [];
  });
}

const TABELA = String.raw`((?:"?\w+"?\s*\.\s*)?"?\w+"?)`;

/** Gravações com lista de colunas: `[{ tipo, tabela, colunas, posicao }]`; tabela sem o schema public. */
export function gravacoes(corpo) {
  const sql = limpar(corpo);
  const achadas = [];
  const tabela = (t) => {
    const [a, b] = t.split('.').map(nome);
    return b === undefined ? a : a === 'public' ? b : null;
  };
  const insere = new RegExp(
    String.raw`\bINSERT\s+INTO\s+${TABELA}\s*(?:AS\s+\w+\s*)?\(([^()]*)\)\s*(?=VALUES|SELECT|WITH|OVERRIDING|\()`,
    'gi'
  );
  for (const m of sql.matchAll(insere)) {
    const t = tabela(m[1]);
    if (!t) continue;
    achadas.push({ tipo: 'INSERT', tabela: t, colunas: m[2].split(',').map(nome).filter(Boolean), posicao: m.index });
    const resto = ateParada(sql.slice(m.index + m[0].length), /^$/);
    const conflito = /\bDO\s+UPDATE\s+SET\s+/i.exec(resto);
    if (conflito) {
      const colunas = colunasDoSet(resto.slice(conflito.index + conflito[0].length));
      achadas.push({ tipo: 'UPDATE', tabela: t, colunas, posicao: m.index });
    }
  }
  const altera = new RegExp(String.raw`\bUPDATE\s+(?:ONLY\s+)?${TABELA}(?:\s+(?:AS\s+)?(?!SET\b)\w+)?\s+SET\s+`, 'gi');
  for (const m of sql.matchAll(altera)) {
    const t = tabela(m[1]);
    if (!t || t === 'set') continue;
    achadas.push({
      tipo: 'UPDATE',
      tabela: t,
      colunas: colunasDoSet(sql.slice(m.index + m[0].length)),
      posicao: m.index,
    });
  }
  return achadas;
}

/**
 * @param {{ nome: string, corpo: string, origem?: string }[]} funcoes
 * @param {Map<string, { colunas: Set<string>, obrigatorias: Set<string> }>} tabelas
 */
export function conferir(funcoes, tabelas) {
  const problemas = [];
  let avaliadas = 0;
  for (const f of funcoes) {
    const ignoradas = new Set(
      [...f.corpo.matchAll(/--\s*audit-funcoes-gravacao:\s*ignorar\s+(\w+)\s+\S/gi)].map((m) => m[1].toLowerCase())
    );
    for (const g of gravacoes(f.corpo)) {
      const t = tabelas.get(g.tabela);
      if (!t || ignoradas.has(g.tabela)) continue;
      avaliadas += 1;
      const faltam = g.colunas.filter((c) => !t.colunas.has(c));
      if (faltam.length)
        problemas.push({ ...f, ...g, motivo: `coluna que não existe: ${[...new Set(faltam)].join(', ')}` });
      const vazias = g.tipo === 'INSERT' ? [...t.obrigatorias].filter((c) => !g.colunas.includes(c)) : [];
      if (vazias.length) problemas.push({ ...f, ...g, motivo: `coluna obrigatória sem valor: ${vazias.join(', ')}` });
    }
  }
  return { problemas, avaliadas };
}

/** Colunas que o corpo de um gatilho preenche. */
export function colunasDoGatilho(corpo) {
  return new Set([...limpar(corpo).matchAll(/\bNEW\s*\.\s*"?(\w+)"?\s*:?=(?!=)/gi)].map((m) => m[1].toLowerCase()));
}

function dispensar(tabelas, preenchidas) {
  for (const [tabela, colunas] of preenchidas) {
    for (const c of colunas) tabelas.get(tabela)?.obrigatorias.delete(c);
  }
  return tabelas;
}

/** Tabelas de types.ts: colunas (Row) e obrigatórias sem valor padrão (Insert sem `?`). */
export function tabelasDosTipos(fonte) {
  const tabelas = new Map();
  const inicio = fonte.indexOf('    Tables: {');
  const fim = fonte.indexOf('\n    Views: {', inicio);
  const trecho = fonte.slice(inicio, fim < 0 ? undefined : fim);
  for (const m of trecho.matchAll(
    /^ {6}(\w+): \{\n {8}Row: \{\n([\s\S]*?)\n {8}\}\n {8}Insert: \{\n([\s\S]*?)\n {8}\}/gm
  )) {
    const chaves = (t, r) => new Set([...t.matchAll(r)].map((k) => k[1].toLowerCase()));
    tabelas.set(m[1].toLowerCase(), {
      colunas: chaves(m[2], /^ {10}"?(\w+)"?\??:/gm),
      obrigatorias: chaves(m[3], /^ {10}"?(\w+)"?:/gm),
    });
  }
  return tabelas;
}

const NAO_E_COLUNA = /^(CONSTRAINT|PRIMARY|UNIQUE|CHECK|FOREIGN|EXCLUDE|LIKE)$/i;

/** Soma as colunas que as migrations criam e tira da lista de obrigatórias as que elas afrouxam. */
export function somarColunas(tabelas, sqls) {
  for (const bruto of sqls) {
    const sql = limpar(bruto);
    for (const m of sql.matchAll(/\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\s*\.\s*)?"?(\w+)"?\s*\(/gi)) {
      const t = tabelas.get(m[1].toLowerCase());
      for (const linha of t ? partes(ateParada(sql.slice(m.index + m[0].length), /^$/)) : []) {
        const c = /^"?(\w+)"?\s+\w/.exec(linha);
        if (c && !NAO_E_COLUNA.test(c[1])) t.colunas.add(c[1].toLowerCase());
      }
    }
    for (const m of sql.matchAll(
      /\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?(?:public\s*\.\s*)?"?(\w+)"?\s+([^;]*)/gi
    )) {
      const t = tabelas.get(m[1].toLowerCase());
      if (!t) continue;
      for (const acao of partes(m[2])) {
        const nova = /^ADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?"?(\w+)"?\s+\w/i.exec(acao);
        if (nova && !NAO_E_COLUNA.test(nova[1])) t.colunas.add(nova[1].toLowerCase());
        const solta = /^ALTER\s+(?:COLUMN\s+)?"?(\w+)"?\s+(?:DROP\s+NOT\s+NULL|SET\s+DEFAULT)/i.exec(acao);
        if (solta) t.obrigatorias.delete(solta[1].toLowerCase());
        const muda = /^RENAME\s+(?:COLUMN\s+)?"?(\w+)"?\s+TO\s+"?(\w+)"?/i.exec(acao);
        if (muda) t.colunas.add(muda[2].toLowerCase());
      }
    }
  }
  return tabelas;
}

const contaParametros = (args) => partes(args.replace(/'[^']*'/g, "''")).length;

/** A última definição de cada função nas migrations, em ordem de versão, e as colunas que os gatilhos preenchem. */
export function funcoesDasMigrations(arquivos) {
  const funcoes = new Map();
  const gatilhos = new Map();
  for (const { arquivo, sql } of arquivos) {
    const passo =
      /\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:"?(\w+)"?\s*\.\s*)?"?(\w+)"?\s*\(|\bDROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?(?:public\.)?"?(\w+)"?|\bCREATE\s+(?:OR\s+REPLACE\s+)?TRIGGER\s+"?([\w ]+?)"?\s+BEFORE\s+(INSERT\b[^;]*?|UPDATE\s+OR\s+INSERT\b[^;]*?)\s+ON\s+(?:public\.)?"?(\w+)"?[^;]*?EXECUTE\s+(?:FUNCTION|PROCEDURE)\s+(?:public\.)?"?(\w+)"?/gi;
    for (const m of sql.matchAll(passo)) {
      if (m[3]) {
        for (const chave of [...funcoes.keys()]) if (chave.split('/')[0] === m[3].toLowerCase()) funcoes.delete(chave);
      } else if (m[7]) {
        const t = m[6].toLowerCase();
        gatilhos.set(t, (gatilhos.get(t) ?? new Set()).add(m[7].toLowerCase()));
      } else if (!m[1] || m[1].toLowerCase() === 'public') {
        const args = ateParada(sql.slice(m.index + m[0].length), /^$/);
        const depois = sql.slice(m.index + m[0].length + args.length);
        const abre = /\bAS\s+(\$\w*\$)/i.exec(depois);
        if (!abre) continue;
        const corpoIni = abre.index + abre[0].length;
        const corpo = depois.slice(corpoIni, depois.indexOf(abre[1], corpoIni));
        const n = m[2].toLowerCase();
        const argumentos = contaParametros(args);
        funcoes.set(`${n}/${argumentos}`, { nome: n, argumentos, corpo, origem: arquivo });
      }
    }
  }
  const corpoDe = (n) => [...funcoes.values()].filter((f) => f.nome === n).map((f) => f.corpo);
  const preenchidas = new Map(
    [...gatilhos].map(([t, nomes]) => [
      t,
      new Set([...nomes].flatMap(corpoDe).flatMap((c) => [...colunasDoGatilho(c)])),
    ])
  );
  return { funcoes: [...funcoes.values()], preenchidas };
}

/** Quantos argumentos tem cada versão das funções em types.ts, que é gerado do banco. */
export function argumentosDosTipos(ts) {
  const versoes = new Map();
  const bloco = ts.slice(Math.max(0, ts.indexOf('\n    Functions: {')));
  for (const [, nome, corpo] of bloco.matchAll(/^ {6}(\w+):([\s\S]*?)(?=^ {6}\w+:|^ {4}\})/gm)) {
    const contagens = [...corpo.matchAll(/\bArgs: (?:never|\{([^}]*)\})/g)].map(
      (a) => (a[1]?.match(/\w+\??:/g) ?? []).length
    );
    if (contagens.length) versoes.set(nome.toLowerCase(), new Set(contagens));
  }
  return versoes;
}

/** Tira a versão antiga que o banco não tem mais: outra, com o número de argumentos que está nos tipos, ficou no lugar. */
export function soAsQueExistem(funcoes, versoes) {
  const noBanco = (f) => versoes.get(f.nome)?.has(f.argumentos);
  return funcoes.filter((f) => noBanco(f) || !funcoes.some((outra) => outra.nome === f.nome && noBanco(outra)));
}

function lerRepositorio() {
  const pasta = resolve(RAIZ, 'supabase/migrations');
  const arquivos = readdirSync(pasta)
    .filter((n) => n.endsWith('.sql') && !n.endsWith('.verify.sql') && /^\d/.test(n))
    .sort()
    .map((arquivo) => ({ arquivo, sql: readFileSync(resolve(pasta, arquivo), 'utf8') }));
  const { funcoes, preenchidas } = funcoesDasMigrations(arquivos);
  const tipos = readFileSync(resolve(RAIZ, 'src/integrations/supabase/types.ts'), 'utf8');
  const tabelas = somarColunas(
    tabelasDosTipos(tipos),
    arquivos.map((a) => a.sql)
  );
  return { funcoes: soAsQueExistem(funcoes, argumentosDosTipos(tipos)), tabelas: dispensar(tabelas, preenchidas) };
}

const CONSULTA = `SELECT json_build_object(
  'colunas', (SELECT json_agg(json_build_array(c.relname, a.attname, a.attnotnull AND NOT a.atthasdef AND a.attidentity = ''))
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND a.attnum > 0 AND NOT a.attisdropped),
  'gatilhos', (SELECT json_agg(json_build_array(c.relname, p.prosrc))
    FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
   WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace AND t.tgtype & 6 = 6),
  'funcoes', (SELECT json_agg(json_build_object('nome', p.oid::regprocedure::text, 'corpo', p.prosrc))
    FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prokind IN ('f', 'p')
     AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')))`;

/** Mesmo formato de `lerRepositorio`, a partir da resposta da CONSULTA. */
export function lerResposta({ colunas, gatilhos, funcoes }) {
  const tabelas = new Map();
  for (const [t, c, obrigatoria] of colunas ?? []) {
    if (!tabelas.has(t)) tabelas.set(t, { colunas: new Set(), obrigatorias: new Set() });
    tabelas.get(t).colunas.add(c);
    if (obrigatoria) tabelas.get(t).obrigatorias.add(c);
  }
  return {
    funcoes: funcoes ?? [],
    tabelas: dispensar(
      tabelas,
      (gatilhos ?? []).map(([t, corpo]) => [t, colunasDoGatilho(corpo)])
    ),
  };
}

function lerBanco() {
  // Só leitura, e desiste cedo: esta verificação não pode pesar no banco de produção.
  const args = ['-X', '-Atq', '-v', 'ON_ERROR_STOP=1'];
  for (const c of [
    'BEGIN READ ONLY',
    "SET LOCAL statement_timeout = '20s'",
    "SET LOCAL lock_timeout = '2s'",
    CONSULTA,
    'COMMIT',
  ]) {
    args.push('-c', c);
  }
  const conn = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!process.env.PGHOST && conn) args.unshift(conn);
  return lerResposta(
    JSON.parse(
      execFileSync('psql', args, {
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
        env: { ...process.env, PGCONNECT_TIMEOUT: '10' },
      })
    )
  );
}

function main() {
  const banco = process.argv.includes('--banco');
  if (banco && !(process.env.PGHOST || process.env.DATABASE_URL || process.env.SUPABASE_DB_URL))
    return semAlvo('funcoes-gravacao');
  const semPr = [...PENDENTES].filter(([, pr]) => !/^#\d+$/.test(pr)).map(([n]) => n);
  if (semPr.length) {
    console.error(`[funcoes-gravacao] Defeito conhecido sem o número da PR que conserta: ${semPr.join(', ')}`);
    return 1;
  }
  let lido;
  try {
    lido = banco ? lerBanco() : lerRepositorio();
  } catch (erro) {
    // psql sai com 2 quando não conecta ou a conexão cai. Banco fora do ar não é defeito do código: avisa, e
    // diz que nada foi conferido. Erro de SQL continua reprovando.
    if (banco && erro.status === 2) {
      console.warn('::warning::[funcoes-gravacao] NAO AUDITADO — sem conexão com o banco; nada foi verificado.');
      return 0;
    }
    console.error('[funcoes-gravacao] A leitura falhou — gate reprovado.');
    console.error(String(erro.stderr || erro.message).trim());
    return 1;
  }
  const { problemas: todos, avaliadas } = conferir(lido.funcoes, lido.tabelas);
  const curto = (p) => p.nome.split('(')[0];
  const problemas = todos.filter((p) => !PENDENTES.has(curto(p)));
  const conhecidos = new Set(todos.map(curto).filter((n) => PENDENTES.has(n)));
  for (const n of conhecidos) console.log(`[funcoes-gravacao] conhecido: ${n}, conserto na ${PENDENTES.get(n)}`);
  if (avaliadas === 0) {
    console.error(
      '[funcoes-gravacao] ERRO: nenhuma gravação avaliada — leitura vazia ou alvo errado. Falso verde bloqueado.'
    );
    return 1;
  }
  if (problemas.length === 0) {
    console.log(
      `[funcoes-gravacao] OK — ${avaliadas} gravações em ${lido.funcoes.length} funções usam só colunas que existem.`
    );
    return 0;
  }
  for (const p of problemas) {
    console.error(`  ✖ ${p.nome}${p.origem ? ` (${p.origem})` : ''}: ${p.tipo} em ${p.tabela}, ${p.motivo}`);
  }
  console.error(
    `[funcoes-gravacao] ${problemas.length} gravação(ões) falhariam em toda chamada. Confira o nome da coluna em types.ts.`
  );
  return process.argv.includes('--warn-only') ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
