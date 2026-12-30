/**
 * Testes da variação de proventos da folha (regra dos 30%).
 *
 * A regra vinha da função de banco `verificar_divergencias_folha`, cujo gatilho
 * está desabilitado e não pode ser ligado (lê `NEW.colaborador_id`, coluna que
 * `folhas_pagamento` não tem). Aqui ela é verificada no cliente.
 */

import { describe, it, expect } from 'vitest';
import { avaliarVariacaoProventos, COMPETENCIAS_COMPARADAS, LIMITE_VARIACAO_PROVENTOS } from '../variacaoProventos';

describe('avaliarVariacaoProventos', () => {
  it('não alerta sem histórico', () => {
    expect(avaliarVariacaoProventos(10000, [])).toEqual({
      media: null,
      variacaoPercentual: null,
      excedeLimite: false,
    });
  });

  it('não alerta quando a folha atual está zerada', () => {
    const r = avaliarVariacaoProventos(0, [10000, 10000]);
    expect(r.excedeLimite).toBe(false);
    expect(r.media).toBeNull();
  });

  it('ignora competências sem valor em vez de puxar a média para baixo', () => {
    const r = avaliarVariacaoProventos(10000, [10000, 0, Number.NaN]);
    expect(r.media).toBe(10000);
    expect(r.variacaoPercentual).toBe(0);
    expect(r.excedeLimite).toBe(false);
  });

  it(`usa no máximo ${COMPETENCIAS_COMPARADAS} competências`, () => {
    // A quarta (1) seria suficiente para derrubar a média se fosse considerada.
    const r = avaliarVariacaoProventos(100, [100, 100, 100, 1]);
    expect(r.media).toBe(100);
    expect(r.excedeLimite).toBe(false);
  });

  it('alerta na variação para cima acima do limite', () => {
    const r = avaliarVariacaoProventos(15000, [10000, 10000]);
    expect(r.media).toBe(10000);
    expect(r.variacaoPercentual).toBe(50);
    expect(r.excedeLimite).toBe(true);
  });

  it('alerta na variação para baixo acima do limite', () => {
    const r = avaliarVariacaoProventos(5000, [10000, 10000]);
    expect(r.variacaoPercentual).toBe(-50);
    expect(r.excedeLimite).toBe(true);
  });

  it('não alerta exatamente no limite (comparação é estritamente maior)', () => {
    const r = avaliarVariacaoProventos(13000, [10000]);
    expect(r.variacaoPercentual).toBe(LIMITE_VARIACAO_PROVENTOS * 100);
    expect(r.excedeLimite).toBe(false);
  });

  it('não alerta com os valores reais de 05, 06 e 07/2026', () => {
    // Dados medidos em folhas_pagamento: 71890 e 73450 fechadas, 74200 em cálculo.
    const r = avaliarVariacaoProventos(74200, [73450, 71890]);
    expect(r.media).toBe(72670);
    expect(r.excedeLimite).toBe(false);
  });
});
