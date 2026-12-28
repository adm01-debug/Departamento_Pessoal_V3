import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { bancoHorasService } from '../bancoHorasService';
import { bancoHorasConfigService } from '../bancoHorasConfigService';

const EMPRESA_ID = 'test-empresa-id';

// ─── shared mock setup ────────────────────────────────────────────────────────

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

// ─── bancoHorasService ────────────────────────────────────────────────────────

describe('bancoHorasService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // listarPorColaborador
  describe('listarPorColaborador', () => {
    // Mock encadeável: o serviço aplica .eq(colaborador_id).eq(empresa_id).order()
    function setupList(data: unknown, error: { message: string; code?: string } | null = null) {
      const order = vi.fn().mockResolvedValue({ data, error });
      const eq = vi.fn();
      eq.mockReturnValue({ eq, order });
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });
      return { select, eq, order };
    }

    it('queries banco_horas for the given colaboradorId', async () => {
      const { eq } = setupList([]);
      await bancoHorasService.listarPorColaborador('colab-1', EMPRESA_ID);
      expect(eq).toHaveBeenCalledWith('colaborador_id', 'colab-1');
    });

    it('returns data from supabase', async () => {
      const records = [
        { id: '1', tipo: 'credito', horas: '08:00:00' },
        { id: '2', tipo: 'debito', horas: '03:00:00' },
      ];
      setupList(records);
      const result = await bancoHorasService.listarPorColaborador('colab-1', EMPRESA_ID);
      expect(result).toEqual(records);
    });

    it('returns empty array when data is null', async () => {
      setupList(null as never);
      const result = await bancoHorasService.listarPorColaborador('colab-1', EMPRESA_ID);
      expect(result).toEqual([]);
    });

    it('throws when supabase returns error', async () => {
      setupList([], { message: 'DB error' });
      await expect(bancoHorasService.listarPorColaborador('colab-1', EMPRESA_ID)).rejects.toBeDefined();
    });
  });

  // getSaldo
  describe('getSaldo', () => {
    // .eq() precisa ser encadeável E aguardável (tenant isolation usa 2 eq).
    function setupSaldo(data: unknown | null, error: { message: string; code?: string } | null = null) {
      const eq = vi.fn();
      eq.mockImplementation(() => ({
        eq,
        then: (resolve: (v?: unknown) => unknown) => Promise.resolve({ data, error }).then(resolve),
      }));
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });
      return { select, eq };
    }

    it('selects tipo, horas and percentual_adicional columns', async () => {
      const { select } = setupSaldo([]);
      await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(select).toHaveBeenCalledWith('tipo, horas, percentual_adicional');
    });

    it('returns 0 when no records exist (null)', async () => {
      setupSaldo(null);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(0);
    });

    it('returns 0 when data is empty array', async () => {
      setupSaldo([]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(0);
    });

    it('accumulates credito as positive', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '08:00:00' },
        { tipo: 'credito', horas: '02:00:00' },
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(10);
    });

    it('accumulates debito as negative', async () => {
      setupSaldo([
        { tipo: 'debito', horas: '05:00:00' },
        { tipo: 'debito', horas: '03:00:00' },
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(-8);
    });

    it('balances credits against debits correctly', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '10:00:00' },
        { tipo: 'debito', horas: '04:00:00' },
        { tipo: 'credito', horas: '02:00:00' },
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(8); // 10 - 4 + 2
    });

    it('treats unrecognized tipo as debito (subtracts)', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '10:00:00' },
        { tipo: 'outro', horas: '03:00:00' },
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(7);
    });

    it('handles horas with minutes (interval HH:MM:SS)', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '01:30:00' },
        { tipo: 'debito', horas: '00:30:00' },
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBeCloseTo(1.0, 5);
    });

    it('handles invalid horas interval (non-parseable) as 0', async () => {
      setupSaldo([
        { tipo: 'credito', horas: 'invalid' },
        { tipo: 'credito', horas: '05:00:00' },
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(5); // 0 + 5
    });

    it('handles PostgreSQL interval with day component (e.g. "1 day 02:00:00")', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '1 day 02:00:00' }, // 26h
        { tipo: 'debito', horas: '2:00:00' }, // 2h
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBeCloseTo(24, 5); // 26 - 2
    });

    it('handles PostgreSQL interval with days only (e.g. "2 days")', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '2 days' }, // 48h
      ]);
      const saldo = await bancoHorasService.getSaldo('colab-1', EMPRESA_ID);
      expect(saldo).toBe(48);
    });

    it('throws when supabase returns error', async () => {
      setupSaldo(null, { message: 'DB error' });
      await expect(bancoHorasService.getSaldo('colab-1', EMPRESA_ID)).rejects.toBeDefined();
    });
  });

  // getSaldoPorNatureza — etapa 124 do QA
  describe('getSaldoPorNatureza', () => {
    function setupSaldo(data: unknown | null) {
      const eq = vi.fn();
      eq.mockImplementation(() => ({
        eq,
        then: (resolve: (v?: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve),
      }));
      mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });
    }

    it('abre o saldo por natureza sem mudar o total', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '02:00:00', percentual_adicional: 50 },
        { tipo: 'credito', horas: '03:00:00', percentual_adicional: 100 },
        { tipo: 'debito', horas: '01:00:00', percentual_adicional: null },
      ]);
      const r = await bancoHorasService.getSaldoPorNatureza('colab-1', EMPRESA_ID);
      expect(r.total).toBe(4);
      expect(r.adicional50).toBe(2);
      expect(r.adicional100).toBe(3);
      expect(r.legado).toBe(0);
    });

    it('credito sem natureza (legado) vai para a parcela legado', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '05:00:00', percentual_adicional: null },
        { tipo: 'credito', horas: '01:00:00', percentual_adicional: 100 },
      ]);
      const r = await bancoHorasService.getSaldoPorNatureza('colab-1', EMPRESA_ID);
      expect(r).toEqual({ total: 6, adicional50: 0, adicional100: 1, legado: 5 });
    });

    it('debito nao entra na abertura por percentual mas abate o total', async () => {
      setupSaldo([
        { tipo: 'credito', horas: '08:00:00', percentual_adicional: 50 },
        { tipo: 'debito', horas: '03:00:00', percentual_adicional: null },
      ]);
      const r = await bancoHorasService.getSaldoPorNatureza('colab-1', EMPRESA_ID);
      expect(r.total).toBe(5);
      expect(r.adicional50).toBe(8);
    });

    it('exige empresa_id para isolamento de tenant', async () => {
      const erro = await bancoHorasService.getSaldoPorNatureza('colab-1', '').catch((e: Error) => e);
      expect((erro as Error).message).toBe('empresa_id obrigatório para isolamento de tenant');
    });
  });

  // registrar
  describe('registrar', () => {
    it('calls insert and returns data', async () => {
      const inserted = { id: 'bh-1', tipo: 'credito', horas: '08:00:00' };
      const payload = {
        tipo: 'credito',
        horas: '08:00:00',
        empresa_id: EMPRESA_ID,
        colaborador_id: 'colab-1',
        data: '2026-01-01',
      };
      const maybeSingle = vi.fn().mockResolvedValue({ data: inserted, error: null });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });

      const result = await bancoHorasService.registrar(payload);
      expect(insert).toHaveBeenCalledWith(payload);
      expect(result).toEqual(inserted);
    });

    // Item ponto-jorn-0247: registrar só filtrava colunas e checava empresa_id.
    // Horas inválidas entravam no saldo e corrompiam o extrato.
    const base = { empresa_id: EMPRESA_ID, colaborador_id: 'colab-1', data: '2026-01-01' };

    it.each([
      ['horas zero', { ...base, tipo: 'credito', horas: '00:00' }],
      ['horas acima de 24', { ...base, tipo: 'credito', horas: '30:00' }],
      ['minutos inválidos', { ...base, tipo: 'credito', horas: '08:75' }],
      ['formato de horas errado', { ...base, tipo: 'credito', horas: '8h' }],
      ['tipo fora de crédito/débito', { ...base, tipo: 'estorno', horas: '01:00' }],
      ['data inexistente', { ...base, tipo: 'debito', horas: '01:00', data: '2026-13-45' }],
      ['data em formato errado', { ...base, tipo: 'debito', horas: '01:00', data: '01/01/2026' }],
    ])('rejeita lançamento com %s antes de tocar no banco', async (_rotulo, payload) => {
      const insert = vi.fn();
      mockFrom.mockReturnValue({ insert });
      // try/catch: `rejects.toThrow` devolve mensagem vazia nesta suíte.
      let capturado: Error | null = null;
      try {
        await bancoHorasService.registrar(payload as Parameters<typeof bancoHorasService.registrar>[0]);
      } catch (e) {
        capturado = e as Error;
      }
      expect(capturado).not.toBeNull();
      expect(capturado?.message).toContain('inválido');
      expect(insert).not.toHaveBeenCalled();
    });

    it('throws on DB error', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: 'Fail' } });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });
      await expect(
        bancoHorasService.registrar({
          empresa_id: EMPRESA_ID,
          colaborador_id: 'colab-1',
          data: '2026-01-01',
          horas: '08:00:00',
          tipo: 'credito',
        })
      ).rejects.toBeDefined();
    });

    it('quando o banco recusa, explica que no próprio banco de horas quem lança é o RH', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'x' } });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      mockFrom.mockReturnValue({ insert: vi.fn().mockReturnValue({ select }) });
      let capturado: Error | null = null;
      try {
        await bancoHorasService.registrar({ ...base, horas: '08:00:00', tipo: 'credito' });
      } catch (e) {
        capturado = e as Error;
      }
      expect(capturado?.message).toContain('quem lança é o RH');
    });
  });
});

// ─── bancoHorasConfigService ─────────────────────────────────────────────────

describe('bancoHorasConfigService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('buscar', () => {
    it('queries banco_horas_config by empresa_id', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
      const eq = vi.fn().mockReturnValue({ maybeSingle });
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });

      await bancoHorasConfigService.buscar('empresa-1');
      expect(eq).toHaveBeenCalledWith('empresa_id', 'empresa-1');
    });

    it('returns null when no config exists', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
      const eq = vi.fn().mockReturnValue({ maybeSingle });
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });
      const result = await bancoHorasConfigService.buscar('empresa-1');
      expect(result).toBeNull();
    });

    it('throws on error', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: 'Err' } });
      const eq = vi.fn().mockReturnValue({ maybeSingle });
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });
      await expect(bancoHorasConfigService.buscar('empresa-1')).rejects.toBeDefined();
    });
  });

  describe('salvar', () => {
    // Item ponto-jorn-0271: o salvar virou upsert unico com onConflict
    // 'empresa_id' (a UNIQUE vem da migration 20261206230000) — nao ha mais
    // leitura previa nem caminho separado de update/insert.
    it('faz UPSERT com onConflict empresa_id', async () => {
      const saved = { id: 'cfg-1', empresa_id: 'emp-1', acordo_tipo: 'mensal' };
      const upsertMaybeSingle = vi.fn().mockResolvedValue({ data: saved, error: null });
      const upsertSelect = vi.fn().mockReturnValue({ maybeSingle: upsertMaybeSingle });
      const upsert = vi.fn().mockReturnValue({ select: upsertSelect });
      mockFrom.mockReturnValue({ upsert });

      await bancoHorasConfigService.salvar({ empresa_id: 'emp-1', acordo_tipo: 'mensal' });
      expect(upsert).toHaveBeenCalledWith({ empresa_id: 'emp-1', acordo_tipo: 'mensal' }, { onConflict: 'empresa_id' });
      expect(mockFrom).toHaveBeenCalledTimes(1);
    });

    it('propaga o erro do banco no upsert', async () => {
      const upsertMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: 'Err' } });
      const upsertSelect = vi.fn().mockReturnValue({ maybeSingle: upsertMaybeSingle });
      const upsert = vi.fn().mockReturnValue({ select: upsertSelect });
      mockFrom.mockReturnValue({ upsert });

      await expect(bancoHorasConfigService.salvar({ empresa_id: 'emp-2' })).rejects.toBeDefined();
    });
  });
});
