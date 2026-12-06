import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { gerarDctfWeb: vi.fn() },
}));

import { GerarDctfWebDialog } from '../obrigacoes/GerarDctfWebDialog';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { toast } from 'sonner';

const gerarDctfWeb = vi.mocked(edgeFunctionsService.gerarDctfWeb);

function montar(props: Partial<Parameters<typeof GerarDctfWebDialog>[0]> = {}) {
  const onOpenChange = vi.fn();
  const onGerada = vi.fn();
  render(
    <GerarDctfWebDialog
      open
      onOpenChange={onOpenChange}
      competencia="11/2026"
      empresaId="emp-1"
      totalFgtsCompetencia={1234.56}
      onGerada={onGerada}
      {...props}
    />
  );
  return { onOpenChange, onGerada };
}

async function preencherDebito(user: ReturnType<typeof userEvent.setup>, indice = 0) {
  await user.type(screen.getByLabelText('Código', { selector: `#dctf-codigo-${indice}` }), '1162');
  await user.type(screen.getByLabelText('Descrição', { selector: `#dctf-descricao-${indice}` }), 'INSS patronal');
  await user.type(screen.getByLabelText('Valor (R$)', { selector: `#dctf-valor-${indice}` }), '150.50');
}

describe('GerarDctfWebDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    gerarDctfWeb.mockResolvedValue({ success: true, id: 'decl-1' });
  });

  it('bloqueia o envio enquanto não há débito válido', () => {
    montar();
    expect(screen.getByRole('button', { name: 'Gerar DCTFWeb' })).toBeDisabled();
  });

  it('mostra o FGTS já apurado na competência', () => {
    montar();
    expect(screen.getByText(/Apurado nas guias desta competência/)).toHaveTextContent('1.234,56');
  });

  it('soma os débitos válidos em centavos', async () => {
    const user = userEvent.setup();
    montar();
    await preencherDebito(user);
    expect(screen.getByTestId('dctf-total-debitos')).toHaveTextContent('150,50');
  });

  it('envia competência AAAA-MM, centavos e débitos para a edge', async () => {
    const user = userEvent.setup();
    const { onGerada, onOpenChange } = montar();
    await preencherDebito(user);
    await user.type(screen.getByLabelText('Total de remuneração (R$)'), '10000');
    await user.click(screen.getByRole('button', { name: 'Gerar DCTFWeb' }));

    expect(gerarDctfWeb).toHaveBeenCalledWith({
      empresaId: 'emp-1',
      competencia: '2026-11',
      totalRemuneracaoCentavos: 1000000,
      // Sem valor digitado, usa o FGTS apurado da competência.
      totalFgtsCentavos: 123456,
      debitos: [{ codigoReceita: '1162', descricao: 'INSS patronal', valorCentavos: 15050 }],
    });
    expect(onGerada).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(toast.success).toHaveBeenCalled();
  });

  it('avisa sem duplicar quando a edge devolve declaração existente', async () => {
    const user = userEvent.setup();
    gerarDctfWeb.mockResolvedValue({ success: true, id: 'decl-0', status: 'transmitida', duplicada: true });
    montar();
    await preencherDebito(user);
    await user.click(screen.getByRole('button', { name: 'Gerar DCTFWeb' }));
    expect(toast.info).toHaveBeenCalledWith(expect.stringContaining('transmitida'));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('mostra o erro da edge sem fechar o diálogo', async () => {
    const user = userEvent.setup();
    gerarDctfWeb.mockRejectedValue(new Error('Competência futura'));
    const { onOpenChange } = montar();
    await preencherDebito(user);
    await user.click(screen.getByRole('button', { name: 'Gerar DCTFWeb' }));
    expect(toast.error).toHaveBeenCalledWith('Competência futura');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('adiciona e remove linhas de débito', async () => {
    const user = userEvent.setup();
    montar();
    expect(screen.queryByLabelText('Remover débito 1')).toBeDisabled();
    await user.click(screen.getByTestId('dctf-add-debito'));
    expect(screen.getByLabelText('Código', { selector: '#dctf-codigo-1' })).toBeInTheDocument();
    await user.click(screen.getByLabelText('Remover débito 2'));
    expect(screen.queryByLabelText('Código', { selector: '#dctf-codigo-1' })).not.toBeInTheDocument();
  });
});
