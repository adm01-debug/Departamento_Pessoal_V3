import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComoTirarAFDDialog } from '../ComoTirarAFDDialog';

describe('ComoTirarAFDDialog', () => {
  it('orienta a tirar o AFD do relógio, sem gerar nem baixar arquivo', async () => {
    render(<ComoTirarAFDDialog />);
    await userEvent.click(screen.getByRole('button', { name: 'Como tirar o AFD' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Só vale o que o próprio relógio emite');
    expect(screen.queryByRole('button', { name: /gerar|baixar/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
