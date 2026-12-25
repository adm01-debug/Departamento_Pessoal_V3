import { describe, expect, it } from 'vitest';
import { useEffect, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes, Link } from 'react-router-dom';
import { PageTransition } from '@/components/layout/PageTransition';

/**
 * Regressao do E2E `colaborador-trabalho-timeline` (main vermelha em 21/12):
 * durante a animacao de saida, o `<Outlet />` que ficava DENTRO do
 * `<motion.div key={location.pathname}>` resolvia para a rota NOVA — o filho que
 * saia redesenhava a pagina nova e duas copias conviviam no DOM (dois botoes
 * "Carreira", dois tabpanels, efeitos/auditoria em dobro).
 *
 * A composicao abaixo e a mesma do MainLayout: `<PageTransition />` sem
 * children, com o Outlet vindo de dentro do PageTransition.
 */
function Shell({ usarChildOutlet = false }: { usarChildOutlet?: boolean }) {
  return (
    <>
      <nav>
        <Link to="/a">ir para A</Link>
        <Link to="/b">ir para B</Link>
        <Link to="/a?x=1">A com query</Link>
      </nav>
      {usarChildOutlet ? (
        <PageTransition>
          <Outlet />
        </PageTransition>
      ) : (
        <PageTransition />
      )}
    </>
  );
}

let montagensA = 0;

function PaginaA() {
  const [montagens] = useState(0);
  useEffect(() => {
    montagensA += 1;
  }, []);
  void montagens;
  return <h1>Pagina A</h1>;
}

function PaginaB() {
  return <h1>Pagina B</h1>;
}

function montar(rotaInicial: string, usarChildOutlet = false) {
  return render(
    <MemoryRouter initialEntries={[rotaInicial]}>
      <Routes>
        <Route element={<Shell usarChildOutlet={usarChildOutlet} />}>
          <Route path="/a" element={<PaginaA />} />
          <Route path="/b" element={<PaginaB />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('PageTransition — nao duplica a rota nova durante a saida', () => {
  it('navegar de A para B deixa UMA Pagina B e nenhuma copia da B no lugar da A', () => {
    montar('/a');
    expect(screen.getByRole('heading', { name: 'Pagina A' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'ir para B' }));

    expect(screen.getAllByRole('heading', { name: 'Pagina B' })).toHaveLength(1);
    // Enquanto a saida anima, a pagina antiga pode continuar no DOM — o que
    // nao pode e ela ter virado uma segunda copia da nova.
    expect(screen.queryAllByRole('heading', { name: 'Pagina A' }).length).toBeLessThanOrEqual(1);
  });

  it('mesmo com <Outlet /> passado como child, nao duplica a rota nova', () => {
    montar('/a', true);
    expect(screen.getByRole('heading', { name: 'Pagina A' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'ir para B' }));

    expect(screen.getAllByRole('heading', { name: 'Pagina B' })).toHaveLength(1);
  });

  /**
   * E125: a chave da transicao e o `pathname`, nao o `location.key`. Trocar so
   * a query da mesma rota mudava a `key` antiga e remontava a tela inteira
   * (refetch, perda de estado de formulario) a cada filtro aplicado na URL.
   */
  it('mudar so a query mantem a tela montada e trocar de rota remonta', () => {
    montagensA = 0;
    montar('/a');
    const aposPrimeiraPintura = montagensA;
    expect(aposPrimeiraPintura).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('link', { name: 'A com query' }));
    expect(montagensA).toBe(aposPrimeiraPintura);

    fireEvent.click(screen.getByRole('link', { name: 'ir para B' }));
    expect(screen.getAllByRole('heading', { name: 'Pagina B' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('link', { name: 'ir para A' }));
    expect(montagensA).toBeGreaterThan(aposPrimeiraPintura);
  });
});
