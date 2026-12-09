import { describe, it, expect, vi, beforeEach } from 'vitest';
import { valeTransporteService, valeAlimentacaoService } from '../calculoBeneficiosService';
import { supabase } from '@/integrations/supabase/client';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    // Salario real vem do RPC de RH (a view mascara PII).
    rpc: vi.fn().mockResolvedValue({
      data: [{ id: 'colab-1', salario_base: 3000, status: 'ativo' }],
      error: null,
    }),
  },
}));

describe('calculoBeneficiosService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('valeTransporteService.calcularCustoMensal', () => {
    it('deve calcular o VT pelo catalogo da empresa respeitando o limite de 6%', async () => {
      const chains: Record<string, Record<string, unknown>> = {
        v_colaboradores_pii_projetada: {
          single: vi.fn().mockResolvedValue({ data: { empresa_id: 'emp-1' }, error: null }),
        },
        beneficios: {
          then: (resolve: (v: unknown) => unknown) =>
            resolve({ data: [{ id: 'b1', valor: 5.0, tipo: 'vale_transporte', ativo: true }], error: null }),
        },
      };

      (supabase.from as unknown as ReturnType<typeof vi.fn>).mockImplementation((table: string) => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: chains[table]?.single ?? vi.fn(),
        then: chains[table]?.then,
      }));

      const result = await valeTransporteService.calcularCustoMensal('colab-1', 20);

      // Total: 5,00 x 2 passagens x 20 dias uteis = 200
      // Teto de desconto: 3000 x 6% = 180
      expect(result.custoTotal).toBe(200);
      expect(result.descontoColaborador).toBe(180);
      expect(result.custoEmpresa).toBe(20);
    });
  });

  describe('valeAlimentacaoService.calcularCredito', () => {
    it('should calculate daily proportional value if benefit is daily (value < 100)', async () => {
      (supabase.from as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { valor: 25, tipo: 'refeicao' }, error: null }),
      });

      const result = await valeAlimentacaoService.calcularCredito('benef-1', 20);
      expect(result).toBe(500); // 25 * 20
    });

    it('should return full value if benefit is monthly (value >= 100)', async () => {
      (supabase.from as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { valor: 800, tipo: 'alimentacao' }, error: null }),
      });

      const result = await valeAlimentacaoService.calcularCredito('benef-1', 20);
      expect(result).toBe(800);
    });
  });
});
