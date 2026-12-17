import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { buscarCbo, buscarCnae, buscarCatalogo } from '../catalogoReferenciaService';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

function setupChain(data: unknown, error: { message: string } | null = null) {
  const filtros: string[] = [];
  const chain = {
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    or: (filtro: string) => {
      filtros.push(filtro);
      return chain;
    },
    then: (ok: (v: unknown) => unknown) => Promise.resolve({ data, error }).then(ok),
  };
  mockFrom.mockReturnValue(chain);
  return { filtros };
}

describe('catalogoReferenciaService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('CBO mapeia a coluna grupo para complemento', async () => {
    setupChain([
      { codigo: '2524-05', descricao: 'Analista de recursos humanos', grupo: 'PROFISSIONAIS DAS CIÊNCIAS E DAS ARTES' },
    ]);

    const linhas = await buscarCbo('2524');

    expect(mockFrom).toHaveBeenCalledWith('cbo');
    expect(linhas).toEqual([
      {
        codigo: '2524-05',
        descricao: 'Analista de recursos humanos',
        complemento: 'PROFISSIONAIS DAS CIÊNCIAS E DAS ARTES',
      },
    ]);
  });

  it('CNAE mapeia a coluna subclasse para complemento', async () => {
    setupChain([{ codigo: '4929-9/02', descricao: 'Transporte rodoviário coletivo', subclasse: '4929902' }]);

    const linhas = await buscarCnae('transporte');

    expect(mockFrom).toHaveBeenCalledWith('cnae');
    expect(linhas[0].complemento).toBe('4929902');
  });

  it('termo com sintaxe do PostgREST é saneado antes de virar filtro or()', async () => {
    const { filtros } = setupChain([]);

    await buscarCbo('2524,05)or(1=1');

    expect(filtros).toHaveLength(1);
    expect(filtros[0]).not.toContain(')');
    expect(filtros[0]).not.toContain(',or');
    expect(filtros[0]).toContain('2524 05');
  });

  it('termo vazio não aplica filtro (devolve o início do catálogo)', async () => {
    const { filtros } = setupChain([]);

    await buscarCbo('   ');

    expect(filtros).toHaveLength(0);
  });

  it('erro do PostgREST vira Error com o nome do catálogo', async () => {
    setupChain(null, { message: 'permission denied' });

    await expect(buscarCnae('4929')).rejects.toThrow('Catálogo CNAE: permission denied');
  });

  it('buscarCatalogo roteia por tabela', async () => {
    setupChain([]);

    await buscarCatalogo('cnae', '4929');

    expect(mockFrom).toHaveBeenCalledWith('cnae');
  });
});
