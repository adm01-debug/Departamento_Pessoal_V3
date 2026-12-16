import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { makeChain, type Chain } from '@/test/chain';
import { wrapper } from '@/test/queryWrapper';

const { rpcMock, fromMock } = vi.hoisted(() => ({ rpcMock: vi.fn(), fromMock: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: rpcMock, from: fromMock } }));

import {
  CASO_ATENCAO_MIN_MEDIDAS,
  JANELA_PADRAO_MESES,
  agregarMedidasAplicadas,
  janelaPadrao,
  mesesDoPeriodo,
  periodoValido,
  useMedidasAnalytics,
  type MedidaAplicadaLinha,
} from '../useMedidasAnalytics';

const EMPRESA = '00000000-0000-0000-0000-0000000000e1';

/** Linha dublada de medida disciplinar — o shape é o do select do hook. */
function linha(over: Partial<MedidaAplicadaLinha> & { id: string }): MedidaAplicadaLinha {
  return {
    tipo: 'advertencia_escrita',
    gravidade: null,
    data_ocorrencia: '2026-03-10',
    status_workflow: 'aplicada',
    colaborador_id: 'col-1',
    colaborador: { nome_completo: 'Ana Souza', departamento: 'Operações', gestor_ferias_id: 'ges-1' },
    ...over,
  };
}

describe('janela e período', () => {
  it('a janela padrão são os últimos 12 meses até hoje', () => {
    const { inicio, fim } = janelaPadrao(new Date(2026, 11, 9));
    expect(JANELA_PADRAO_MESES).toBe(12);
    expect(inicio).toBe('2025-12-09');
    expect(fim).toBe('2026-12-09');
  });

  it('recusa período invertido e aceita período de um único dia', () => {
    expect(periodoValido('2026-12-31', '2026-01-01')).toBe(false);
    expect(periodoValido('', '2026-01-01')).toBe(false);
    expect(periodoValido('2026-01-01', '2026-01-01')).toBe(true);
  });

  it('enumera os meses do período atravessando a virada de ano', () => {
    expect(mesesDoPeriodo('2025-11-15', '2026-02-01')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(mesesDoPeriodo('2026-02-01', '2026-01-01')).toEqual([]);
  });
});

describe('agregarMedidasAplicadas', () => {
  it('conta só medida aplicada — rascunho, rejeitada e arquivada ficam fora', () => {
    const resultado = agregarMedidasAplicadas([
      linha({ id: 'm1' }),
      linha({ id: 'm2', status_workflow: 'rascunho' }),
      linha({ id: 'm3', status_workflow: 'rejeitada' }),
      linha({ id: 'm4', status_workflow: 'arquivada' }),
      linha({ id: 'm5', status_workflow: null }),
    ]);

    expect(resultado.resumo.total_medidas).toBe(1);
    expect(resultado.porColaborador).toHaveLength(1);
    expect(resultado.porColaborador[0].total).toBe(1);
    expect(resultado.porColaborador[0].reincidente).toBe(false);
  });

  it('marca reincidente a partir da segunda aplicada e caso de atenção a partir da terceira', () => {
    const duas = agregarMedidasAplicadas([linha({ id: 'm1' }), linha({ id: 'm2', data_ocorrencia: '2026-04-02' })]);
    expect(duas.porColaborador[0].reincidente).toBe(true);
    expect(duas.resumo.colaboradores_reincidentes).toBe(1);
    expect(duas.casosAtencao).toBe(0);

    const tres = agregarMedidasAplicadas([
      linha({ id: 'm1' }),
      linha({ id: 'm2', data_ocorrencia: '2026-04-02' }),
      linha({ id: 'm3', data_ocorrencia: '2026-05-20' }),
    ]);
    expect(CASO_ATENCAO_MIN_MEDIDAS).toBe(3);
    expect(tres.casosAtencao).toBe(1);
    expect(tres.porColaborador[0].ultima_ocorrencia).toBe('2026-05-20');
  });

  it('soma por tipo, gravidade e monta o heatmap por mês e tipo', () => {
    const resultado = agregarMedidasAplicadas([
      linha({ id: 'm1', tipo: 'advertencia_verbal' }),
      linha({ id: 'm2', tipo: 'suspensao', gravidade: 'grave', data_ocorrencia: '2026-04-05' }),
      linha({ id: 'm3', tipo: 'justa_causa', data_ocorrencia: '2026-04-28' }),
    ]);

    expect(resultado.porColaborador[0]).toMatchObject({
      advertencia_verbal: 1,
      suspensao: 1,
      justa_causa: 1,
      graves: 1,
      total: 3,
    });
    expect(resultado.resumo.total_suspensoes).toBe(1);
    expect(resultado.resumo.total_justas_causas).toBe(1);
    expect(resultado.heatmap).toEqual([
      { mes: '2026-03', tipo: 'advertencia_verbal', total: 1 },
      { mes: '2026-04', tipo: 'justa_causa', total: 1 },
      { mes: '2026-04', tipo: 'suspensao', total: 1 },
    ]);
  });

  it('agrupa por setor e por gestor, com rótulo para departamento vazio e sem gestor', () => {
    const resultado = agregarMedidasAplicadas(
      [
        linha({ id: 'm1' }),
        linha({ id: 'm2', data_ocorrencia: '2026-04-01' }),
        linha({
          id: 'm3',
          colaborador_id: 'col-2',
          colaborador: { nome_completo: 'Bruno Lima', departamento: '  ', gestor_ferias_id: null },
        }),
      ],
      { 'ges-1': 'Carla Dias' }
    );

    expect(resultado.porSetor).toEqual([
      { setor: 'Operações', total: 2, colaboradores_envolvidos: 1, reincidentes: 1, suspensoes: 0, justas_causas: 0 },
      { setor: 'Sem setor', total: 1, colaboradores_envolvidos: 1, reincidentes: 0, suspensoes: 0, justas_causas: 0 },
    ]);
    expect(resultado.porGestor.map((g) => g.gestor_nome)).toEqual(['Carla Dias', 'Sem gestor']);
    expect(resultado.porColaborador[0].gestor_nome).toBe('Carla Dias');
  });

  it('ordena o ranking por total e desempata pelo nome', () => {
    const resultado = agregarMedidasAplicadas([
      linha({
        id: 'm1',
        colaborador_id: 'col-2',
        colaborador: { nome_completo: 'Zeca', departamento: 'TI', gestor_ferias_id: null },
      }),
      linha({
        id: 'm2',
        colaborador_id: 'col-3',
        colaborador: { nome_completo: 'Ana', departamento: 'TI', gestor_ferias_id: null },
      }),
      linha({ id: 'm3', colaborador_id: 'col-1' }),
      linha({ id: 'm4', colaborador_id: 'col-1', data_ocorrencia: '2026-04-01' }),
    ]);

    expect(resultado.porColaborador.map((c) => c.nome_completo)).toEqual(['Ana Souza', 'Ana', 'Zeca']);
  });
});

describe('useMedidasAnalytics', () => {
  let chainMedidas: Chain;

  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({
      data: {
        periodo: { inicio: '2026-01-01', fim: '2026-12-31' },
        resumo: {
          total_medidas: 9,
          colaboradores_envolvidos: 4,
          colaboradores_reincidentes: 2,
          total_suspensoes: 1,
          total_justas_causas: 0,
        },
        por_colaborador: [],
        por_setor: [],
        por_gestor: [],
        heatmap: [],
      },
      error: null,
    });
    chainMedidas = makeChain({ data: [linha({ id: 'm1' }), linha({ id: 'm2', status_workflow: 'rascunho' })] });
    fromMock.mockImplementation((tabela: string) =>
      tabela === 'colaboradores' || tabela === 'colaboradores_publicos'
        ? makeChain({ data: [{ id: 'ges-1', nome_completo: 'Carla Dias' }] })
        : chainMedidas
    );
  });

  function renderizar(over: { verNomes?: boolean; inicio?: string; fim?: string } = {}) {
    return renderHook(
      () =>
        useMedidasAnalytics({
          empresaId: EMPRESA,
          inicio: over.inicio ?? '2026-01-01',
          fim: over.fim ?? '2026-12-31',
          verNomes: over.verNomes ?? true,
        }),
      { wrapper }
    );
  }

  it('chama a RPC com empresa e período e filtra a base pelo status aplicada', async () => {
    const { result } = renderizar();

    await waitFor(() => expect(result.current.aplicado).toBeDefined());

    expect(rpcMock).toHaveBeenCalledWith('medidas_analytics_reincidencia', {
      p_empresa_id: EMPRESA,
      p_data_inicio: '2026-01-01',
      p_data_fim: '2026-12-31',
    });
    expect(chainMedidas.eq).toHaveBeenCalledWith('empresa_id', EMPRESA);
    expect(chainMedidas.eq).toHaveBeenCalledWith('status_workflow', 'aplicada');
    expect(chainMedidas.gte).toHaveBeenCalledWith('data_ocorrencia', '2026-01-01');
    expect(chainMedidas.lte).toHaveBeenCalledWith('data_ocorrencia', '2026-12-31');
    // Rascunho entra na resposta dublada e é descartado pela regra.
    expect(result.current.aplicado?.resumo.total_medidas).toBe(1);
    expect(result.current.registrado?.resumo.total_medidas).toBe(9);
    expect(result.current.aplicado?.porColaborador[0].gestor_nome).toBe('Carla Dias');
    // QA-153: o nome sai da view de diretório; a tabela com CPF/salário não é lida só para nomear.
    expect(fromMock).toHaveBeenCalledWith('colaboradores_publicos');
    expect(fromMock).not.toHaveBeenCalledWith('colaboradores');
  });

  it('não consulta nada com período invertido', async () => {
    const { result } = renderizar({ inicio: '2026-12-31', fim: '2026-01-01' });

    expect(result.current.periodoInvalido).toBe(true);
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    expect(rpcMock).not.toHaveBeenCalled();
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('não pede nome de colaborador quando o papel não permite ver nomes', async () => {
    const { result } = renderizar({ verNomes: false });

    await waitFor(() => expect(result.current.aplicado).toBeDefined());
    const select = chainMedidas.select.mock.calls[0][0] as string;
    expect(select).not.toContain('nome_completo');
    expect(select).toContain('departamento');
  });

  it('pede nome de colaborador quando o papel permite', async () => {
    const { result } = renderizar({ verNomes: true });

    await waitFor(() => expect(result.current.aplicado).toBeDefined());
    expect(chainMedidas.select.mock.calls[0][0] as string).toContain('nome_completo');
  });

  it('expõe o erro da RPC sem derrubar a apuração das aplicadas', async () => {
    rpcMock.mockResolvedValue({ data: null, error: new Error('forbidden') });
    const { result } = renderizar();

    await waitFor(() => expect(result.current.erroRegistrado).toBe('forbidden'));
    expect(result.current.registrado).toBeUndefined();
    expect(result.current.isError).toBe(false);
    expect(result.current.aplicado?.resumo.total_medidas).toBe(1);
  });

  it('propaga erro da consulta das medidas aplicadas', async () => {
    chainMedidas = makeChain({ data: null, error: { message: 'permission denied' } });
    const { result } = renderizar();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.aplicado).toBeUndefined();
  });
});
