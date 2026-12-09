// QA 251 (UI-22): o `errorId` já existia e o <p> do erro já o usava, mas o
// gatilho do Select nunca apontava para ele — o leitor de tela lia o select
// como válido e o texto do erro ficava solto no meio do formulário.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormSelect } from '@/components/forms/FormSelect';

const opcoes = [{ value: 'a', label: 'Opção A' }];

describe('FormSelect — erro anunciado', () => {
  it('sem erro não declara aria-invalid nem aria-describedby', () => {
    render(<FormSelect label="Tipo" options={opcoes} />);
    const gatilho = screen.getByRole('combobox');
    expect(gatilho).not.toHaveAttribute('aria-invalid');
    expect(gatilho).not.toHaveAttribute('aria-describedby');
  });

  it('com erro aponta aria-describedby para o texto do erro', () => {
    render(<FormSelect label="Tipo" options={opcoes} error="Escolha um tipo" />);
    const gatilho = screen.getByRole('combobox');
    expect(gatilho).toHaveAttribute('aria-invalid', 'true');

    const idErro = gatilho.getAttribute('aria-describedby');
    expect(idErro).toBeTruthy();
    expect(document.getElementById(idErro!)).toHaveTextContent('Escolha um tipo');
  });

  it('o rótulo continua ligado ao gatilho', () => {
    render(<FormSelect label="Tipo" options={opcoes} />);
    expect(screen.getByLabelText('Tipo')).toBe(screen.getByRole('combobox'));
  });
});
