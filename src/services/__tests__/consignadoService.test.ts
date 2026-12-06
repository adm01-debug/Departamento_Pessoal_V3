import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MARGEM_CONSIGNAVEL_PCT,
  listarConsignados,
  margemComprometida,
  margemMaxima,
  progressoParcelas,
  registrarParcelaPaga,
} from '../consignadoService';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a) },
}));

/** Cadeia do PostgREST: devolve o builder até o terminal (`order` ou `eq` do update). */
function setupChain(data: unknown, error: { message: string } | null = null, terminal = 'order') {
  const chamadas: { metodo: string; args: unknown[] }[] = [];
  const builder: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order', 'update']) {
    builder[m] = (...args: unknown[]) => {
      chamadas.push({ metodo: m, args });
      return m === terminal ? Promise.resolve({ data, error }) : builder;
    };
  }
  mockFrom.mockReturnValue(builder);
  return chamadas;
}

const BASE = {
  id: 'emp-1',
  empresa_id: 'empresa-1',
  colaborador_id: 'colab-1',
  valor_total: 6000,
  valor_parcela: 250,
  numero_parcelas: 24,
  parcelas_pagas: 23,
  data_inicio: '2026-01-10',
  taxa_juros: 1.8,
  instituicao_financeira: 'Banco X',
  status: 'ativo',
  observacoes: null,
  created_at: '2026-01-10T12:00:00.000Z',
  updated_at: '2026-01-10T12:00:00.000Z',
};

describe('consignadoService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lista os consignados da empresa com o nome do colaborador', async () => {
    const chamadas = setupChain([{ ...BASE, colaborador: { nome_completo: 'Ana Souza' } }]);
    await expect(listarConsignados('empresa-1')).resolves.toEqual([{ ...BASE, colaborador_nome: 'Ana Souza' }]);
    expect(mockFrom).toHaveBeenCalledWith('emprestimos_consignados');
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['empresa_id', 'empresa-1'] });
  });

  it('colaborador sem nome não esconde o contrato', async () => {
    setupChain([{ ...BASE, colaborador: null }]);
    const [linha] = await listarConsignados('empresa-1');
    expect(linha.colaborador_nome).toBe('—');
  });

  // Erro de leitura virando lista vazia faria a tela dizer "nenhum empréstimo"
  // e liberar margem que está comprometida.
  it('propaga erro de leitura em vez de devolver lista vazia', async () => {
    setupChain(null, { message: 'permission denied' });
    await expect(listarConsignados('empresa-1')).rejects.toMatchObject({ message: 'permission denied' });
  });

  describe('registrarParcelaPaga', () => {
    // Deixar `ativo` com todas as parcelas pagas travaria a margem para sempre.
    it('a última parcela quita o empréstimo no mesmo update', async () => {
      const chamadas = setupChain(null, null, 'eq');
      await registrarParcelaPaga(BASE);
      expect(chamadas).toContainEqual({ metodo: 'update', args: [{ parcelas_pagas: 24, status: 'quitado' }] });
      expect(chamadas).toContainEqual({ metodo: 'eq', args: ['id', 'emp-1'] });
    });

    it('parcela intermediária mantém a situação atual', async () => {
      const chamadas = setupChain(null, null, 'eq');
      await registrarParcelaPaga({ ...BASE, parcelas_pagas: 5 });
      expect(chamadas).toContainEqual({ metodo: 'update', args: [{ parcelas_pagas: 6, status: 'ativo' }] });
    });

    it('não registra parcela além do contratado', async () => {
      await expect(registrarParcelaPaga({ ...BASE, parcelas_pagas: 24 })).rejects.toThrow(/já foram registradas/);
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('erro do banco sobe para a tela', async () => {
      setupChain(null, { message: 'violates check constraint' }, 'eq');
      await expect(registrarParcelaPaga({ ...BASE, parcelas_pagas: 1 })).rejects.toMatchObject({
        message: /check constraint/,
      });
    });
  });

  describe('margem', () => {
    it('margem máxima é o percentual que o servidor aplica', () => {
      expect(MARGEM_CONSIGNAVEL_PCT).toBe(35);
      expect(margemMaxima(3000)).toBe(1050);
      expect(margemMaxima(null)).toBe(0);
    });

    it('só parcela de empréstimo ativo do próprio colaborador conta', () => {
      const lista = [
        BASE,
        { ...BASE, id: 'emp-2', valor_parcela: 100 },
        { ...BASE, id: 'emp-3', status: 'quitado', valor_parcela: 999 },
        { ...BASE, id: 'emp-4', colaborador_id: 'outro', valor_parcela: 777 },
      ];
      expect(margemComprometida(lista, 'colab-1')).toBe(350);
    });
  });

  describe('progressoParcelas', () => {
    it('calcula o percentual pago', () => {
      expect(progressoParcelas({ parcelas_pagas: 6, numero_parcelas: 24 })).toBe(25);
      expect(progressoParcelas({ parcelas_pagas: null, numero_parcelas: 24 })).toBe(0);
    });

    it('contrato sem parcelas não divide por zero', () => {
      expect(progressoParcelas({ parcelas_pagas: 0, numero_parcelas: 0 })).toBe(0);
    });
  });
});
