import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes, Link } from 'react-router-dom';
import { PageTransition } from '@/components/layout/PageTransition';

/**
 * Regressao do E2E `colaborador-trabalho-timeline` (main vermelha em 21/12):
 * durante a animacao de saida, o `<Outlet />` que ficava DENTRO do
 * `<motion.div key={location.key}>` resolvia para a rota NOVA — o filho que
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

function PaginaA() {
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
    </MemoryRouter>,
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
});
