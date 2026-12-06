import { describe, expect, it } from 'vitest';
import { ETAPA_LABELS, etapaDaTela } from '../desligamentos/desligamentosComum';
import { indiceEtapa } from '../desligamentos/desligamentosDerivacoes';

// Etapas aceitas por `chk_desligamentos_etapa` (20260713110053).
const ETAPAS_BANCO = [
  'iniciado',
  'comunicacao',
  'documentacao',
  'calculo_rescisao',
  'pagamento',
  'homologacao',
  'esocial',
  'devolucao_equipamentos',
  'revogacao_acessos',
  'concluido',
];

describe('etapas de desligamento', () => {
  it('dá posição no fluxo para todas as etapas do banco', () => {
    for (const etapa of ETAPAS_BANCO) {
      expect(indiceEtapa(etapa), etapa).toBeGreaterThanOrEqual(0);
    }
  });

  it('tem rótulo para todas as etapas do banco', () => {
    for (const etapa of ETAPAS_BANCO) {
      expect(ETAPA_LABELS[etapa], etapa).toBeTruthy();
    }
  });

  it('trata registros antigos gravados como calculo/finalizado', () => {
    expect(etapaDaTela('calculo')).toBe('calculo');
    expect(etapaDaTela('calculo_rescisao')).toBe('calculo');
    expect(etapaDaTela('concluido')).toBe('finalizado');
    expect(indiceEtapa('calculo_rescisao')).toBe(indiceEtapa('calculo'));
  });
});
