import { beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenciaCadastroService } from '../conferenciaCadastroService';

const h = vi.hoisted(() => ({
  total: 0,
  erro: null as unknown,
  faixas: [] as [number, number][],
  tabelas: [] as string[],
  rpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: h.rpc,
    from: (tabela: string) => {
      h.tabelas.push(tabela);
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order']) q[m] = () => q;
      q.range = async (de: number, ate: number) => {
        h.faixas.push([de, ate]);
        const n = Math.max(0, Math.min(ate + 1, h.total) - de);
        return {
          data: h.erro ? null : Array.from({ length: n }, (_, i) => ({ id: `${de + i}`, nome: 'x' })),
          error: h.erro,
        };
      };
      return q;
    },
  },
}));

describe('conferenciaCadastroService', () => {
  beforeEach(() => {
    h.total = 0;
    h.erro = null;
    h.faixas = [];
    h.tabelas = [];
    h.rpc.mockReset();
  });

  it('lê todas as páginas: passar de mil diferenças não esconde ninguém', async () => {
    h.total = 1500;
    expect(await conferenciaCadastroService.listarDiferencas('e1')).toHaveLength(1500);
    expect(h.faixas).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it('erro de leitura não vira lista vazia', async () => {
    h.erro = new Error('fora do ar');
    await expect(conferenciaCadastroService.listarSituacoes('e1')).rejects.toThrow('fora do ar');
  });

  it('só consulta as listas que aparecem nas diferenças', async () => {
    h.total = 1;
    expect(await conferenciaCadastroService.nomesDasListas(['celular', 'cargo_id'], 'e1')).toEqual({
      'cargo_id:0': 'x',
    });
    expect(h.tabelas).toEqual(['cargos']);
  });

  it('código igual em listas diferentes não se mistura', async () => {
    h.total = 1;
    const nomes = await conferenciaCadastroService.nomesDasListas(['tipo_salario_id', 'nacionalidade_id'], 'e1');
    expect(Object.keys(nomes).sort()).toEqual(['nacionalidade_id:0', 'tipo_salario_id:0']);
    expect(h.tabelas.sort()).toEqual(['nacionalidades', 'tipos_salario']);
  });

  it('diz quando a escolha ficou só registrada', async () => {
    h.rpc.mockResolvedValueOnce({ data: { campo: 'empregador_id', aplicado_no_cadastro: false }, error: null });
    expect(await conferenciaCadastroService.resolver({ id: 'c1', origem: 'carga' })).toBe(false);
  });

  it('manda a escolha pela função do banco e repassa a recusa', async () => {
    h.rpc.mockResolvedValueOnce({ data: { aplicado_no_cadastro: true }, error: null });
    expect(await conferenciaCadastroService.resolver({ id: 'c1', origem: 'outro', valor: '64999990000' })).toBe(true);
    expect(h.rpc).toHaveBeenCalledWith('colaborador_conferencia_resolver', {
      _conferencia_id: 'c1',
      _origem: 'outro',
      _valor: '64999990000',
    });
    h.rpc.mockResolvedValueOnce({ error: new Error('so o RH confere cadastro') });
    await expect(conferenciaCadastroService.resolver({ id: 'c1', origem: 'dp' })).rejects.toThrow('so o RH');
  });
});
