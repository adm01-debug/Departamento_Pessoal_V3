import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FormField } from '../FormField';

/**
 * Form labels / Error announcements (pendencias ui-ux-desi-0254, -0313, -0314).
 * Antes o erro era um `<p>` solto: leitor de tela nao sabia que o campo estava
 * invalido nem ouvia o motivo.
 */
describe('FormField — acessibilidade do erro', () => {
  it('liga o erro ao input por aria-describedby e marca aria-invalid', () => {
    render(<FormField label="CPF" name="cpf" error="CPF inválido" />);
    const input = screen.getByLabelText('CPF');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const erro = screen.getByRole('alert');
    expect(erro).toHaveTextContent('CPF inválido');
    expect(input.getAttribute('aria-describedby')).toBe(erro.id);
    expect(erro.id).not.toBe('');
  });

  it('sem erro nao anuncia invalidez nem descritor', () => {
    render(<FormField label="Nome" name="nome" />);
    const input = screen.getByLabelText('Nome');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a descricao vira descritor quando nao ha erro', () => {
    render(<FormField label="Matrícula" name="matricula" description="Somente números" />);
    const input = screen.getByLabelText('Matrícula');
    const desc = screen.getByText('Somente números');
    expect(desc.id).not.toBe('');
    expect(input.getAttribute('aria-describedby')).toBe(desc.id);
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('o erro tem precedencia sobre a descricao', () => {
    render(<FormField label="Salário" name="salario" description="Base mensal" error="Obrigatório" />);
    const input = screen.getByLabelText('Salário');
    const erro = screen.getByRole('alert');
    expect(input.getAttribute('aria-describedby')).toBe(erro.id);
    expect(screen.queryByText('Base mensal')).toBeNull();
  });

  it('preserva aria-describedby externo somando ao do erro', () => {
    render(
      <FormField label="Nome" name="nome" error="Muito curto" aria-describedby="ajuda-externa" />,
    );
    const input = screen.getByLabelText('Nome');
    const ids = (input.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
    expect(ids).toContain('ajuda-externa');
    expect(ids).toHaveLength(2);
  });

  it('mantem o htmlFor ligado ao input (QA 251)', () => {
    render(<FormField label="E-mail" name="email" />);
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('id', 'email');
  });
});