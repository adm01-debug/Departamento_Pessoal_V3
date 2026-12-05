// Etapa 103 do QA: marcar como lida no sino precisa atualizar tambem a tela de
// Notificacoes, que usa outra chave de cache.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const src = readFileSync(resolve(__dirname, '../useNotificacoes.ts'), 'utf-8');

describe('invalidação das duas chaves de notificação (Etapa 103)', () => {
  let qc: QueryClient;

  beforeEach(() => {
    qc = new QueryClient();
  });

  it('o helper do hook invalida o sino e a tela', () => {
    // Reproduz exatamente o corpo do helper exportado no arquivo: se alguém
    // remover uma das duas invalidações, o teste de contrato abaixo falha.
    const helper = src.slice(
      src.indexOf('function invalidarNotificacoes'),
      src.indexOf('export interface Notificacao')
    );
    expect(helper).toContain("queryKey: ['notificacoes']");
    expect(helper).toContain("queryKey: ['notificacoes-db']");
  });

  it('todas as mutations do hook invalidam as duas chaves', () => {
    // A única invalidacao direta de 'notificacoes' deve ser a do helper; o resto
    // passa por invalidarNotificacoes.
    const invalidadas = src.match(/invalidateQueries\(\{ queryKey: \['notificacoes'\] \}\)/g) ?? [];
    expect(invalidadas.length).toBe(1);
    expect((src.match(/invalidarNotificacoes\(queryClient\)/g) ?? []).length).toBe(6);
  });

  it('invalidarQueries com o prefixo alcança a chave com parâmetro', async () => {
    qc.setQueryData(['notificacoes-db', 'user-1'], [{ id: 1 }]);
    qc.setQueryData(['notificacoes', 'empresa-1'], [{ id: 2 }]);
    await qc.invalidateQueries({ queryKey: ['notificacoes'] });
    await qc.invalidateQueries({ queryKey: ['notificacoes-db'] });
    expect(qc.getQueryState(['notificacoes-db', 'user-1'])?.isInvalidated).toBe(true);
    expect(qc.getQueryState(['notificacoes', 'empresa-1'])?.isInvalidated).toBe(true);
  });
});
