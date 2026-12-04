import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const fonte = readFileSync(resolve(process.cwd(), 'src/pages/EmpresaFormPage.tsx'), 'utf-8');

describe('EmpresaFormPage — "Empresa Ativa" é controle, não indicador (QA 168)', () => {
  it('ligar o interruptor grava `ativa` no formulário', () => {
    expect(fonte).toContain("onCheckedChange={(v) => setValue('ativa', v");
    expect(fonte).toContain("checked={watch('ativa')}");
  });

  it('o ícone decorativo não é mais o único elemento do bloco', () => {
    expect(fonte).toMatch(/<Switch[\s\S]{0,200}aria-label="Empresa ativa"/);
  });

  it('não usa o nome `ativo` (a coluna de empresas é `ativa`)', () => {
    expect(fonte).not.toContain("'ativo'");
  });
});

describe('ColaboradorFormPage — departamento inativo (QA 169)', () => {
  const form = readFileSync(resolve(process.cwd(), 'src/pages/ColaboradorFormPage.tsx'), 'utf-8');

  it('o seletor de cadastro só lista ativos', () => {
    expect(form).toContain('apenasAtivos: true');
  });

  it('preserva o departamento atual do colaborador mesmo que esteja inativo', () => {
    expect(form).toContain("getValues('departamento')");
    expect(form).toContain('options={opcoesDepartamento}');
  });
});
