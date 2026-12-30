import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CandidatoFormDialog } from '../CandidatoFormDialog';
import { validarCandidato, type CandidatoFormValores } from '../candidatoForm';
import type { CandidatoRow } from '@/types/recrutamento';

const BASE: CandidatoFormValores = {
  nome: 'Ana Souza',
  email: null,
  telefone: null,
  cpf: null,
  linkedin: null,
  formacao: null,
  experiencia_anos: null,
  pretensao_salarial: null,
  origem: null,
  observacoes: null,
  resumo_para_gestor: null,
};

function candidato(over: Partial<CandidatoRow> = {}): CandidatoRow {
  return {
    id: 'cand-1',
    empresa_id: 'emp-1',
    nome: 'Ana Souza',
    email: 'ana@exemplo.com',
    telefone: '11999990000',
    cpf: '12345678901',
    linkedin: null,
    curriculo_url: null,
    formacao: 'Administração',
    experiencia_anos: 5,
    pretensao_salarial: 4500,
    origem: 'Indicação',
    observacoes: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...over,
  } as CandidatoRow;
}

describe('validarCandidato', () => {
  it('resumo para o gestor não leva e-mail, telefone nem CPF, e aceita período de anos', () => {
    const com = (resumo_para_gestor: string) => validarCandidato({ ...BASE, nome: 'Ana', resumo_para_gestor });
    for (const t of ['fala com ana@exemplo.com', 'ligar (61) 99999-8888', '61999998888', 'CPF 529.982.247-25'])
      expect(com(t)).toMatch(/resumo para o gestor/);
    expect(com('Compras de 2019-2023, 10 anos de casa')).toBeNull();
  });

  it('exige nome', () => {
    expect(validarCandidato({ ...BASE, nome: '   ' })).toBe('Informe o nome do candidato.');
  });

  it('recusa e-mail inválido', () => {
    expect(validarCandidato({ ...BASE, email: 'ana@@' })).toBe('E-mail inválido.');
  });

  it('exige 11 dígitos no CPF', () => {
    expect(validarCandidato({ ...BASE, cpf: '123' })).toBe('O CPF precisa ter 11 dígitos.');
    expect(validarCandidato({ ...BASE, cpf: '12345678901' })).toBeNull();
  });

  it('limita anos de experiência a 0–70', () => {
    expect(validarCandidato({ ...BASE, experiencia_anos: 71 })).toContain('0 e 70');
    expect(validarCandidato({ ...BASE, experiencia_anos: -1 })).toContain('0 e 70');
    expect(validarCandidato({ ...BASE, experiencia_anos: 0 })).toBeNull();
  });

  it('recusa pretensão negativa', () => {
    expect(validarCandidato({ ...BASE, pretensao_salarial: -1 })).toContain('negativa');
  });

  it('aceita o mínimo: só nome', () => {
    expect(validarCandidato(BASE)).toBeNull();
  });
});

describe('CandidatoFormDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('cadastra: campos vazios e envia só o nome preenchido', async () => {
    const onSalvar = vi.fn();
    render(<CandidatoFormDialog aberto candidato={null} onFechar={vi.fn()} onSalvar={onSalvar} />);

    expect(screen.getByText('Novo candidato')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nome *'), '  Bruno Lima  ');
    await userEvent.click(screen.getByTestId('confirmar-candidato'));

    expect(onSalvar).toHaveBeenCalledTimes(1);
    expect(onSalvar.mock.calls[0][0]).toMatchObject({ nome: 'Bruno Lima', email: null, cpf: null });
  });

  it('edita: carrega o cadastro atual e devolve a correção', async () => {
    const onSalvar = vi.fn();
    render(<CandidatoFormDialog aberto candidato={candidato()} onFechar={vi.fn()} onSalvar={onSalvar} />);

    expect(screen.getByText('Editar candidato')).toBeInTheDocument();
    const email = screen.getByLabelText('E-mail');
    expect(email).toHaveValue('ana@exemplo.com');

    await userEvent.clear(email);
    await userEvent.type(email, 'ana.souza@exemplo.com');
    await userEvent.click(screen.getByTestId('confirmar-candidato'));

    expect(onSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ nome: 'Ana Souza', email: 'ana.souza@exemplo.com', experiencia_anos: 5 })
    );
  });

  it('não envia nada quando a validação falha e mostra o motivo', async () => {
    const onSalvar = vi.fn();
    render(<CandidatoFormDialog aberto candidato={null} onFechar={vi.fn()} onSalvar={onSalvar} />);

    await userEvent.click(screen.getByTestId('confirmar-candidato'));

    expect(screen.getByTestId('erro-candidato')).toHaveTextContent('Informe o nome do candidato.');
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it('guarda só os dígitos do CPF', async () => {
    const onSalvar = vi.fn();
    render(<CandidatoFormDialog aberto candidato={null} onFechar={vi.fn()} onSalvar={onSalvar} />);

    await userEvent.type(screen.getByLabelText('Nome *'), 'Carla');
    await userEvent.type(screen.getByLabelText('CPF'), '123.456.789-01');
    await userEvent.click(screen.getByTestId('confirmar-candidato'));

    expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({ cpf: '12345678901' }));
  });

  it('bloqueia o envio enquanto salva', () => {
    render(<CandidatoFormDialog aberto candidato={candidato()} onFechar={vi.fn()} onSalvar={vi.fn()} salvando />);
    expect(screen.getByTestId('confirmar-candidato')).toBeDisabled();
    expect(screen.getByTestId('confirmar-candidato')).toHaveTextContent('Salvando...');
  });

  it('fecha pelo Cancelar', async () => {
    const onFechar = vi.fn();
    render(<CandidatoFormDialog aberto candidato={null} onFechar={onFechar} onSalvar={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onFechar).toHaveBeenCalledTimes(1);
  });
});
