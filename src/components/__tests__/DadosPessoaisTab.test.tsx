import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Colaborador } from '@/types/entities';

const SEM_PII = vi.hoisted(() => ({ valor: false }));

vi.mock('@/hooks/usePiiMask', () => ({
  usePiiMask: () => {
    const canViewPii = SEM_PII.valor;
    return {
      canViewPii,
      cpf: (v: string | null | undefined) => (canViewPii ? (v ?? '') : '***.***.***-**'),
      rg: (v: string | null | undefined) => (canViewPii ? (v ?? '') : '***'),
      email: (v: string | null | undefined) => (canViewPii ? (v ?? '') : 'a***@***'),
      phone: (v: string | null | undefined) => (canViewPii ? (v ?? '') : '***'),
      endereco: (v: string | null | undefined) => (canViewPii ? (v ?? '') : '***'),
    };
  },
}));

vi.mock('@/services/piiAccessLogService', () => ({ registrarAcessoPII: vi.fn() }));

import { registrarAcessoPII } from '@/services/piiAccessLogService';
import { DadosPessoaisTab } from '../colaborador-detalhes/DadosPessoaisTab';

const COLABORADOR = {
  id: 'col-1',
  empresa_id: 'emp-1',
  nome_completo: 'Ana Beatriz Souza',
  nome_social: 'Ana Souza',
  cpf: '111.222.333-44',
  rg: '44.556.778-9',
  rg_orgao_emissor: 'SSP',
  rg_uf: 'MG',
  data_nascimento: '1990-05-10',
  estado_civil: 'casado',
  matricula: 'MAT-001',
  email_pessoal: 'ana.beatriz@email.com',
  telefone: '(31) 3222-1111',
  celular: '(31) 99999-8888',
  cep: '30140-071',
  logradouro: 'Rua da Bahia',
  numero: '1000',
  complemento: 'Sala 5',
  bairro: 'Centro',
  cidade: 'Belo Horizonte',
  uf: 'MG',
} as unknown as Colaborador;

describe('DadosPessoaisTab', () => {
  it('mostra os cartões de identificação e de contato', () => {
    SEM_PII.valor = true;

    render(<DadosPessoaisTab colaborador={COLABORADOR} />);

    expect(screen.getByText('Identificação Pessoal')).toBeInTheDocument();
    expect(screen.getByText('Contato e Endereço')).toBeInTheDocument();
    expect(screen.getByText('Ana Beatriz Souza')).toBeInTheDocument();
    expect(screen.getByText('Casado(a)')).toBeInTheDocument();
    expect(screen.getByText('Rua da Bahia, 1000')).toBeInTheDocument();
  });

  it('mostra o CPF completo e o e-mail para quem enxerga PII', () => {
    SEM_PII.valor = true;

    render(<DadosPessoaisTab colaborador={COLABORADOR} />);

    expect(screen.getByText('111.222.333-44')).toBeInTheDocument();
    expect(screen.getByText('ana.beatriz@email.com')).toBeInTheDocument();
  });

  it('mascara CPF, RG, e-mail e endereço de quem não enxerga PII e não registra acesso', () => {
    SEM_PII.valor = false;
    vi.mocked(registrarAcessoPII).mockClear();

    render(<DadosPessoaisTab colaborador={COLABORADOR} />);

    expect(screen.queryByText('111.222.333-44')).not.toBeInTheDocument();
    expect(screen.queryByText('44.556.778-9')).not.toBeInTheDocument();
    expect(screen.queryByText('ana.beatriz@email.com')).not.toBeInTheDocument();
    expect(screen.queryByText('Rua da Bahia, 1000')).not.toBeInTheDocument();
    expect(screen.getAllByText('***.***.***-**').length).toBe(1);
    expect(registrarAcessoPII).not.toHaveBeenCalled();
  });

  it('registra na trilha de PII quando quem tem permissão abre a ficha', () => {
    SEM_PII.valor = true;
    vi.mocked(registrarAcessoPII).mockClear();

    render(<DadosPessoaisTab colaborador={COLABORADOR} />);

    expect(registrarAcessoPII).toHaveBeenCalledWith('colaboradores', 'select', {
      empresaId: 'emp-1',
      registroId: 'col-1',
    });
  });
});
