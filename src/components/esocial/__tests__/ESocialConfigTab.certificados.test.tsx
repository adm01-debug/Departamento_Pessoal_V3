import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ESocialConfigTab } from '../tabs';

const baseProps = {
  certificados: [
    { id: 'cert-1', subject: 'e-CNPJ Promo', ativo: true, valid_to: '2027-01-01' },
    { id: 'cert-2', subject: 'e-CNPJ Reserva', ativo: true, valid_to: '2027-06-01' },
  ],
  config: { ambiente: '2', certificado_id: 'cert-1' } as never,
  empresaAtual: { id: 'emp-1', cnpj: '00000000000191' },
  salvarConfig: vi.fn(),
  adicionarCertificado: vi.fn(),
};

describe('ESocialConfigTab — certificados (esocial-fi-0002)', () => {
  it('remove o certificado que não é o padrão e não oferece remover o padrão', async () => {
    const excluirCertificado = vi.fn();
    render(<ESocialConfigTab {...baseProps} excluirCertificado={excluirCertificado} />);
    await userEvent.click(screen.getByRole('button', { name: /remover certificado e-CNPJ Reserva/i }));
    expect(excluirCertificado).not.toHaveBeenCalled();
    expect(await screen.findByText(/O certificado \u00e9 apagado/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(excluirCertificado).toHaveBeenCalledWith({ id: 'cert-2' });
    expect(screen.getByRole('button', { name: /remover certificado e-CNPJ Promo/i })).toBeDisabled();
  });

  it('mostra o estado de envio e trava o submit enquanto o certificado sobe', async () => {
    const { rerender } = render(<ESocialConfigTab {...baseProps} />);
    await userEvent.click(screen.getByRole('button', { name: /novo certificado/i }));
    // Re-render com o envio em curso (a prop vem da mutação do hook).
    rerender(<ESocialConfigTab {...baseProps} enviandoCertificado />);
    const botao = screen.getByRole('button', { name: /enviando certificado/i });
    expect(botao).toBeDisabled();
  });
});
