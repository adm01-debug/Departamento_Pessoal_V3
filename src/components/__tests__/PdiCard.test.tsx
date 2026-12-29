import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PdiCard } from '@/components/avaliacao/PdiCard';
import {
  PROGRESSO_PDI_DISPONIVEL,
  derivarPdi,
  type ColaboradorPdi,
  type PdiDerivado,
} from '@/components/avaliacao/pdiComum';

/**
 * ============================================================================
 * Prova do CARD de PDI (as seis regiões).
 *
 * A região B lê `pdi_plano_desenvolvimento.progresso` (etapa 175 do QA). O ponto
 * não-negociável: NADA é inventado. `NULL` vira "Progresso não acompanhado" e
 * "—", nunca 0%; o status jamais é convertido em percentual.
 * ============================================================================
 */

const AGORA = new Date('2026-06-15T12:00:00').getTime();
const emDias = (n: number) => new Date(AGORA + n * 86_400_000).toISOString().slice(0, 10);

const COLABORADORES: ColaboradorPdi[] = [
  {
    id: 'c1',
    nome_completo: 'Carlos Eduardo Lima',
    cargo: 'Desenvolvedor Frontend',
    departamento: 'Tecnologia',
    foto_url: 'https://exemplo/carlos.jpg',
  },
];

/** Item derivado pelo MESMO caminho que a aba usa. */
function item(extra: Record<string, unknown> = {}, colaboradores: ColaboradorPdi[] = COLABORADORES): PdiDerivado {
  return derivarPdi(
    {
      id: 'p1',
      colaborador_id: 'c1',
      titulo: 'Trilha de Arquitetura Frontend',
      competencia_foco: 'Arquitetura de software',
      acao_desenvolvimento: 'Curso avançado de padrões de projeto + mentoria com o tech lead.',
      prazo: emDias(45),
      status: 'em_andamento',
      comentarios: 'Progresso semanal reportado ao gestor.',
      created_at: '2026-05-01T10:00:00',
      updated_at: '2026-06-01T10:00:00',
      colaborador: { nome_completo: 'Carlos Eduardo Lima' },
      ...extra,
    },
    colaboradores,
    AGORA
  );
}

describe('PdiCard — identificação (região A)', () => {
  it('mostra título, colaborador, cargo · departamento e competência', () => {
    render(<PdiCard item={item()} />);
    expect(screen.getByRole('heading', { name: 'Trilha de Arquitetura Frontend' })).toBeInTheDocument();
    expect(screen.getByText('Carlos Eduardo Lima')).toBeInTheDocument();
    expect(screen.getByText('Desenvolvedor Frontend · Tecnologia')).toBeInTheDocument();
    expect(screen.getByText('Arquitetura de software')).toBeInTheDocument();
  });

  it('usa a FOTO real do colaborador quando existe', () => {
    const { container } = render(<PdiCard item={item()} />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://exemplo/carlos.jpg');
  });

  it('sem foto, cai nas iniciais (nada de imagem quebrada)', () => {
    const semFoto = COLABORADORES.map(({ foto_url: _f, ...resto }) => resto);
    render(<PdiCard item={item({}, semFoto)} />);
    expect(screen.getByText('CL')).toBeInTheDocument();
  });

  it('omite cargo/departamento quando o dado não existe', () => {
    render(<PdiCard item={item({ colaborador_id: 'outro' }, [])} />);
    expect(screen.queryByText(/·/)).not.toBeInTheDocument();
  });
});

describe('PdiCard — progresso (região B) lido do banco', () => {
  it('sem percentual grava estado honesto (barra vazia + "—"), nunca 0%', () => {
    render(<PdiCard item={item({ titulo: 'Plano sem progresso' })} />);
    expect(screen.getByText('Progresso não acompanhado')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('mostra o percentual real quando a coluna tem valor', () => {
    render(<PdiCard item={item({ progresso: 40 })} />);
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByText('40% de execução registrada')).toBeInTheDocument();
    expect(screen.queryByText('Progresso não acompanhado')).not.toBeInTheDocument();
  });

  it('não deriva percentual do status concluído', () => {
    render(<PdiCard item={item({ status: 'concluido' })} />);
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('100%')).not.toBeInTheDocument();
  });

  it('o controle de 0 a 100 grava o valor informado', async () => {
    const onInformarProgresso = vi.fn();
    render(
      <PdiCard item={item({ progresso: 30, titulo: 'Plano ajustável' })} onInformarProgresso={onInformarProgresso} />
    );
    const slider = screen.getByLabelText('Progresso de Plano ajustável');
    expect(slider).toHaveValue('30');
    // jsdom não calcula a geometria do range: o evento é disparado direto,
    // como o navegador faria ao arrastar até 60.
    fireEvent.change(slider, { target: { value: '60' } });
    expect(onInformarProgresso).toHaveBeenCalledWith(expect.objectContaining({ id: expect.anything() }), 60);
  });

  it('sem permissão de escrita o controle não aparece', () => {
    render(<PdiCard item={item({ titulo: 'Somente leitura' })} />);
    expect(screen.queryByLabelText('Progresso de Somente leitura')).not.toBeInTheDocument();
  });

  it('o interruptor da aba está ligado para o dado real', () => {
    expect(PROGRESSO_PDI_DISPONIVEL).toBe(true);
  });
});

describe('PdiCard — ação, prazo e status (regiões C, D e E)', () => {
  it('rotula a ação como "Ação de desenvolvimento" (nunca "próxima ação")', () => {
    render(<PdiCard item={item()} />);
    expect(screen.getByText('Ação de desenvolvimento')).toBeInTheDocument();
    expect(screen.getByText(/Curso avançado de padrões de projeto/)).toBeInTheDocument();
    expect(screen.queryByText(/próxima ação/i)).not.toBeInTheDocument();
  });

  it('mostra o prazo com a data real e os dias restantes', () => {
    render(<PdiCard item={item({ prazo: emDias(45) })} />);
    expect(screen.getByText('45 dias restantes')).toBeInTheDocument();
    expect(screen.getByText('Dentro do prazo')).toBeInTheDocument();
  });

  it('marca prazo vencido como atraso, sem trocar o status do plano', () => {
    render(<PdiCard item={item({ prazo: emDias(-8), status: 'em_andamento' })} />);
    expect(screen.getByText('8 dias em atraso')).toBeInTheDocument();
    expect(screen.getByText('Prazo vencido')).toBeInTheDocument();
    // O status do PLANO continua sendo o do registro.
    expect(screen.getByText('Em Andamento')).toBeInTheDocument();
  });

  it('plano pendente: status real e situação do prazo convivem como conceitos distintos', () => {
    render(<PdiCard item={item({ status: 'pendente', prazo: emDias(20) })} />);
    expect(screen.getByText('Pendente')).toBeInTheDocument();
    expect(screen.getByText('Dentro do prazo')).toBeInTheDocument();
  });
});

describe('PdiCard — ações (região F)', () => {
  it('"Ver PDI" entrega o item para quem abriu o card', async () => {
    const onVerPdi = vi.fn();
    render(<PdiCard item={item()} onVerPdi={onVerPdi} />);
    await userEvent.click(screen.getByRole('button', { name: /Ver PDI/ }));
    expect(onVerPdi).toHaveBeenCalledTimes(1);
    expect(onVerPdi.mock.calls[0][0].titulo).toBe('Trilha de Arquitetura Frontend');
  });

  it('sem handler não inventa ação: nenhum botão "Ver PDI"', () => {
    render(<PdiCard item={item()} />);
    expect(screen.queryByRole('button', { name: /Ver PDI/ })).not.toBeInTheDocument();
  });

  // AJUSTADO NO RESGATE: na muri o menu só aparecia com `onFiltrarColaborador`.
  // A main passou a ter `Exportar PDF` dentro dele (PdiCard.tsx:280), que não
  // depende de prop nenhuma — o menu existe sempre e NÃO é controle morto. O que
  // segue valendo, e é o que este caso prova: item de filtro só com o handler.
  it('o menu traz Exportar PDF sempre e o filtro por colaborador só com handler', async () => {
    const { rerender } = render(<PdiCard item={item()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mais ações do PDI' }));
    expect(screen.getByRole('menuitem', { name: /Exportar PDF/ })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Filtrar por este colaborador/ })).not.toBeInTheDocument();

    rerender(<PdiCard item={item()} onFiltrarColaborador={vi.fn()} />);
    expect(screen.getByRole('menuitem', { name: /Filtrar por este colaborador/ })).toBeInTheDocument();
  });
});
