import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * E043 / ponto-jorn-0413-0442-0447: a tela e o PDF não podem afirmar
 * homologação REP-P, biometria ativa, certificação de ambiente nem
 * "ponta a ponta". A foto do rosto fica guardada para conferência humana,
 * sem comparação automática (decisão QA-043).
 */
const raiz = path.resolve(__dirname, '../..');
const ler = (relativo: string) => readFileSync(path.join(raiz, relativo), 'utf8');

const SELOS_DE_TELA = [
  'REP-P HOMOLOGADO',
  'BIOMETRIA ATIVA',
  'Ambiente Certificado',
  'ambiente certificado',
  'criptografia de ponta a ponta',
  'Analisando biometria',
  'Protocolo de Segurança MTP 671',
];

describe('E043 · selos sem lastro fora da tela', () => {
  const telas = {
    'pages/PontoPage.tsx': ler('pages/PontoPage.tsx'),
    'components/ponto/PontoClockRegister.tsx': ler('components/ponto/PontoClockRegister.tsx'),
    'components/ponto/CentralAjustesTabela.tsx': ler('components/ponto/CentralAjustesTabela.tsx'),
    'services/exportService.ts': ler('services/exportService.ts'),
  };

  for (const [arquivo, fonte] of Object.entries(telas)) {
    it(`${arquivo} não promete homologação nem biometria`, () => {
      const achados = SELOS_DE_TELA.filter((termo) => fonte.includes(termo));
      expect(achados, `${arquivo} ainda imprime: ${achados.join(' · ')}`).toEqual([]);
    });
  }

  it('o PDF da solicitação não afirma conformidade nem cita a portaria', () => {
    const exportService = telas['services/exportService.ts'];
    expect(exportService).not.toContain("'CONFORME'");
    expect(exportService).not.toContain('Relatório de Conformidade - Portaria 671');
    expect(exportService).not.toContain('Status Portaria 671');
  });

  it('o registro de ponto descreve a foto guardada para o RH', () => {
    expect(telas['components/ponto/PontoClockRegister.tsx']).toContain('Foto do rosto guardada para conferência do RH');
  });

  it('docs/lgpd/ROPA.md não declara biometria facial (hash)', () => {
    const ropa = readFileSync(path.resolve(raiz, '../docs/lgpd/ROPA.md'), 'utf8');
    expect(ropa).not.toContain('biometria facial (hash)');
    expect(ropa).toContain('sem comparação automática');
  });
});
