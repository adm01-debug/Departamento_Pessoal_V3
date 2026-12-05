import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MutationButton } from '../MutationButton';

describe('MutationButton', () => {
  it('normal: habilita, mostra o rótulo e dispara o clique', () => {
    const onClick = vi.fn();
    render(
      <MutationButton mutation={{ isPending: false }} onClick={onClick}>
        Salvar
      </MutationButton>
    );
    const btn = screen.getByRole('button', { name: 'Salvar' });
    expect(btn).not.toBeDisabled();
    expect(btn).not.toHaveAttribute('aria-busy');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('pendente: desabilita, troca o rótulo e não dispara clique', () => {
    const onClick = vi.fn();
    render(
      <MutationButton mutation={{ isPending: true }} pendingLabel="Salvando…" onClick={onClick}>
        Salvar
      </MutationButton>
    );
    const btn = screen.getByRole('button', { name: /Salvando/ });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('pendente sem pendingLabel repete o rótulo e marca aria-busy', () => {
    render(<MutationButton mutation={{ isPending: true }}>Duplicar</MutationButton>);
    const btn = screen.getByRole('button', { name: 'Duplicar' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });

  it('disabled externo continua valendo mesmo sem pendência', () => {
    render(
      <MutationButton mutation={{ isPending: false }} disabled>
        Salvar
      </MutationButton>
    );
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });
});
