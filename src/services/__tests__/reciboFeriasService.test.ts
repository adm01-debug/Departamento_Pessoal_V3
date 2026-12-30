import { describe, expect, it, vi } from 'vitest';

const { calcularFerias } = vi.hoisted(() => ({ calcularFerias: vi.fn() }));
vi.mock('@/services/edgeFunctionsService', () => ({ edgeFunctionsService: { calcularFerias } }));

import { gravarReciboFerias } from '../reciboFeriasService';

const ferias = {
  colaborador_id: 'c1',
  periodo_aquisitivo_id: 'p1',
  salario_base: 3000,
  dias_gozo: 14,
  data_inicio: '2027-01-05',
};

describe('recibo de férias', () => {
  it('manda as horas informadas pelo RH e devolve os dias sem aprovação', async () => {
    calcularFerias.mockResolvedValueOnce({ data: { dias_sem_aprovar: 3 } });
    const horas = { he50: 12.5, he100: 0, noturno: 0 };
    expect(await gravarReciboFerias('f1', ferias, horas)).toEqual({ diasSemAprovar: 3 });
    expect(calcularFerias).toHaveBeenLastCalledWith(
      expect.objectContaining({ ferias_id: 'f1', horas_sem_ponto: horas })
    );
  });

  it('sem horas informadas, o campo nem vai', async () => {
    calcularFerias.mockResolvedValueOnce({ data: { success: true } });
    expect(await gravarReciboFerias('f1', ferias)).toEqual({ diasSemAprovar: 0 });
    expect(calcularFerias.mock.lastCall?.[0]).not.toHaveProperty('horas_sem_ponto');
  });

  it('falha do servidor chega a quem chamou', async () => {
    calcularFerias.mockRejectedValueOnce(new Error('fora do ar'));
    await expect(gravarReciboFerias('f1', ferias)).rejects.toThrow('fora do ar');
  });
});
