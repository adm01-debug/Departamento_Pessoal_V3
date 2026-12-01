import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Fonte do ciclo de vida: o mapa de transicoes de trg_ferias_status_transition
// (supabase/migrations/20260713124342_3f4be33a-2603-45eb-8719-65aa18ec19cc.sql:47-55),
// cujo estado inicial e 'solicitada'. O lado do banco (CHECK unico, default e a
// funcao de conversao) e afirmado pelo sidecar da migration, nao por este teste:
// aqui so garantimos que o codigo do app fala essa mesma lingua.
const CICLO = [
  'solicitada',
  'em_analise',
  'pendente_aprovacao',
  'aprovada',
  'rejeitada',
  'cancelada',
  'agendada',
  'em_gozo',
  'concluida',
  'vencida',
];

const raiz = resolve(__dirname, '../../../..');
const ler = (rel: string) => readFileSync(resolve(raiz, rel), 'utf8');

describe('ferias.status: o app fala a lingua do ciclo de vida', () => {
  it('o tipo TS cobre todo o ciclo de vida e nao as grafias inexistentes', () => {
    const tipos = ler('src/types/entities.ts');
    const inicio = tipos.indexOf('export interface Ferias');
    const bloco = tipos.slice(inicio, tipos.indexOf('}', tipos.indexOf('status:', inicio)));
    for (const status of CICLO) {
      expect(bloco).toContain(`'${status}'`);
    }
    expect(bloco).not.toMatch(/'aprovado'/);
    expect(bloco).not.toMatch(/'cancelado'/);
    expect(bloco).not.toMatch(/'pendente'/);
  });

  it('nenhum filtro de ferias no app usa grafias que o CHECK recusa', () => {
    const arquivos = [
      'src/pages/DashboardPage.tsx',
      'src/pages/PassivoTrabalhistaPage.tsx',
      'src/pages/FeriasPage.tsx',
      'src/hooks/useExecutiveDashboard.ts',
      'src/components/ferias/CalendarioFerias.tsx',
      'src/components/ferias/FeriasRelatorioDialog.tsx',
    ];
    for (const arquivo of arquivos) {
      const texto = ler(arquivo);
      expect(texto).not.toMatch(/ferias[\s\S]{0,200}'aprovado'/);
      expect(texto).not.toMatch(/'cancelado'/);
    }
  });
});
