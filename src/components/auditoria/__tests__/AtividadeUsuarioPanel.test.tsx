import type { ReactNode } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { wrapper as queryWrapper } from '@/test/queryWrapper';
import { AtividadeUsuarioPanel } from '../AtividadeUsuarioPanel';
import {
  LIMITE_ATIVIDADE_USUARIO,
  dedupEventosAtividade,
  resumirAtividadeUsuario,
  rotuloAcao,
  usuariosDaTrilha,
  type EventoAtividadeUsuario,
} from '../atividadeUsuario';

const { mockRpc } = vi.hoisted(() => ({ mockRpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mockRpc } }));

// Radix Select não abre em jsdom; o mock da casa troca o gatilho por botões
// clicáveis, então a seleção do usuário é exercitada de verdade.
const selectState = vi.hoisted(() => ({ onValueChange: undefined as ((valor: string) => void) | undefined }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: { children?: ReactNode; onValueChange?: (valor: string) => void }) => {
    selectState.onValueChange = onValueChange;
    return <div>{children}</div>;
  },
  SelectTrigger: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
  SelectContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children, value }: { children?: ReactNode; value: string }) => (
    <button type="button" onClick={() => selectState.onValueChange?.(value)}>
      {children}
    </button>
  ),
}));

const USUARIOS = [{ id: 'u-1', email: 'rh@empresa.com', eventos: 3 }];

function evento(over: Partial<EventoAtividadeUsuario> = {}): EventoAtividadeUsuario {
  return {
    source_table: 'audit_log',
    entidade: 'colaboradores',
    entidade_id: 'c-1',
    acao: 'UPDATE',
    created_at: '2026-11-25T10:00:00.000Z',
    ...over,
  };
}

async function selecionarUsuario() {
  await userEvent.click(screen.getByRole('button', { name: /rh@empresa\.com/ }));
}

beforeEach(() => {
  mockRpc.mockReset();
  selectState.onValueChange = undefined;
});

describe('atividadeUsuario — regras puras', () => {
  it('colapsa o mesmo fato gravado em mais de uma tabela de log', () => {
    const consolidados = dedupEventosAtividade([
      evento({ source_table: 'audit_log' }),
      evento({ source_table: 'auditoria_logs' }),
      evento({ source_table: 'auditoria_logs' }),
    ]);

    expect(consolidados).toHaveLength(1);
    expect(consolidados[0].fontes).toEqual(['audit_log', 'auditoria_logs']);
  });

  it('mantém separados fatos com data, registro ou ação diferentes', () => {
    const consolidados = dedupEventosAtividade([
      evento(),
      evento({ created_at: '2026-11-26T10:00:00.000Z' }),
      evento({ entidade_id: 'c-2' }),
      evento({ acao: 'DELETE' }),
    ]);

    expect(consolidados).toHaveLength(4);
  });

  it('conta ações e entidades distintas já consolidadas', () => {
    const resumo = resumirAtividadeUsuario(
      dedupEventosAtividade([
        evento({ acao: 'INSERT' }),
        evento({ acao: 'UPDATE' }),
        evento({ acao: 'DELETE' }),
        evento({ acao: 'INSERT', entidade: 'ferias', entidade_id: 'f-1' }),
      ])
    );

    expect(resumo).toEqual({ total: 4, inseridos: 2, alterados: 1, excluidos: 1, entidades: 2 });
  });

  it('traduz as ações e devolve a original quando não conhece', () => {
    expect(rotuloAcao('INSERT')).toBe('Inclusão');
    expect(rotuloAcao('UPDATE')).toBe('Alteração');
    expect(rotuloAcao('DELETE')).toBe('Exclusão');
    expect(rotuloAcao('EXECUTE_CALC')).toBe('EXECUTE_CALC');
  });

  it('monta o seletor pela trilha, ignora ação do sistema e ordena por volume', () => {
    const usuarios = usuariosDaTrilha([
      { user_id: 'u-1', user_email: 'a@empresa.com' },
      { user_id: null, user_email: null },
      { user_id: 'u-2', user_email: 'b@empresa.com' },
      { user_id: 'u-2', user_email: 'b@empresa.com' },
    ]);

    expect(usuarios).toEqual([
      { id: 'u-2', email: 'b@empresa.com', eventos: 2 },
      { id: 'u-1', email: 'a@empresa.com', eventos: 1 },
    ]);
  });

  it('cai no id quando a trilha não tem e-mail do autor', () => {
    expect(usuariosDaTrilha([{ user_id: 'u-9' }])).toEqual([{ id: 'u-9', email: 'u-9', eventos: 1 }]);
  });
});

describe('AtividadeUsuarioPanel', () => {
  it('avisa quando a trilha carregada não identifica nenhum usuário', () => {
    render(<AtividadeUsuarioPanel usuarios={[]} />, { wrapper: queryWrapper });

    expect(screen.getByText(/só tem ações do sistema/i)).toBeInTheDocument();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('só consulta o banco depois que um usuário é escolhido', async () => {
    mockRpc.mockResolvedValue({ data: [evento()], error: null });
    render(<AtividadeUsuarioPanel usuarios={USUARIOS} />, { wrapper: queryWrapper });

    expect(mockRpc).not.toHaveBeenCalled();

    await selecionarUsuario();

    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith('get_audit_trail_by_user', {
        _user_id: 'u-1',
        _limit: LIMITE_ATIVIDADE_USUARIO,
      })
    );
  });

  it('mostra os eventos consolidados e diz de quantos registros vieram', async () => {
    mockRpc.mockResolvedValue({
      data: [
        evento({ source_table: 'audit_log' }),
        evento({ source_table: 'auditoria_logs' }),
        evento({ acao: 'INSERT', entidade: 'ferias', entidade_id: 'f-1' }),
      ],
      error: null,
    });
    render(<AtividadeUsuarioPanel usuarios={USUARIOS} />, { wrapper: queryWrapper });
    await selecionarUsuario();

    expect(await screen.findByText('Alteração')).toBeInTheDocument();
    expect(screen.getByText('Inclusão')).toBeInTheDocument();
    expect(screen.getByText('audit_log, auditoria_logs')).toBeInTheDocument();
    expect(screen.getByText(/2 evento\(s\) em 2 entidade\(s\), consolidados de 3 registro\(s\)/)).toBeInTheDocument();
  });

  it('erro de permissão não vira "nenhuma atividade"', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'permission denied' } });
    render(<AtividadeUsuarioPanel usuarios={USUARIOS} />, { wrapper: queryWrapper });
    await selecionarUsuario();

    expect(await screen.findByTestId('atividade-usuario-sem-permissao')).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma alteração registrada/i)).not.toBeInTheDocument();
  });

  it('distingue trilha vazia de falha de permissão', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    render(<AtividadeUsuarioPanel usuarios={USUARIOS} />, { wrapper: queryWrapper });
    await selecionarUsuario();

    expect(await screen.findByText(/Nenhuma alteração registrada para rh@empresa\.com/)).toBeInTheDocument();
    expect(screen.queryByTestId('atividade-usuario-sem-permissao')).not.toBeInTheDocument();
  });

  it('avisa que há eventos mais antigos quando bate no teto da consulta', async () => {
    mockRpc.mockResolvedValue({
      data: Array.from({ length: LIMITE_ATIVIDADE_USUARIO }, (_, i) =>
        evento({ entidade_id: `c-${i}`, created_at: `2026-11-25T10:00:${String(i % 60).padStart(2, '0')}.000Z` })
      ),
      error: null,
    });
    render(<AtividadeUsuarioPanel usuarios={USUARIOS} />, { wrapper: queryWrapper });
    await selecionarUsuario();

    expect(
      await screen.findByText(new RegExp(`Limite de ${LIMITE_ATIVIDADE_USUARIO} registros atingido`))
    ).toBeInTheDocument();
  });
});
