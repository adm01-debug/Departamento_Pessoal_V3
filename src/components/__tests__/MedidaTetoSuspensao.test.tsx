import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MedidaFormFields } from '@/components/medidas-disciplinares/MedidaFormFields';
import { initialForm, type MedidaFormState } from '@/components/medidas-disciplinares/medidaFormConstants';

// Radix Select não monta bem no jsdom e não é o objeto deste teste: só o campo
// de dias de suspensão e a recusa do Art. 474 importam aqui.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectValue: () => null,
}));

function formulario(over: Partial<MedidaFormState>): MedidaFormState {
  return { ...initialForm, tipo: 'suspensao', ...over };
}

describe('teto de 30 dias no formulário da medida (Art. 474 da CLT)', () => {
  it('recusa 45 dias citando o artigo', () => {
    render(<MedidaFormFields form={formulario({ dias_suspensao: '45' })} setForm={vi.fn()} colaboradores={[]} />);
    expect(screen.getByText(/Suspensão de 45 dias é inválida/)).toBeInTheDocument();
    expect(screen.getByText(/Art\. 474 da CLT/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Dias de Suspensão/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('aceita o teto de 30 dias sem recusa', () => {
    render(<MedidaFormFields form={formulario({ dias_suspensao: '30' })} setForm={vi.fn()} colaboradores={[]} />);
    expect(screen.queryByText(/Art\. 474 da CLT/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Dias de Suspensão/)).toHaveAttribute('max', '30');
  });

  it('campo ainda vazio não vira erro na tela', () => {
    render(<MedidaFormFields form={formulario({ dias_suspensao: '' })} setForm={vi.fn()} colaboradores={[]} />);
    expect(screen.queryByText(/Informe os dias de suspensão/)).not.toBeInTheDocument();
  });

  it('o campo de dias só existe para suspensão', () => {
    render(
      <MedidaFormFields
        form={formulario({ tipo: 'advertencia_escrita', dias_suspensao: '45' })}
        setForm={vi.fn()}
        colaboradores={[]}
      />
    );
    expect(screen.queryByLabelText(/Dias de Suspensão/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Art\. 474 da CLT/)).not.toBeInTheDocument();
  });
});
