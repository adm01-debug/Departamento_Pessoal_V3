import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/hooks/useSSTColaborador', () => ({
  useIncidentesColaborador: vi.fn(() => ({ data: [], isLoading: false })),
  useCatColaborador: vi.fn(() => ({ data: [], isLoading: false })),
  useRiscosColaborador: vi.fn(() => ({ data: [], isLoading: false })),
}));

import { useCatColaborador, useIncidentesColaborador } from '@/hooks/useSSTColaborador';
import { SSTResumoTab } from '../colaborador-detalhes/SSTResumoTab';

const VAZIO = { data: [], isLoading: false, isError: false } as never;

describe('SSTResumoTab', () => {
  it('mostra tipo, data e situação da CAT sem vazar o CID', () => {
    vi.mocked(useIncidentesColaborador).mockReturnValue(VAZIO);
    vi.mocked(useCatColaborador).mockReturnValue({
      data: [
        {
          id: 'c1',
          tipo_acidente: 'tipico',
          data_acidente: '2026-01-01',
          tipo_cat: 'inicial',
          status_esocial: 'enviado',
          cid_principal: 'S99.9',
        },
      ],
      isLoading: false,
      isError: false,
    } as never);

    render(<SSTResumoTab colaboradorId="col-1" />);

    expect(screen.getByText(/tipico —/)).toBeInTheDocument();
    expect(screen.getByText('CAT inicial')).toBeInTheDocument();
    expect(screen.getByText('enviado')).toBeInTheDocument();
    expect(screen.queryByText('S99.9')).not.toBeInTheDocument();
  });

  it('não afirma conformidade quando não há nenhum registro', () => {
    vi.mocked(useIncidentesColaborador).mockReturnValue(VAZIO);
    vi.mocked(useCatColaborador).mockReturnValue(VAZIO);
    render(<SSTResumoTab colaboradorId="col-1" />);
    expect(screen.getByText('Nenhum registro de SST para este colaborador.')).toBeInTheDocument();
  });
});
