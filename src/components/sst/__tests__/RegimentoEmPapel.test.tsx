import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RegimentoEmPapel } from '../RegimentoEmPapel';

const h = vi.hoisted(() => ({
  insert: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert: h.insert }) } }));
vi.mock('@/services/documentUploadService', () => ({
  uploadDocumentFile: h.upload,
  removeDocumentFile: h.remove,
  getDocumentSignedUrl: vi.fn(),
}));

const base = { empresaId: 'emp-1', documentoId: 'doc-1', colaboradorId: 'col-1', nome: 'Dora', falhou: false };
const montar = (props: Partial<Parameters<typeof RegimentoEmPapel>[0]> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RegimentoEmPapel {...base} {...props} />
    </QueryClientProvider>
  );

async function registrar() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Registrar em papel de Dora' }));
  expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();
  await user.upload(
    screen.getByLabelText(/Cópia assinada/),
    new File(['x'], 'regimento.pdf', { type: 'application/pdf' })
  );
  await user.click(screen.getByRole('button', { name: 'Registrar' }));
}

describe('RegimentoEmPapel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.upload.mockResolvedValue({ storage_path: 'emp-1/col-1/regimento/a.pdf' });
    h.insert.mockResolvedValue({ error: null });
    h.remove.mockResolvedValue(undefined);
  });

  it('exige o anexo, guarda na pasta da pessoa e não envia quem registrou', async () => {
    montar();
    await registrar();
    await waitFor(() => expect(h.insert).toHaveBeenCalledTimes(1));
    expect(h.upload.mock.calls[0][1]).toMatchObject({
      bucket: 'documentos',
      categoria: 'regimento',
      colaboradorId: 'col-1',
    });
    expect(h.insert.mock.calls[0][0]).toMatchObject({ colaborador_id: 'col-1', anexo: 'emp-1/col-1/regimento/a.pdf' });
    expect(h.insert.mock.calls[0][0]).not.toHaveProperty('registrado_por');
  });

  it('recusa do banco retira o anexo enviado', async () => {
    h.insert.mockResolvedValue({ error: { message: 'recusado' } });
    montar();
    await registrar();
    await waitFor(() => expect(h.remove).toHaveBeenCalledWith('documentos', 'emp-1/col-1/regimento/a.pdf'));
  });

  it('mostra quem registrou e oferece o anexo', () => {
    montar({
      registro: {
        colaborador_id: 'col-1',
        assinado_em: '2026-12-20',
        anexo: 'emp-1/col-1/regimento/a.pdf',
        registrado_em: '2026-12-29T12:00:00Z',
        registrado_por: 'u2',
        quemRegistrou: 'Rita',
      },
    });
    expect(screen.getByText('Em papel, 20/12/2026')).toBeInTheDocument();
    expect(screen.getByText(/Registrado por Rita em 29\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir anexo de Dora' })).toBeInTheDocument();
  });

  it('falha na leitura não parece ausência de registro', () => {
    montar({ falhou: true });
    expect(screen.getByText('Não foi possível carregar')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
