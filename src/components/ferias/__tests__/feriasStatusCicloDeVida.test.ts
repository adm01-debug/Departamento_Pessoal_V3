import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Fonte do ciclo de vida: supabase/migrations/20261128120000_ferias_status_ciclo_de_vida.sql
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

const MIGRATION = 'supabase/migrations/20261128120000_ferias_status_ciclo_de_vida.sql';

describe('ferias.status: codigo e banco falam a mesma lingua', () => {
  it('a migration declara exatamente as 10 grafias do ciclo de vida', () => {
    const sql = ler(MIGRATION);
    // A grafia velha so pode aparecer em comentario; no SQL executavel, nao.
    const executavel = sql
      .split('\n')
      .filter((linha) => !linha.trimStart().startsWith('--'))
      .join('\n');
    expect(executavel).not.toMatch(/'aprovado'/);
    expect(executavel).not.toMatch(/'cancelado'/);
    const bloco = sql.slice(sql.indexOf('ADD CONSTRAINT chk_ferias_status'));
    for (const status of CICLO) {
      expect(bloco).toContain(`'${status}'`);
    }
  });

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
