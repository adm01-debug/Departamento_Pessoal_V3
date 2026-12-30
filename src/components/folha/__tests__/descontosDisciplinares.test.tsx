import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  consolidarPendencias,
  mensagemConsumo,
  MOTIVO_SEM_HOLERITE,
  MOTIVO_SEM_PAPEL,
  pendenciasDaCompetencia,
  resumirPendencias,
  type HoleriteDaCompetencia,
  type PendenciaDescontoRow,
} from '../descontosDisciplinares';

const { mockRpc, mockFrom, toastSuccess, toastError } = vi.hoisted(() => ({
  mockRpc: vi.fn(),
  mockFrom: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: mockRpc, from: mockFrom },
}));
vi.mock('@/hooks', () => ({ useAuth: () => ({ user: { id: 'user-rh' } }) }));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

import { DescontosDisciplinaresPendentesCard } from '../DescontosDisciplinaresPendentesCard';

const pendencia = (over: Partial<PendenciaDescontoRow> = {}): PendenciaDescontoRow => ({
  id: 'p1',
  medida_id: 'm1',
  colaborador_id: 'colab-1',
  competencia: '2026-07',
  valor: 420.5,
  dias: 3,
  status: 'pendente',
  tipo_integracao: 'lancamento_folha_pendente',
  ...over,
});

const holerite = (over: Partial<HoleriteDaCompetencia> = {}): HoleriteDaCompetencia => ({
  id: 'hol-1',
  colaborador_id: 'colab-1',
  colaborador_nome: 'Ana Souza',
  ...over,
});

describe('pendenciasDaCompetencia', () => {
  it('mantém só a fila de folha pendente até a competência escolhida', () => {
    const linhas = [
      pendencia({ id: 'atual' }),
      pendencia({ id: 'antiga', competencia: '2026-05' }),
      pendencia({ id: 'sem-competencia', competencia: null }),
      pendencia({ id: 'futura', competencia: '2026-09' }),
      pendencia({ id: 'ja-aplicada', status: 'aplicado' }),
      pendencia({ id: 'outro-tipo', tipo_integracao: 'afastamento' }),
      pendencia({ id: 'sem-colaborador', colaborador_id: null }),
    ];
    expect(pendenciasDaCompetencia(linhas, '2026-07').map((l) => l.id)).toEqual(['atual', 'antiga', 'sem-competencia']);
  });
});

describe('consolidarPendencias', () => {
  it('libera a aplicação quando existe holerite mensal e o papel permite', () => {
    const [linha] = consolidarPendencias([pendencia()], [holerite()], '2026-07', true);
    expect(linha).toMatchObject({
      colaboradorId: 'colab-1',
      colaboradorNome: 'Ana Souza',
      holeriteId: 'hol-1',
      valor: 420.5,
      dias: 3,
      bloqueio: null,
    });
  });

  it('bloqueia com motivo quando o holerite da competência não existe', () => {
    const [linha] = consolidarPendencias([pendencia()], [], '2026-07', true);
    expect(linha.holeriteId).toBeNull();
    expect(linha.bloqueio).toBe(MOTIVO_SEM_HOLERITE);
  });

  it('bloqueia por falta de papel mesmo havendo holerite', () => {
    const [linha] = consolidarPendencias([pendencia()], [holerite()], '2026-07', false);
    expect(linha.bloqueio).toBe(MOTIVO_SEM_PAPEL);
  });

  it('não cruza holerite de outro colaborador', () => {
    const [linha] = consolidarPendencias([pendencia()], [holerite({ colaborador_id: 'colab-9' })], '2026-07', true);
    expect(linha.holeriteId).toBeNull();
  });
});

describe('resumirPendencias', () => {
  it('conta aplicáveis, bloqueadas e o valor total', () => {
    const consolidadas = consolidarPendencias(
      [pendencia(), pendencia({ id: 'p2', colaborador_id: 'colab-2', valor: 100 })],
      [holerite()],
      '2026-07',
      true
    );
    expect(resumirPendencias(consolidadas)).toEqual({ total: 2, aplicaveis: 1, bloqueadas: 1, valorTotal: 520.5 });
  });
});

describe('mensagemConsumo', () => {
  it('não declara sucesso quando o banco não aplicou nada', () => {
    expect(mensagemConsumo(0)).toMatch(/Nenhuma pendência foi aplicada/);
    expect(mensagemConsumo(2)).toBe('2 desconto(s) disciplinar(es) lançado(s) no holerite.');
  });
});

/** Encadeamento mínimo do PostgREST: tudo devolve o próprio objeto e ele é awaitable. */
function chain(resultado: { data: unknown; error: unknown }) {
  const obj: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order', 'filter']) obj[m] = () => obj;
  obj.then = (resolve: (v: unknown) => unknown) => Promise.resolve(resultado).then(resolve);
  return obj;
}

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <DescontosDisciplinaresPendentesCard empresaId="emp-1" competencia="2026-07" />
    </QueryClientProvider>
  );
}

describe('DescontosDisciplinaresPendentesCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockImplementation((fn: string) =>
      fn === 'get_user_roles'
        ? Promise.resolve({ data: ['rh'], error: null })
        : Promise.resolve({ data: 1, error: null })
    );
  });

  function comDados(pendencias: PendenciaDescontoRow[], holerites: HoleriteDaCompetencia[]) {
    mockFrom.mockImplementation((tabela: string) =>
      chain({ data: tabela === 'holerites' ? holerites : pendencias, error: null })
    );
  }

  it('aplica o desconto chamando a RPC com holerite, colaborador e competência', async () => {
    comDados([pendencia()], [holerite()]);
    renderCard();

    const botao = await screen.findByRole('button', { name: /Aplicar no holerite/i });
    await userEvent.click(botao);

    expect(mockRpc).toHaveBeenCalledWith('consumir_pendencias_medida_no_holerite', {
      p_holerite_id: 'hol-1',
      p_colaborador_id: 'colab-1',
      p_competencia: '2026-07',
    });
  });

  it('mostra o motivo em vez de botão quando não há holerite calculado', async () => {
    comDados([pendencia()], []);
    renderCard();

    expect(await screen.findByText(MOTIVO_SEM_HOLERITE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Aplicar no holerite/i })).not.toBeInTheDocument();
  });

  it('diz que a fila está vazia sem inventar que não há desconto', async () => {
    comDados([], []);
    renderCard();
    expect(await screen.findByText(/Nenhum desconto disciplinar na fila para 2026-07/i)).toBeInTheDocument();
  });

  it('na falha de leitura avisa que isso não prova ausência de pendência', async () => {
    mockFrom.mockImplementation(() => chain({ data: null, error: { message: 'permission denied' } }));
    renderCard();

    const erro = await screen.findByTestId('descontos-disciplinares-erro');
    expect(erro.textContent).toMatch(/NÃO significa que não haja desconto pendente/);
  });
});
