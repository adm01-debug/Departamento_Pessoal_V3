// Etapa 096 do QA: guarda contra o painel voltar a afirmar saude de uma fila
// que nao tem produtor nem consumidor.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = readFileSync(resolve(__dirname, '../AdminOperacaoPage.tsx'), 'utf-8');

describe('painel de DLQ (Etapa 096)', () => {
  it('não afirma mais que a fila está saudável', () => {
    expect(src).not.toContain('DLQ. Fila saudável');
    expect(src).not.toContain('EmptyState msg="Nenhuma tarefa em DLQ');
  });

  it('explica que não há worker de fila', () => {
    expect(src).toContain('Sem worker de fila');
  });

  it('badge não apresenta "0 tipos" como medição', () => {
    expect(src).not.toContain('} tipos`}');
    expect(src).toContain("'sem worker'");
  });

  it('mantém a seção e a leitura da DLQ', () => {
    expect(src).toContain('Dead-Letter Queue');
    expect(src).toContain("queryKey: ['admin-op', 'dlq']");
  });
});
