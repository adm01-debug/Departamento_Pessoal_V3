/**
 * ============================================================================
 * E069 — Seletor de empresa consolidado em components/layout/EmpresaSelector.
 *
 * Guardas da consolidação e da Etapa 105 do QA:
 *   1. a conta sem empresa recebe só orientação (role="status"), sem botão/link
 *      que escreva em banco ou leve a rota sem permissão;
 *   2. existe uma única `function EmpresaSelector` em src (o antigo
 *      components/empresa/EmpresaSelector foi absorvido, não duplicado);
 *   3. o AppSidebar importa o seletor do layout.
 * ============================================================================
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = resolve(__dirname, '..', '..', '..', '..');
const ler = (caminho: string) => readFileSync(resolve(RAIZ, caminho), 'utf8');

describe('EmpresaSelector — consolidação E069 / Etapa 105', () => {
  it('conta sem empresa só recebe orientação, sem ação que escreve em banco', () => {
    const src = ler('src/components/layout/EmpresaSelector.tsx');
    const inicio = src.indexOf('if (!empresaAtual) {');
    const fim = src.indexOf('return (', src.indexOf('role="status"'));
    expect(inicio, 'bloco if (!empresaAtual) não encontrado').toBeGreaterThan(-1);
    expect(fim, 'fim do bloco de aviso não encontrado').toBeGreaterThan(inicio);
    const bloco = src.slice(inicio, fim);
    expect(bloco).toContain('role="status"');
    expect(bloco).toContain('não está vinculada a nenhuma empresa');
    expect(bloco).toContain('administrador do RH');
    expect(bloco).not.toContain('onClick');
    expect(bloco).not.toContain('<Link');
    expect(bloco).not.toContain('<button');
    expect(bloco).not.toContain('supabase');
    expect(bloco).not.toContain('/empresas/novo');
  });

  it('existe uma única declaração de EmpresaSelector em src', () => {
    const arquivos: string[] = [];
    const visitar = (dir: string) => {
      for (const nome of readdirSync(dir)) {
        const completo = resolve(dir, nome);
        if (statSync(completo).isDirectory()) visitar(completo);
        else if (/\.tsx?$/.test(nome)) arquivos.push(completo);
      }
    };
    visitar(resolve(RAIZ, 'src'));
    const declaracoes = arquivos
      .filter((f) => !f.includes('__tests__') && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'))
      .flatMap((f) =>
        readFileSync(f, 'utf8')
          .split('\n')
          .map((linha, i) => ({ f, i: i + 1, linha }))
          .filter(({ linha }) => /function\s+EmpresaSelector\b/.test(linha))
      );
    expect(declaracoes.map((d) => `${d.f}:${d.i}`)).toHaveLength(1);
  });

  it('o componente duplicado antigo não existe mais', () => {
    expect(existsSync(resolve(RAIZ, 'src/components/empresa/EmpresaSelector.tsx'))).toBe(false);
  });

  it('AppSidebar consome o seletor do layout e renderiza o EmpresaSwitcher', () => {
    const src = ler('src/components/layout/AppSidebar.tsx');
    expect(src).toContain('@/components/layout/EmpresaSelector');
    expect(src).not.toContain('@/components/empresa/EmpresaSelector');
    expect(src).toContain('EmpresaSwitcher');
  });
});
