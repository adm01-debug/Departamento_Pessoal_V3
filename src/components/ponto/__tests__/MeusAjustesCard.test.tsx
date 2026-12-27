import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { hook, criar, cancelar } = vi.hoisted(() => ({ hook: vi.fn(), criar: vi.fn(), cancelar: vi.fn() }));
vi.mock('@/hooks/usePontoMelhorado', () => ({ usePontoMelhorado: hook }));
// A moldura animada tem teste próprio; aqui interessa o formulário.
vi.mock('@/components/ui/cascade-dialog', () => ({
  CascadeDialogFrame: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div>{children}</div> : null,
}));
vi.mock('@/components/ui/dialog', () => {
  const Bloco = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  return { DialogHeader: Bloco, DialogTitle: Bloco, DialogDescription: Bloco, DialogFooter: Bloco };
});
// O calendário do sistema abre num popover; o teste só precisa escolher o dia.
vi.mock('@/components/ui/date-picker', () => ({
  DatePicker: ({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) => (
    <input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select aria-label="Batida *" value={value} onChange={(e) => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

import { MeusAjustesCard } from '../MeusAjustesCard';
import { erroDoPedido } from '../pedidoAjuste';

const pedido = (status: string, extra = {}) => ({
  id: `p-${status}`,
  data_ponto: '2026-12-15',
  hora_sugerida: '12:05:00',
  tipo_ponto: 'saida',
  motivo: 'esqueci de bater',
  status,
  ...extra,
});
const montar = (solicitacoes: unknown[], usaRelogio = false) => {
  hook.mockReturnValue({
    solicitacoes,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    criarSolicitacao: { mutateAsync: criar },
    cancelarSolicitacao: { mutateAsync: cancelar, isPending: false },
  });
  return render(<MeusAjustesCard colaboradorId="col-1" empresaId="emp-1" usaRelogio={usaRelogio} />);
};

describe('MeusAjustesCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    criar.mockResolvedValue({});
    cancelar.mockResolvedValue(undefined);
  });

  it('pede só os próprios pedidos e mostra a situação de cada um', () => {
    montar([
      pedido('pendente'),
      pedido('aprovada'),
      pedido('rejeitada', { observacoes_gestor: 'você folgou' }),
      pedido('cancelada'),
    ]);
    expect(hook).toHaveBeenCalledWith('emp-1', 'col-1');
    for (const t of ['Pendente', 'Aprovado', 'Rejeitado', 'Cancelado', 'Resposta: você folgou'])
      expect(screen.getByText(t)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Cancelar' })).toHaveLength(1);
  });

  it('não envia sem motivo e diz o que falta', async () => {
    montar([]);
    fireEvent.click(screen.getByRole('button', { name: 'Pedir ajuste' }));
    fireEvent.change(screen.getByLabelText('Dia *'), { target: { value: '2026-12-15' } });
    fireEvent.change(screen.getByLabelText('Horário certo *'), { target: { value: '12:05' } });
    fireEvent.change(screen.getByLabelText('Batida *'), { target: { value: 'saida' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Explique o motivo');
    expect(criar).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Motivo *'), { target: { value: '  esqueci de bater na saída  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    await waitFor(() =>
      expect(criar).toHaveBeenCalledWith({
        data_ponto: '2026-12-15',
        hora_sugerida: '12:05',
        tipo_ponto: 'saida',
        motivo: 'esqueci de bater na saída',
        colaborador_id: 'col-1',
        empresa_id: 'emp-1',
        hora_original: null,
      })
    );
  });

  it('quem usa o relógio da unidade é orientado a falar com o RH', () => {
    montar([], true);
    expect(screen.queryByRole('button', { name: 'Pedir ajuste' })).toBeNull();
    expect(screen.getByText(/peça a correção ao RH/)).toBeInTheDocument();
  });

  it('só cancela depois de confirmar', async () => {
    montar([pedido('pendente')]);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(cancelar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' }));
    await waitFor(() => expect(cancelar).toHaveBeenCalledWith('p-pendente'));
  });

  it('mostra os 10 mais recentes e avisa que há mais', () => {
    montar(Array.from({ length: 12 }, (_, i) => pedido('aprovada', { id: `p-${i}` })));
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos (12)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
  });

  it('recusa dia futuro', () => {
    const p = {
      data_ponto: '2026-12-28',
      hora_sugerida: '08:00',
      tipo_ponto: 'entrada' as const,
      motivo: 'motivo comprido',
    };
    expect(erroDoPedido(p, '2026-12-27')).toContain('futuro');
    expect(erroDoPedido(p, '2026-12-28')).toBeNull();
  });
});
