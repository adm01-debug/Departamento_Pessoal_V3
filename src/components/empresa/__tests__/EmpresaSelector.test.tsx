// Etapa 105 do QA: usuario sem empresa precisa de orientacao, nao de botao morto.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = readFileSync(resolve(__dirname, '../EmpresaSelector.tsx'), 'utf-8');

describe('seletor de empresa sem vínculo (Etapa 105)', () => {
  it('não mostra mais o botão desabilitado "Nenhuma Empresa"', () => {
    expect(src).not.toContain('Nenhuma Empresa\n');
  });

  it('orienta o usuário a pedir liberação ao RH', () => {
    expect(src).toContain('vinculada a nenhuma empresa');
    expect(src).toContain('administrador do RH');
  });

  it('não oferece ação que escreve em banco', () => {
    const bloco = src.slice(src.indexOf('empresasVisiveis.length === 0'), src.indexOf('empresasVisiveis.length === 1'));
    expect(bloco).not.toContain('onClick');
    expect(bloco).not.toContain('supabase');
  });
});
