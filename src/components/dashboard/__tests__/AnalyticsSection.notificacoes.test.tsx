// Etapa 104 do QA: o painel do dashboard nao pode ter a terceira copia da lista
// de notificacoes (consulta propria + estado local) nem marcar como lida sem
// escopo de empresa. Ele consome o hook.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = readFileSync(resolve(__dirname, '../AnalyticsSection.tsx'), 'utf-8');

describe('notificações do dashboard (Etapa 104)', () => {
  it('usa o hook useNotificacoes', () => {
    expect(src).toContain("import { useNotificacoes } from '@/hooks/useNotificacoes';");
    expect(src).toContain('useNotificacoes()');
  });

  it('não consulta mais notificacoes direto nem guarda estado local', () => {
    expect(src).not.toContain('useState<Notificacao[]>');
    expect(src).not.toContain(".limit(20)");
  });

  it('não faz update solto de notificacoes', () => {
    expect(src).not.toContain("update(validateTablePayload('notificacoes'");
    expect(src).not.toContain('.select(\'*\')');
  });

  it('marcar como lida passa pelo hook', () => {
    expect(src).toContain('marcarComoLida(id)');
    expect(src).toContain('marcarTodasComoLidas()');
  });

  it('mantém o toque de notificação nova (toast) no canal realtime', () => {
    expect(src).toContain('notif-toast-');
    expect(src).toContain('toast.info(payload.new.titulo');
  });
});
