import { describe, expect, it, vi } from 'vitest';

const { calcularFerias } = vi.hoisted(() => ({ calcularFerias: vi.fn() }));
vi.mock('@/services/edgeFunctionsService', () => ({ edgeFunctionsService: { calcularFerias } }));

import { avisoPontoIncompleto, gravarReciboFerias } from '../reciboFeriasService';

const ferias = {
  colaborador_id: 'c1',
  periodo_aquisitivo_id: 'p1',
  salario_base: 3000,
  dias_gozo: 14,
  data_inicio: '2027-01-05',
};

describe('recibo de férias', () => {
  it('ponto que não cobre o período vira aviso com a data', async () => {
    calcularFerias.mockResolvedValueOnce({ data: { ponto_incompleto_desde: '2026-07-14' } });
    const recibo = await gravarReciboFerias('f1', ferias);
    expect(avisoPontoIncompleto(recibo)).toContain('começa em 14/07/2026');
  });

  it('pessoa sem ponto nenhum também avisa; ponto completo, não', async () => {
    calcularFerias.mockResolvedValueOnce({ data: { ponto_incompleto_desde: null } });
    expect(avisoPontoIncompleto(await gravarReciboFerias('f1', ferias))).toContain('não tem ponto no sistema');
    calcularFerias.mockResolvedValueOnce({ data: { success: true } });
    expect(avisoPontoIncompleto(await gravarReciboFerias('f1', ferias))).toBeNull();
  });

  it('falha do servidor chega a quem chamou', async () => {
    calcularFerias.mockRejectedValueOnce(new Error('fora do ar'));
    await expect(gravarReciboFerias('f1', ferias)).rejects.toThrow('fora do ar');
  });
});
