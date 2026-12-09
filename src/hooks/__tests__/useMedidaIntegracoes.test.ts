import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { makeChain } from '@/test/chain';
import { wrapper } from '@/test/queryWrapper';
import type { MedidaESocialEventoRow, MedidaIntegracaoRow } from '@/types/medidasDisciplinares';

const { rpcMock, fromMock } = vi.hoisted(() => ({ rpcMock: vi.fn(), fromMock: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: rpcMock, from: fromMock } }));

const { toastMock } = vi.hoisted(() => ({
  toastMock: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: toastMock }));

import {
  CITACAO_ART_474,
  DIAS_SUSPENSAO_MAX,
  derivarIntegracoes,
  desligamentoRegistrado,
  excedeTetoSuspensao,
  lerResultadoEnfileiramento,
  mensagemEnfileiramento,
  mensagemErroEvento,
  motivoRecusaDiasSuspensao,
  podeEnfileirarESocial,
  podeIntegrarFolhaPonto,
  tipoEventoESocial,
} from '@/schemas/medidasIntegracao';
import {
  useEnfileirarEventoESocial,
  useIntegrarFolhaPonto,
  useMedidaEventoESocial,
  useMedidaIntegracoes,
} from '../useMedidaIntegracoes';

const MEDIDA = '00000000-0000-0000-0000-0000000a0001';
const EMPRESA = '00000000-0000-0000-0000-0000000000e1';

/** Linha dublada de `medidas_disciplinares_integracao`. */
function integracao(over: Partial<MedidaIntegracaoRow> & { id: string }): MedidaIntegracaoRow {
  return {
    colaborador_id: 'col-1',
    competencia: null,
    created_at: '2026-12-01T10:00:00Z',
    detalhes: null,
    dias: null,
    empresa_id: EMPRESA,
    medida_id: MEDIDA,
    ref_id: null,
    status: 'aplicado',
    tipo_integracao: 'afastamento',
    updated_at: '2026-12-01T10:00:00Z',
    valor: null,
    ...over,
  };
}

/** Linha dublada de `esocial_eventos` (só as colunas que a tela lê). */
function evento(over: Partial<MedidaESocialEventoRow> & { id: string }): MedidaESocialEventoRow {
  return {
    tipo_evento: 'S-2206',
    status: 'rascunho',
    competencia: '2026-12',
    protocolo: null,
    recibo: null,
    id_recibo: null,
    erros: null,
    data_envio: null,
    created_at: '2026-12-01T10:00:00Z',
    ...over,
  };
}

const APLICADA_SUSPENSAO = { tipo: 'suspensao', dias_suspensao: 5, status_workflow: 'aplicada' };
const APLICADA_JUSTA_CAUSA = { tipo: 'justa_causa', dias_suspensao: null, status_workflow: 'aplicada' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('teto do Art. 474 da CLT', () => {
  it('recusa suspensão acima de 30 dias citando o artigo', () => {
    const motivo = motivoRecusaDiasSuspensao('suspensao', '31');
    expect(motivo).toContain('Art. 474');
    expect(motivo).toContain('31 dias');
    expect(excedeTetoSuspensao('suspensao', 31)).toBe(true);
  });

  it('aceita exatamente o teto e recusa dias ausentes ou não inteiros', () => {
    expect(DIAS_SUSPENSAO_MAX).toBe(30);
    expect(motivoRecusaDiasSuspensao('suspensao', '30')).toBeNull();
    expect(excedeTetoSuspensao('suspensao', 30)).toBe(false);
    expect(motivoRecusaDiasSuspensao('suspensao', '')).toBe('Informe os dias de suspensão.');
    expect(motivoRecusaDiasSuspensao('suspensao', '0')).toContain('1 ou mais');
    expect(motivoRecusaDiasSuspensao('suspensao', '2,5')).toContain('Informe');
  });

  it('não interfere em tipo que não é suspensão', () => {
    expect(motivoRecusaDiasSuspensao('justa_causa', '')).toBeNull();
    expect(excedeTetoSuspensao('justa_causa', 90)).toBe(false);
  });

  it('bloqueia enfileirar eSocial de suspensão acima do teto, mesmo aplicada e com RH', () => {
    const decisao = podeEnfileirarESocial({
      medida: { tipo: 'suspensao', dias_suspensao: 45, status_workflow: 'aplicada' },
      isRHOrAdmin: true,
      temDesligamento: false,
    });
    expect(decisao.permitido).toBe(false);
    expect(decisao.motivo).toContain(CITACAO_ART_474);
  });

  it('bloqueia a integração de folha de suspensão acima do teto', () => {
    const decisao = podeIntegrarFolhaPonto({
      medida: { tipo: 'suspensao', dias_suspensao: 45, status_workflow: 'aplicada' },
      isRHOrAdmin: true,
    });
    expect(decisao.permitido).toBe(false);
    expect(decisao.motivo).toContain('Art. 474');
  });
});

describe('só medida aplicada integra', () => {
  it.each(['rascunho', 'aguardando_gestor', 'aguardando_rh', 'aguardando_juridico', 'rejeitada', 'arquivada'])(
    'recusa eSocial e folha com status %s',
    (status) => {
      const medida = { tipo: 'suspensao', dias_suspensao: 5, status_workflow: status };
      expect(podeEnfileirarESocial({ medida, isRHOrAdmin: true, temDesligamento: true }).permitido).toBe(false);
      expect(podeEnfileirarESocial({ medida, isRHOrAdmin: true, temDesligamento: true }).motivo).toContain(
        'Só medida aplicada integra'
      );
      expect(podeIntegrarFolhaPonto({ medida, isRHOrAdmin: true }).permitido).toBe(false);
    }
  );

  it('status nulo é tratado como rascunho', () => {
    expect(
      podeEnfileirarESocial({
        medida: { tipo: 'suspensao', dias_suspensao: 5, status_workflow: null },
        isRHOrAdmin: true,
        temDesligamento: false,
      }).permitido
    ).toBe(false);
  });

  it('libera suspensão aplicada para RH', () => {
    const decisao = podeEnfileirarESocial({ medida: APLICADA_SUSPENSAO, isRHOrAdmin: true, temDesligamento: false });
    expect(decisao).toEqual({ permitido: true, motivo: 'Enfileirar S-2206 no eSocial.' });
  });
});

describe('tipo de evento e tipos sem integração', () => {
  it('mapeia o evento como o banco mapeia', () => {
    expect(tipoEventoESocial('justa_causa')).toBe('S-2299');
    expect(tipoEventoESocial('suspensao')).toBe('S-2206');
    expect(tipoEventoESocial('advertencia_escrita')).toBeNull();
    // o banco compara `tipo = 'justa_causa'`: a variante não gera evento
    expect(tipoEventoESocial('demissao_justa_causa')).toBeNull();
  });

  it('advertência não gera evento nem integração de folha', () => {
    const medida = { tipo: 'advertencia_escrita', dias_suspensao: null, status_workflow: 'aplicada' };
    expect(podeEnfileirarESocial({ medida, isRHOrAdmin: true, temDesligamento: false }).motivo).toContain(
      'não gera evento eSocial'
    );
    expect(podeIntegrarFolhaPonto({ medida, isRHOrAdmin: true }).motivo).toContain('Advertência não gera');
  });
});

describe('justa causa exige o desligamento registrado', () => {
  it('recusa o S-2299 sem desligamento', () => {
    const decisao = podeEnfileirarESocial({
      medida: APLICADA_JUSTA_CAUSA,
      isRHOrAdmin: true,
      temDesligamento: false,
    });
    expect(decisao.permitido).toBe(false);
    expect(decisao.motivo).toContain('S-2299 exige o desligamento');
  });

  it('libera o S-2299 com o desligamento registrado', () => {
    expect(podeEnfileirarESocial({ medida: APLICADA_JUSTA_CAUSA, isRHOrAdmin: true, temDesligamento: true })).toEqual({
      permitido: true,
      motivo: 'Enfileirar S-2299 no eSocial.',
    });
  });

  it('desligamento só conta quando aplicado e com a referência gravada', () => {
    const aplicado = derivarIntegracoes([
      integracao({ id: 'i1', tipo_integracao: 'desligamento', status: 'aplicado', ref_id: 'des-1' }),
    ]);
    expect(desligamentoRegistrado(aplicado)).toBe(true);

    const semRef = derivarIntegracoes([
      integracao({ id: 'i2', tipo_integracao: 'desligamento', status: 'aplicado', ref_id: null }),
    ]);
    expect(desligamentoRegistrado(semRef)).toBe(false);

    const comErro = derivarIntegracoes([
      integracao({ id: 'i3', tipo_integracao: 'desligamento', status: 'erro', ref_id: null }),
    ]);
    expect(desligamentoRegistrado(comErro)).toBe(false);
    expect(comErro.desligamento).toBeNull();
    expect(comErro.erros).toHaveLength(1);
  });
});

describe('quem não é RH/admin vê o estado mas não age', () => {
  it('recusa as duas ações', () => {
    expect(podeEnfileirarESocial({ medida: APLICADA_SUSPENSAO, isRHOrAdmin: false, temDesligamento: true })).toEqual({
      permitido: false,
      motivo: 'Somente RH ou administrador pode enfileirar o evento eSocial.',
    });
    expect(podeIntegrarFolhaPonto({ medida: APLICADA_SUSPENSAO, isRHOrAdmin: false }).motivo).toContain(
      'Somente RH ou administrador'
    );
  });
});

describe('derivarIntegracoes', () => {
  it('separa afastamento, desconto em folha e erros do trigger', () => {
    const i = derivarIntegracoes([
      integracao({ id: 'erro-1', tipo_integracao: 'afastamento', status: 'erro' }),
      integracao({ id: 'af-1', tipo_integracao: 'afastamento', status: 'aplicado', ref_id: 'afast-1', dias: 5 }),
      integracao({
        id: 'fo-1',
        tipo_integracao: 'lancamento_folha_pendente',
        status: 'pendente',
        competencia: '2026-12',
        valor: 500,
      }),
    ]);
    // linha de erro não ocupa o lugar do efeito concretizado
    expect(i.afastamento?.id).toBe('af-1');
    expect(i.folha?.id).toBe('fo-1');
    expect(i.erros.map((l) => l.id)).toEqual(['erro-1']);
  });
});

describe('leitura do retorno da RPC', () => {
  it('idempotência: `reused` avisa que nada foi duplicado', () => {
    const r = lerResultadoEnfileiramento({ ok: true, evento_id: 'ev-1', reused: true });
    expect(r).toEqual({ ok: true, evento_id: 'ev-1', tipo: undefined, reused: true, erro: undefined });
    expect(mensagemEnfileiramento(r)).toContain('nenhum evento duplicado');
  });

  it('traduz os erros do banco', () => {
    expect(mensagemEnfileiramento(lerResultadoEnfileiramento({ ok: false, erro: 'sem_permissao' }))).toContain(
      'permissão'
    );
    expect(mensagemEnfileiramento(lerResultadoEnfileiramento({ ok: false, erro: 'medida_nao_encontrada' }))).toContain(
      'não encontrada'
    );
    expect(mensagemEnfileiramento(lerResultadoEnfileiramento(null))).toContain('resposta_invalida');
  });

  it('evento novo informa o tipo', () => {
    expect(mensagemEnfileiramento(lerResultadoEnfileiramento({ ok: true, tipo: 'S-2299', evento_id: 'e1' }))).toBe(
      'Evento S-2299 enfileirado como rascunho.'
    );
  });

  it('lê a mensagem de erro do evento eSocial', () => {
    expect(mensagemErroEvento({ codigo: '301', mensagem: 'CPF inválido' })).toBe('[301] CPF inválido');
    expect(mensagemErroEvento({ validacao: [{ mensagem: 'sem certificado' }] })).toBe('sem certificado');
    expect(mensagemErroEvento(null)).toBeNull();
    expect(mensagemErroEvento({})).toBeNull();
  });
});

describe('useMedidaIntegracoes', () => {
  it('lê as linhas da medida e deriva os efeitos', async () => {
    fromMock.mockReturnValue(
      makeChain({
        data: [integracao({ id: 'af-1', ref_id: 'afast-1', dias: 5, detalhes: { data_inicio: '2026-12-01' } })],
        error: null,
      })
    );
    const { result } = renderHook(() => useMedidaIntegracoes(MEDIDA), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fromMock).toHaveBeenCalledWith('medidas_disciplinares_integracao');
    expect(result.current.integracoes.afastamento?.ref_id).toBe('afast-1');
    expect(result.current.erro).toBeNull();
  });

  it('não consulta sem medida', () => {
    renderHook(() => useMedidaIntegracoes(null), { wrapper });
    expect(fromMock).not.toHaveBeenCalled();
  });
});

describe('useMedidaEventoESocial', () => {
  it('filtra o evento pela medida gravada em dados->>medida_id', async () => {
    const chain = makeChain({ data: [evento({ id: 'ev-1', protocolo: 'LOTE-9' })], error: null });
    fromMock.mockReturnValue(chain);
    const { result } = renderHook(() => useMedidaEventoESocial(MEDIDA, EMPRESA), { wrapper });
    await waitFor(() => expect(result.current.evento?.id).toBe('ev-1'));
    expect(fromMock).toHaveBeenCalledWith('esocial_eventos');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', EMPRESA);
    expect(chain.eq).toHaveBeenCalledWith('dados->>medida_id', MEDIDA);
    expect(chain.in).toHaveBeenCalledWith('tipo_evento', ['S-2206', 'S-2299']);
    expect(result.current.evento?.protocolo).toBe('LOTE-9');
  });

  it('sem empresa não consulta (isolamento de tenant)', () => {
    renderHook(() => useMedidaEventoESocial(MEDIDA, null), { wrapper });
    expect(fromMock).not.toHaveBeenCalled();
  });
});

describe('useEnfileirarEventoESocial', () => {
  it('chama a RPC com o id da medida e avisa o evento criado', async () => {
    rpcMock.mockResolvedValue({ data: { ok: true, evento_id: 'ev-1', tipo: 'S-2206' }, error: null });
    const { result } = renderHook(() => useEnfileirarEventoESocial(MEDIDA, EMPRESA), { wrapper });
    result.current.mutate();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(rpcMock).toHaveBeenCalledWith('enfileirar_esocial_medida_disciplinar', { p_medida_id: MEDIDA });
    expect(toastMock.success).toHaveBeenCalledWith('Evento S-2206 enfileirado como rascunho.');
  });

  it('reenfileirar é idempotente: avisa que nada foi duplicado e não cria outro evento', async () => {
    rpcMock.mockResolvedValue({ data: { ok: true, evento_id: 'ev-1', reused: true }, error: null });
    const { result } = renderHook(() => useEnfileirarEventoESocial(MEDIDA, EMPRESA), { wrapper });

    result.current.mutate();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    result.current.mutate();
    await waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(2));

    // mesmo evento nas duas chamadas — a função é idempotente por medida
    expect(result.current.data).toEqual({
      ok: true,
      evento_id: 'ev-1',
      tipo: undefined,
      reused: true,
      erro: undefined,
    });
    expect(toastMock.info).toHaveBeenCalledWith(
      'Esta medida já tinha evento eSocial enfileirado — nenhum evento duplicado foi criado.'
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('erro de negócio devolvido no jsonb vira toast de erro', async () => {
    rpcMock.mockResolvedValue({ data: { ok: false, erro: 'tipo_nao_gera_esocial' }, error: null });
    const { result } = renderHook(() => useEnfileirarEventoESocial(MEDIDA, EMPRESA), { wrapper });
    result.current.mutate();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(toastMock.error).toHaveBeenCalledWith('Este tipo de medida não gera evento eSocial.');
    expect(toastMock.success).not.toHaveBeenCalled();
  });
});

describe('useIntegrarFolhaPonto', () => {
  it('reprocessa a integração pela RPC existente, sem mudar o contrato dela', async () => {
    rpcMock.mockResolvedValue({ data: { tipo: 'suspensao', afastamento_id: 'af-1' }, error: null });
    const { result } = renderHook(() => useIntegrarFolhaPonto(MEDIDA, EMPRESA), { wrapper });
    result.current.mutate();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(rpcMock).toHaveBeenCalledWith('aplicar_medida_folha_ponto', { p_medida_id: MEDIDA });
    expect(toastMock.success).toHaveBeenCalledWith('Integração de folha e ponto reprocessada.');
  });
});
