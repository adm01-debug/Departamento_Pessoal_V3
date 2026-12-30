import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { mockRpc } = vi.hoisted(() => ({ mockRpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mockRpc } }));

import VerificarCienciaPage from '../VerificarCienciaPage';
import { hashCienciaValido, mensagemFalhaCiencia } from '../verificarCiencia';

const HASH = 'a'.repeat(64);

function renderEm(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <Routes>
        <Route path="/verificar-ciencia" element={<VerificarCienciaPage />} />
        <Route path="/verificar-ciencia/:hash" element={<VerificarCienciaPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('hashCienciaValido', () => {
  it('aceita 64 hexadecimais', () => {
    expect(hashCienciaValido(HASH)).toBe(true);
  });

  it('aceita maiúsculas e espaços nas bordas', () => {
    expect(hashCienciaValido(`  ${'A'.repeat(64)}  `)).toBe(true);
  });

  it('recusa comprimento errado', () => {
    expect(hashCienciaValido('a'.repeat(63))).toBe(false);
    expect(hashCienciaValido('a'.repeat(65))).toBe(false);
  });

  it('recusa caractere fora do hexadecimal', () => {
    expect(hashCienciaValido(`${'a'.repeat(63)}z`)).toBe(false);
  });
});

describe('mensagemFalhaCiencia', () => {
  it('traduz hash_not_found', () => {
    expect(mensagemFalhaCiencia({ valid: false, reason: 'hash_not_found' })).toMatch(
      /não corresponde a nenhum registro/i
    );
  });

  it('repassa outros motivos', () => {
    expect(mensagemFalhaCiencia({ valid: false, reason: 'boom' })).toBe('boom');
  });

  it('tem texto padrão quando não há motivo', () => {
    expect(mensagemFalhaCiencia({ valid: false })).toMatch(/Não foi possível validar/i);
  });
});

describe('VerificarCienciaPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: { valid: false, reason: 'hash_not_found' }, error: null });
  });

  it('não chama a RPC quando o código tem formato inválido', async () => {
    renderEm('/verificar-ciencia');
    await userEvent.type(screen.getByLabelText(/Código do comprovante/i), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));
    expect(mockRpc).not.toHaveBeenCalled();
    expect(await screen.findByText(/64 caracteres hexadecimais/i)).toBeInTheDocument();
  });

  it('verifica sozinha o hash que vem na URL, em minúsculas', async () => {
    mockRpc.mockResolvedValue({
      data: {
        valid: true,
        acao: 'ciencia',
        tipo: 'advertencia',
        empresa_nome: 'Empresa Teste',
        data_ocorrencia: '2026-11-03',
        data_ciencia: '2026-11-05T14:30:00Z',
        ip_mascarado: '203.0.113.0',
      },
      error: null,
    });
    renderEm(`/verificar-ciencia/${'A'.repeat(64)}`);
    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith('medida_verificar_ciencia_hash', {
        p_hash: 'a'.repeat(64),
      })
    );
    expect(await screen.findByText('Ciência registrada')).toBeInTheDocument();
    expect(screen.getByText('Empresa Teste')).toBeInTheDocument();
    expect(screen.getByText('203.0.113.0')).toBeInTheDocument();
  });

  it('mostra a recusa de assinatura com destaque', async () => {
    mockRpc.mockResolvedValue({
      data: { valid: true, acao: 'recusa', empresa_nome: 'Empresa Teste' },
      error: null,
    });
    renderEm(`/verificar-ciencia/${HASH}`);
    expect(await screen.findByText('Recusa de assinatura registrada')).toBeInTheDocument();
    expect(screen.getByText('Recusa de assinatura')).toBeInTheDocument();
  });

  it('explica quando o código não corresponde a registro nenhum', async () => {
    renderEm(`/verificar-ciencia/${HASH}`);
    expect(await screen.findByText(/não corresponde a nenhum registro de ciência concluído/i)).toBeInTheDocument();
  });

  it('trata o rate limit do servidor com mensagem de espera', async () => {
    mockRpc.mockResolvedValue({ data: null, error: new Error('rate_limit_exceeded') });
    renderEm(`/verificar-ciencia/${HASH}`);
    expect(await screen.findByText('Aguarde um momento')).toBeInTheDocument();
    expect(screen.getByText(/Aguarde 10 minutos/i)).toBeInTheDocument();
  });

  it('não vaza o nome do colaborador — a RPC não o devolve', async () => {
    mockRpc.mockResolvedValue({
      data: { valid: true, acao: 'ciencia', empresa_nome: 'Empresa Teste' },
      error: null,
    });
    renderEm(`/verificar-ciencia/${HASH}`);
    await screen.findByText('Ciência registrada');
    expect(screen.getByText(/o nome do colaborador não é exibido/i)).toBeInTheDocument();
  });
});
