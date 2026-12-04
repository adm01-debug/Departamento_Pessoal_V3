import { describe, expect, it } from 'vitest';
import { RETENCAO_MAX_DIAS, RETENCAO_MAX_TENTATIVAS, separarExpirados } from '../pontoOfflineService';

const AGORA = Date.parse('2026-12-03T12:00:00.000Z');
const diasAtras = (n: number) => new Date(AGORA - n * 24 * 60 * 60 * 1000).toISOString();

function registro(extra: Record<string, unknown> = {}) {
  return {
    id: 'r1',
    tipo: 'entrada',
    colaborador_id: 'c1',
    empresa_id: 'e1',
    timestamp: diasAtras(0),
    dispositivoId: 'd1',
    ...extra,
  } as Parameters<typeof separarExpirados>[0][number];
}

describe('separarExpirados (QA-054)', () => {
  it('mantém registro recente', () => {
    const r = separarExpirados([registro({ criado_em: diasAtras(1) })], AGORA);
    expect(r.validos).toHaveLength(1);
    expect(r.expirados).toHaveLength(0);
  });

  it('descarta o que passou de RETENCAO_MAX_DIAS', () => {
    const r = separarExpirados([registro({ criado_em: diasAtras(RETENCAO_MAX_DIAS + 1) })], AGORA);
    expect(r.expirados).toHaveLength(1);
    expect(r.validos).toHaveLength(0);
  });

  it('registro gravado antes do campo existir usa timestamp', () => {
    const r = separarExpirados([registro({ timestamp: diasAtras(RETENCAO_MAX_DIAS + 2) })], AGORA);
    expect(r.expirados).toHaveLength(1);
  });

  it('descarta o que atingiu RETENCAO_MAX_TENTATIVAS mesmo sendo novo', () => {
    const r = separarExpirados(
      [registro({ criado_em: diasAtras(0), tentativas: RETENCAO_MAX_TENTATIVAS })],
      AGORA
    );
    expect(r.expirados).toHaveLength(1);
  });

  it('separa a fila mista preservando a ordem dos válidos', () => {
    const fila = [
      registro({ id: 'novo', criado_em: diasAtras(0) }),
      registro({ id: 'velho', criado_em: diasAtras(30) }),
      registro({ id: 'outro', criado_em: diasAtras(2) }),
    ];
    const r = separarExpirados(fila, AGORA);
    expect(r.validos.map((x) => x.id)).toEqual(['novo', 'outro']);
    expect(r.expirados.map((x) => x.id)).toEqual(['velho']);
  });
});
