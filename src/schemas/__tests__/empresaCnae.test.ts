import { describe, it, expect } from 'vitest';
import { empresaSchema } from '@/schemas/empresa';
import { TABLE_COLUMNS } from '@/schemas/tableColumns';

describe('CNAE da empresa', () => {
  it('o schema do formulário não descarta o código escolhido', () => {
    const dados = empresaSchema.parse({ razao_social: 'Empresa X', cnpj: '11222333000181', cnae: '4929-9/01' });
    expect(dados.cnae).toBe('4929-9/01');
  });

  it('a coluna é aceita nas escritas em empresas', () => {
    expect(TABLE_COLUMNS.empresas).toContain('cnae');
  });
});
