import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { toast } from 'sonner';
import { WorkflowDesigner, type WfNode } from '../WorkflowDesigner';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn() } }));

const node = (id: string, type: WfNode['type'], x: number): WfNode => ({
  id,
  type,
  x,
  y: 100,
  label: id,
  config: {},
});

const ports = (container: HTMLElement) => Array.from(container.querySelectorAll('circle.cursor-crosshair'));

describe('WorkflowDesigner — conexões', () => {
  it('porta de entrada do nó Fim recebe conexão e o fluxo salva', () => {
    const onSave = vi.fn();
    const { container } = render(
      <WorkflowDesigner initialNodes={[node('S', 'start', 0), node('E', 'end', 300)]} onSave={onSave} />
    );
    const [startOut, endIn] = ports(container);
    fireEvent.pointerDown(startOut);
    fireEvent.pointerDown(endIn);
    fireEvent.click(screen.getByText('Salvar Workflow'));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][1]).toEqual([expect.objectContaining({ from: 'S', to: 'E' })]);
  });

  it('porta de entrada de aprovador recebe conexão (Start → Aprovador → Fim)', () => {
    const onSave = vi.fn();
    const { container } = render(
      <WorkflowDesigner
        initialNodes={[node('S', 'start', 0), node('A', 'aprovador', 200), node('E', 'end', 500)]}
        onSave={onSave}
      />
    );
    const [startOut, aIn, aOut, endIn] = ports(container);
    fireEvent.pointerDown(startOut);
    fireEvent.pointerDown(aIn);
    fireEvent.pointerDown(aOut);
    fireEvent.pointerDown(endIn);
    fireEvent.click(screen.getByText('Salvar Workflow'));
    expect(onSave).toHaveBeenCalledTimes(1);
    const conns = onSave.mock.calls[0][1] as Array<{ from: string; to: string }>;
    expect(conns.map((c) => `${c.from}->${c.to}`)).toEqual(['S->A', 'A->E']);
  });

  it('Limpar com conexão pendente não derruba o canvas', () => {
    const { container } = render(
      <WorkflowDesigner initialNodes={[node('S', 'start', 0), node('E', 'end', 300)]} onSave={vi.fn()} />
    );
    fireEvent.pointerDown(ports(container)[0]);
    fireEvent.click(screen.getByText('Limpar'));
    fireEvent.pointerMove(container.querySelector('svg') as SVGSVGElement, { clientX: 50, clientY: 50 });
    expect(ports(container)).toHaveLength(0);
  });

  it('ciclo A → B → A é bloqueado: nenhum save e aviso ao usuário', () => {
    const onSave = vi.fn();
    const { container } = render(
      <WorkflowDesigner
        initialNodes={[node('S', 'start', 0), node('A', 'aprovador', 200), node('B', 'aprovador', 400)]}
        initialConnections={[
          { id: 'c1', from: 'S', to: 'A' },
          { id: 'c2', from: 'A', to: 'B' },
          { id: 'c3', from: 'B', to: 'A' },
        ]}
        onSave={onSave}
      />
    );
    expect(ports(container).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText('Salvar Workflow'));

    expect(onSave).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Ciclo detectado no fluxo!');
    expect(toast.error).toHaveBeenCalledWith('Corrija os erros antes de salvar');
  });

  it('nó sem entrada ou sem saída bloqueia o save', () => {
    const onSave = vi.fn();
    render(
      <WorkflowDesigner
        initialNodes={[node('S', 'start', 0), node('A', 'aprovador', 200), node('E', 'end', 400)]}
        initialConnections={[{ id: 'c1', from: 'S', to: 'E' }]}
        onSave={onSave}
      />
    );

    fireEvent.click(screen.getByText('Salvar Workflow'));

    expect(onSave).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Corrija os erros antes de salvar');
  });

  it('fluxo válido persiste nós e conexões com os SLA configurados', () => {
    const onSave = vi.fn();
    render(
      <WorkflowDesigner
        initialNodes={[
          node('S', 'start', 0),
          { ...node('A', 'aprovador', 200), config: { nivel: 1, sla_horas: 48, papel: 'gestor' } },
          node('E', 'end', 400),
        ]}
        initialConnections={[
          { id: 'c1', from: 'S', to: 'A' },
          { id: 'c2', from: 'A', to: 'E' },
        ]}
        onSave={onSave}
      />
    );

    fireEvent.click(screen.getByText('Salvar Workflow'));

    expect(onSave).toHaveBeenCalledTimes(1);
    const [nodos, conexoes] = onSave.mock.calls[0] as [WfNode[], Array<{ from: string; to: string }>];
    expect(nodos.map((n) => n.type)).toEqual(['start', 'aprovador', 'end']);
    expect(nodos[1].config).toMatchObject({ sla_horas: 48, papel: 'gestor' });
    expect(conexoes.map((c) => `${c.from}->${c.to}`)).toEqual(['S->A', 'A->E']);
  });

  it('remover um nó derruba as conexões dele, sem deixar aresta pendurada', () => {
    const onSave = vi.fn();
    render(
      <WorkflowDesigner
        initialNodes={[node('S', 'start', 0), node('A', 'aprovador', 200), node('E', 'end', 400)]}
        initialConnections={[
          { id: 'c1', from: 'S', to: 'A' },
          { id: 'c2', from: 'A', to: 'E' },
        ]}
        onSave={onSave}
      />
    );

    // abre o painel de propriedades clicando no nó e exclui por lá
    fireEvent.click(screen.getByText('A'));
    fireEvent.click(screen.getByRole('button', { name: /remover nó/i }));

    fireEvent.click(screen.getByText('Salvar Workflow'));
    const conexoes = (onSave.mock.calls[0]?.[1] ?? []) as Array<{ from: string; to: string }>;
    expect(conexoes.some((c) => c.from === 'A' || c.to === 'A')).toBe(false);
    // sem o aprovador o fluxo não passa na validação: nada é salvo
    expect(onSave).not.toHaveBeenCalled();
  });
});
