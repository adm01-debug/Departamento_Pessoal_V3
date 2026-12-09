/**
 * UI-06 (etapa 079): a trilha do ciclo de avaliação mostrava duas etapas
 * concluídas e "Feedbacks" como atual em produção — dado inventado, porque
 * `MOCK_VISUAL_TRILHA` era `true` fixo e `ciclos_avaliacao` não tem campo de
 * fase. A regressão que este teste trava: nenhuma etapa pode afirmar progresso
 * fora do modo de demonstração explícito (`VITE_MOCK_TRILHA=true` em DEV).
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CicloAtivoPanel } from '@/components/avaliacao/CicloAtivoPanel';

const contadores = { concluidas: 3, emAndamento: 1, atrasadas: 2 };

function renderPainel() {
  return render(
    <CicloAtivoPanel
      ciclo={{
        id: 'ciclo-1',
        nome: 'Ciclo 2026',
        descricao: 'Ciclo anual',
        tipo: 'anual',
        data_inicio: '2026-01-01',
        data_fim: '2026-12-31',
      }}
      progresso={42}
      contadores={contadores}
    />
  );
}

describe('CicloAtivoPanel — trilha honesta (etapa 079)', () => {
  it('mantém os cinco marcos da estrutura do processo', () => {
    renderPainel();
    for (const rotulo of ['Planejamento', 'Avaliações', 'Feedbacks', 'Calibração', 'Encerramento']) {
      expect(screen.getByText(rotulo)).toBeInTheDocument();
    }
  });

  it('não marca nenhuma etapa como concluída (sem check verde)', () => {
    const { container } = renderPainel();
    // `Check` do lucide só é renderizado em `MarcadorEtapa` quando o estado é
    // `concluida` — com o mock desligado nenhum marcador o desenha.
    expect(container.querySelectorAll('svg.lucide-check')).toHaveLength(0);
  });

  it('não marca nenhuma etapa como atual (sem selo "Atual")', () => {
    renderPainel();
    expect(screen.queryByText('Atual')).not.toBeInTheDocument();
  });

  it('explica na própria trilha que o estado por etapa não existe', () => {
    const { container } = renderPainel();
    const trilha = container.querySelector('[title^="Etapas do processo de avaliação"]');
    expect(trilha).not.toBeNull();
    expect(trilha?.getAttribute('title')).toMatch(/ainda não registra o estado individual/i);
  });
});
