#!/usr/bin/env node
/**
 * Etapa 269 do QA (achado TS-12) — portão das specs somente-leitura.
 *
 * O job `playwright-readonly` roda no SHA da PR com as credenciais da
 * identidade E2E, que tem escrita no projeto canônico. Isso só é aceitável
 * porque as specs em `e2e/authenticated-readonly/` não escrevem nada. Este
 * script prova essa premissa a cada execução: se alguém mover para cá uma
 * spec que clica em salvar/gerar/excluir (ou chama a API por POST/PUT/PATCH/
 * DELETE), o job falha antes do Playwright rodar.
 *
 * Escopo: apenas os padrões de ESCRITA. Navegação, `getByRole('link').click()`
 * e assertions são permitidas e não são sinalizadas.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const DIR = 'e2e/authenticated-readonly';

/** Ações que gravam estado no canônico. */
const PADROES_ESCRITA = [
  // Chamadas diretas de mutação à API/RPC do Supabase.
  { re: /\.(insert|update|upsert|delete)\s*\(/, desc: 'mutação de tabela Supabase' },
  { re: /\.rpc\s*\(\s*['"`](?!.*(get|list|listar|consulta|buscar|select))/i, desc: 'chamada de RPC de escrita' },
  { re: /method:\s*['"`](POST|PUT|PATCH|DELETE)['"`]/i, desc: 'requisição HTTP de escrita' },
  { re: /request\.(post|put|patch|delete)\s*\(/i, desc: 'request de escrita do Playwright' },
  // Clique em botão cujo nome indica gravação.
  {
    re: /getByRole\(\s*['"`]button['"`][\s\S]{0,120}?(salvar|gerar\b|excluir|deletar|remover|enviar|aprovar|reprovar|criar|cadastrar|confirmar|importar|transmitir|assinar|pagar|processar)/i,
    desc: 'clique em botão de gravação',
  },
  { re: /\.fill\s*\([\s\S]{0,200}?getByRole\(\s*['"`]button['"`]/i, desc: 'preenchimento seguido de submit' },
  // Chaves de storage/estado de fluxo que só fazem sentido em spec que grava.
  { re: /test\.use\s*\(\s*\{\s*storageState/i, desc: 'override de sessão (spec deve usar a do projeto)' },
];

function arquivos(dir) {
  const saida = [];
  for (const nome of readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) saida.push(...arquivos(p));
    else if (nome.endsWith('.spec.ts')) saida.push(p);
  }
  return saida;
}

let falhas = 0;
let total = 0;

let specs;
try {
  specs = arquivos(DIR);
} catch (e) {
  console.error(`::error::Diretório ${DIR} não encontrado — o job somente-leitura não tem o que rodar.`);
  process.exit(1);
}

if (specs.length === 0) {
  console.error(`::error::Nenhuma spec em ${DIR}/ — o check obrigatório passaria sem testar nada.`);
  process.exit(1);
}

for (const arquivo of specs) {
  total += 1;
  const linhas = readFileSync(arquivo, 'utf8').split(/\r?\n/);
  // Remove comentários de linha para não sinalizar documentação que cita o padrão.
  const conteudo = linhas.map((l) => l.replace(/^\s*\/\/.*$/, '')).join('\n');

  for (const { re, desc } of PADROES_ESCRITA) {
    const m = conteudo.match(re);
    if (!m) continue;
    const antes = conteudo.slice(0, m.index ?? 0);
    const linha = antes.split('\n').length;
    console.error(`::error file=${arquivo},line=${linha}::${desc} em spec somente-leitura — mova para e2e/authenticated/.`);
    falhas += 1;
  }
}

if (falhas > 0) {
  console.error(`\n${falhas} violação(ões) em ${total} spec(s) somente-leitura.`);
  process.exit(1);
}

console.log(`guarda somente-leitura: ${total} spec(s) verificada(s), nenhuma escrita encontrada.`);
