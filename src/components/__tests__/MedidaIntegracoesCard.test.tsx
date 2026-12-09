import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createSupabaseMock } from '@/test/supabaseMock';
import { wrapper } from '@/test/queryWrapper';
import type { MedidaDisciplinarComColaborador } from '@/types/medidasDisciplinares';
import { MedidaIntegracoesCard } from '@/components/medidas-disciplinares/MedidaIntegracoesCard';

const { supabaseMock } = vi.hoisted(() => ({ supabaseMock: { atual: null as unknown } }));
vi.mock('@/integrations/supabase/client', () => ({
  get supabase() {
    return supabaseMock.atual;
  },
}));

const { toastMock } = vi.hoisted(() => ({
  toastMock: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: toastMock }));

const MEDIDA = '00000000-0000-0000-0000-0000000a0001';
const EMPRESA = '00000000-0000-0000-0000-0000000000e1';

/** Medida dublada; só os campos que o bloco de integrações lê. */
function medida(over: Partial<MedidaDisciplinarComColaborador> = {}): MedidaDisciplinarComColaborador {
  return {
    id: MEDIDA,
    empresa_id: EMPRESA,
    tipo: 'suspensao',
    dias_suspensao: 5,
    status_workflow: 'aplicada',
    colaborador: { nome_completo: 'Ana Souza' },
    ...over,
  } as MedidaDisciplinarComColaborador;
}

const LINHA_AFASTAMENTO = {
  id: 'af-1',
  medida_id: MEDIDA,
  empresa_id: EMPRESA,
  colaborador_id: 'col-1',
  tipo_integracao: 'afastamento',
  status: 'aplicado',
  ref_id: 'afast-77',
  dias: 5,
  valor: null,
  competencia: null,
  detalhes: { data_inicio: '2026-12-01', data_fim: '2026-12-05' },
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
};

const LINHA_FOLHA = {
  ...LINHA_AFASTAMENTO,
  id: 'fo-1',
  tipo_integracao: 'lancamento_folha_pendente',
  status: 'pendente',
  ref_id: null,
  competencia: '2026-12',
  valor: 500.5,
  detalhes: { rubrica_codigo: 'DESC_SUSP' },
};

const EVENTO_RASCUNHO = {
  id: 'ev-1',
  tipo_evento: 'S-2206',
  status: 'rascunho',
  competencia: '2026-12',
  protocolo: 'LOTE-2026-12-0001',
  recibo: null,
  id_recibo: null,
  erros: null,
  data_envio: null,
  created_at: '2026-12-01T10:00:00Z',
};

/** Monta o client dublado com as linhas de integração e os eventos informados. */
function dublarBanco(opts: {
  integracao?: unknown[];
  eventos?: unknown[];
  rpc?: { data: unknown; error: null } | { data: null; error: { message: string } };
}) {
  supabaseMock.atual = createSupabaseMock({
    tables: {
      medidas_disciplinares_integracao: { data: opts.integracao ?? [], error: null },
      esocial_eventos: { data: opts.eventos ?? [], error: null },
    },
    rpcs: {
      enfileirar_esocial_medida_disciplinar: opts.rpc ?? {
        data: { ok: true, evento_id: 'ev-9', tipo: 'S-2206' },
        error: null,
      },
      aplicar_medida_folha_ponto: { data: { tipo: 'suspensao', afastamento_id: 'af-9' }, error: null },
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('MedidaIntegracoesCard — estado da integração', () => {
  it('mostra afastamento gerado, desconto enfileirado e o evento com lote', async () => {
    dublarBanco({ integracao: [LINHA_AFASTAMENTO, LINHA_FOLHA], eventos: [EVENTO_RASCUNHO] });
    render(<MedidaIntegracoesCard medida={medida()} isRHOrAdmin />, { wrapper });

    expect(await screen.findByText('Afastamento (suspensão)')).toBeInTheDocument();
    expect(screen.getByText('5 dia(s) · 01/12/2026 a 05/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Afastamento afast-77')).toBeInTheDocument();
    expect(screen.getByText(/Competência 2026-12 ·/)).toBeInTheDocument();
    expect(screen.getByText('Rubrica DESC_SUSP')).toBeInTheDocument();
    expect(screen.getByText('S-2206 · competência 2026-12')).toBeInTheDocument();
    expect(screen.getByText('Lote/protocolo LOTE-2026-12-0001')).toBeInTheDocument();
  });

  it('mostra o erro que o trigger gravou e oferece reprocessar folha e ponto', async () => {
    dublarBanco({
      integracao: [
        {
          ...LINHA_AFASTAMENTO,
          id: 'erro-1',
          status: 'erro',
          ref_id: null,
          detalhes: { erro: 'dias_suspensao_excede_clt', sqlstate: 'P0001' },
        },
      ],
    });
    render(<MedidaIntegracoesCard medida={medida()} isRHOrAdmin />, { wrapper });

    expect(await screen.findByText('dias_suspensao_excede_clt')).toBeInTheDocument();
    const botao = screen.getByRole('button', { name: /Reprocessar folha e ponto/ });
    await userEvent.click(botao);
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Integração de folha e ponto reprocessada.'));
  });

  it('advertência informa que não gera integração nenhuma', async () => {
    dublarBanco({});
    render(<MedidaIntegracoesCard medida={medida({ tipo: 'advertencia_escrita' })} isRHOrAdmin />, { wrapper });
    expect(
      await screen.findByText('Advertência não gera afastamento, desconto em folha nem evento eSocial.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /eSocial/ })).not.toBeInTheDocument();
  });
});

describe('MedidaIntegracoesCard — regras de negócio na UI', () => {
  it('enfileira o evento quando não existe e a medida está aplicada', async () => {
    dublarBanco({ integracao: [LINHA_AFASTAMENTO, LINHA_FOLHA], eventos: [] });
    render(<MedidaIntegracoesCard medida={medida()} isRHOrAdmin />, { wrapper });

    const botao = await screen.findByRole('button', { name: /Enfileirar evento eSocial/ });
    expect(botao).toBeEnabled();
    await userEvent.click(botao);
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Evento S-2206 enfileirado como rascunho.'));
  });

  it('reenfileirar depois de erro avisa que nada foi duplicado (idempotente)', async () => {
    dublarBanco({
      integracao: [LINHA_AFASTAMENTO, LINHA_FOLHA],
      eventos: [{ ...EVENTO_RASCUNHO, status: 'erro', erros: { codigo: '301', mensagem: 'CPF inválido' } }],
      rpc: { data: { ok: true, evento_id: 'ev-1', reused: true }, error: null },
    });
    render(<MedidaIntegracoesCard medida={medida()} isRHOrAdmin />, { wrapper });

    expect(await screen.findByText('[301] CPF inválido')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Reenfileirar evento eSocial/ }));
    await waitFor(() =>
      expect(toastMock.info).toHaveBeenCalledWith(
        'Esta medida já tinha evento eSocial enfileirado — nenhum evento duplicado foi criado.'
      )
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('evento já enfileirado: a ação continua liberada e o retorno diz que não duplicou', async () => {
    dublarBanco({
      integracao: [LINHA_AFASTAMENTO, LINHA_FOLHA],
      eventos: [EVENTO_RASCUNHO],
      rpc: { data: { ok: true, evento_id: 'ev-1', reused: true }, error: null },
    });
    render(<MedidaIntegracoesCard medida={medida()} isRHOrAdmin />, { wrapper });

    expect(
      await screen.findByText('Reenfileirar não cria evento duplicado: a função é idempotente por medida.')
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Reenfileirar evento eSocial/ }));
    await waitFor(() =>
      expect(toastMock.info).toHaveBeenCalledWith(
        'Esta medida já tinha evento eSocial enfileirado — nenhum evento duplicado foi criado.'
      )
    );
  });

  it('medida não aplicada: ação travada com o motivo na tela', async () => {
    dublarBanco({});
    render(<MedidaIntegracoesCard medida={medida({ status_workflow: 'aguardando_rh' })} isRHOrAdmin />, { wrapper });

    expect(await screen.findByText(/Só medida aplicada integra folha, ponto e eSocial/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enfileirar evento eSocial/ })).toBeDisabled();
  });

  it('suspensão acima de 30 dias: recusa citando o Art. 474 e trava a ação', async () => {
    dublarBanco({});
    render(<MedidaIntegracoesCard medida={medida({ dias_suspensao: 45 })} isRHOrAdmin />, { wrapper });

    expect(await screen.findByText(/Art\. 474 da CLT/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enfileirar evento eSocial/ })).toBeDisabled();
  });

  it('justa causa sem desligamento registrado não enfileira o S-2299', async () => {
    dublarBanco({});
    render(<MedidaIntegracoesCard medida={medida({ tipo: 'justa_causa', dias_suspensao: null })} isRHOrAdmin />, {
      wrapper,
    });

    expect(await screen.findByText(/S-2299 exige o desligamento/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enfileirar evento eSocial/ })).toBeDisabled();
  });

  it('justa causa com desligamento registrado libera o S-2299', async () => {
    dublarBanco({
      integracao: [{ ...LINHA_AFASTAMENTO, id: 'de-1', tipo_integracao: 'desligamento', ref_id: 'desl-5' }],
    });
    render(<MedidaIntegracoesCard medida={medida({ tipo: 'justa_causa', dias_suspensao: null })} isRHOrAdmin />, {
      wrapper,
    });

    expect(await screen.findByText('Desligamento (justa causa)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enfileirar evento eSocial/ })).toBeEnabled();
  });

  it('quem não é RH/admin vê o estado e nenhuma ação', async () => {
    dublarBanco({ integracao: [LINHA_AFASTAMENTO, LINHA_FOLHA], eventos: [EVENTO_RASCUNHO] });
    render(<MedidaIntegracoesCard medida={medida()} isRHOrAdmin={false} />, { wrapper });

    expect(await screen.findByText('S-2206 · competência 2026-12')).toBeInTheDocument();
    expect(screen.getByText('Somente RH ou administrador pode agir nas integrações desta medida.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /enfileirar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reprocessar/ })).not.toBeInTheDocument();
  });
});
