import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));

import { ForaDaFolhaAviso } from '../ForaDaFolhaAviso';

const abrir = (semTipo: unknown, estagio: unknown) => {
  const q = {
    select: () => q,
    in: () => q,
    is: () => Promise.resolve(semTipo),
    eq: (coluna: string) => (coluna === 'tipo_contrato' ? Promise.resolve(estagio) : q),
  };
  from.mockReturnValue(q);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ForaDaFolhaAviso empresaId="e1" />
    </QueryClientProvider>
  );
};
const ok = (...nomes: string[]) => ({ data: nomes.map((n) => ({ id: n, nome_completo: n })), error: null });

describe('ForaDaFolhaAviso', () => {
  it('diz quem está sem tipo de contrato e quem é estagiário', async () => {
    abrir(ok('Pessoa Um'), ok('Pessoa Dois'));
    expect(await screen.findByText('Fora da folha (2)')).toBeInTheDocument();
    expect(screen.getByText(/Sem tipo de contrato no cadastro: Pessoa Um/)).toBeInTheDocument();
    expect(screen.getByText(/Estagiários.*Pessoa Dois/)).toBeInTheDocument();
  });

  it('não aparece quando ninguém ficou de fora', async () => {
    const { container } = abrir(ok(), ok());
    await waitFor(() => expect(from).toHaveBeenCalledWith('colaboradores'));
    expect(container).toBeEmptyDOMElement();
  });

  it('falha de leitura não passa por "ninguém ficou de fora"', async () => {
    abrir({ data: null, error: new Error('x') }, ok());
    expect(await screen.findByText(/Não foi possível conferir/)).toBeInTheDocument();
  });
});
