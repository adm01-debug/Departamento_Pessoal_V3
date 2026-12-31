import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CNPJInput } from '@/components/ui/cnpj-input';
import { PhoneInput } from '@/components/ui/phone-input';
import { CEPInput } from '@/components/ui/cep-input';
import { maskCEP, maskCNPJ, maskPhone } from '@/lib/masks';

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn(), toasts: [], dismiss: vi.fn() }),
}));

// Os tres campos duplicavam as mascaras de `@/lib/masks`. Os casos travam
// que digitar produz exatamente o mesmo texto da funcao canonica.
describe('CNPJInput usa maskCNPJ', () => {
  it('formata 14 digitos como maskCNPJ', () => {
    render(<CNPJInput id="cnpj" />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '11222333000181' } });
    expect(input).toHaveValue(maskCNPJ('11222333000181'));
    expect(input).toHaveValue('11.222.333/0001-81');
  });
});

describe('PhoneInput usa maskPhone', () => {
  it('formata 11 digitos como maskPhone', () => {
    render(<PhoneInput id="fone" />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '11991234567' } });
    expect(input).toHaveValue(maskPhone('11991234567'));
    expect(input).toHaveValue('(11) 99123-4567');
  });

  it('formata 10 digitos como maskPhone', () => {
    render(<PhoneInput id="fone-fixo" />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '1131234567' } });
    expect(input).toHaveValue(maskPhone('1131234567'));
    expect(input).toHaveValue('(11) 3123-4567');
  });
});

describe('CEPInput usa maskCEP', () => {
  it('formata 8 digitos como maskCEP', () => {
    render(<CEPInput id="cep" />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '01310100' } });
    expect(input).toHaveValue(maskCEP('01310100'));
    expect(input).toHaveValue('01310-100');
  });
});
