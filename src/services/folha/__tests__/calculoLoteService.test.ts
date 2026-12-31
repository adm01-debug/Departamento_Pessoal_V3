import { definirPoliticaParaTeste } from '../../../../supabase/functions/_shared/tabelasLegais';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { makeChain } from '@/test/chain';
import { deepChain } from '@/test/deepChain';

const { mockFrom, mockToast, mockItemUpsert, mockFolhaUpdate, mockIn } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockToast: { error: vi.fn() },
  mockItemUpsert: vi.fn(),
  mockFolhaUpdate: vi.fn(),
  mockIn: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

vi.mock('sonner', () => ({ toast: { error: mockToast.error } }));

vi.mock('@/utils/folhaCalc', () => ({
  folhaCalc: {
    processar: vi.fn().mockReturnValue({
      proventos: 3000,
      descontos: 500,
      liquido: 2500,
      inss: 300,
      irrf: 150,
      fgts: 240,
      detalheEventos: [],
      horasExtras: 0,
    }),
  },
}));

vi.mock('@/utils/folha/pontoIntegracaoUtils', () => ({
  pontoIntegracaoUtils: {
    intervalToDecimal: vi.fn().mockReturnValue(0),
  },
}));

import {
  calculoLoteService,
  COLABORADOR_FOLHA_SELECT,
  EVENTO_VARIAVEL_SELECT,
  PENSAO_FOLHA_SELECT,
} from '../calculoLoteService';

const colaboradoresMock = [
  {
    id: 'c1',
    nome_completo: 'Ana Silva',
    salario_base: 3000,
    jornada_horas_mensais: '220',
    dependentes: [],
  },
];

function buildSupabaseChain(overrides: Record<string, unknown> = {}) {
  const defaults: Record<string, unknown> = {
    colaboradores: { data: colaboradoresMock, error: null },
    v_colaboradores_pii_projetada: { data: colaboradoresMock, error: null },
    folhas_pagamento: { data: { id: 'folha-1', status: 'aberta' }, error: null },
    registros_ponto: { data: [], error: null },
    beneficios_colaborador: { data: [], error: null },
    eventos_variaveis: { data: [], error: null },
    folha_itens: { data: null, error: null },
    folha_itens_select: { data: [], error: null },
    folha_auditoria: { data: null, error: null },
    // UPDATE do header: sucesso retorna a linha afetada (o serviço confere
    // linhas, não só error — 0 linhas = conflito de status concorrente).
    folha_update: { data: [{ id: 'folha-1' }], error: null },
  };
  const results = { ...defaults, ...overrides };

  return (table: string) => {
    const writeResult = results[table] ?? { data: null, error: null };
    // folha_itens é gravado (upsert) e depois lido para somar os totais.
    const result = table === 'folha_itens' ? results.folha_itens_select : writeResult;
    const maybeSingle = vi.fn().mockResolvedValue(result);
    const single = vi.fn().mockResolvedValue(result);
    const upsert =
      table === 'folha_itens' ? mockItemUpsert.mockResolvedValue(writeResult) : vi.fn().mockResolvedValue(writeResult);
    const insert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single }),
      then: (fn: (v?: unknown) => unknown) => Promise.resolve(writeResult).then(fn),
    });
    const updateResult = results.folha_update;
    const update =
      table === 'folhas_pagamento'
        ? mockFolhaUpdate.mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockResolvedValue(updateResult),
                then: (fn: (v?: unknown) => unknown) => Promise.resolve(updateResult).then(fn),
              }),
            }),
          })
        : vi.fn();
    const gte = vi.fn().mockReturnValue({ lte: vi.fn().mockResolvedValue(result) });
    const lte = vi.fn().mockResolvedValue(result);
    // folha-paga-0328: `.in(...)` continua o filtro (`.eq('aprovado')`,
    // `.gte('data')`, `.lte('data')`), então devolve o mesmo encadeamento do eq.
    const chain: Record<string, unknown> = {};
    const eq = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ maybeSingle }),
        maybeSingle,
        gte,
        then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
      }),
      maybeSingle,
      gte,
      in: mockIn.mockReturnValue(chain),
      then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
    });
    // folha-paga-0328: o lote passou a buscar o ponto de todos os
    // colaboradores numa única query (`.in(...)`), fora do laço.
    Object.assign(chain, {
      in: mockIn.mockReturnValue(chain),
      eq: vi.fn(() => chain),
      gte: vi.fn(() => chain),
      lte: vi.fn().mockResolvedValue(result),
      order: vi.fn(() => Promise.resolve(result)),
      then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
    });
    const select = vi.fn().mockReturnValue({
      eq,
      gte,
      lte,
      in: mockIn.mockReturnValue(chain),
      then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
    });
    return { select, upsert, insert, update, eq };
  };
}

// `rejects.toThrow` mede a string vazia quando o mock devolve Promise em vez do
// erro real; capturar o valor garante que a mensagem de negócio é a assertada.
const EMPRESA_UUID = '11111111-1111-4111-8111-111111111111';

const erroDoLote = async (): Promise<unknown> =>
  calculoLoteService.processarLote('emp-1', '2026-07').catch((e: unknown) => e);

describe('calculoLoteService.processarLote', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('solicitacao de hora extra aprovada entra na base da folha (ponto-jorn-0021)', async () => {
    const { folhaCalc } = await import('@/utils/folhaCalc');
    mockFrom.mockImplementation(
      buildSupabaseChain({
        v_colaboradores_pii_projetada: { data: [colaboradoresMock[0]], error: null },
        solicitacoes_hora_extra: {
          data: [{ colaborador_id: 'c1', data: '2026-07-10', horas_solicitadas: 2 }],
          error: null,
        },
        registros_ponto: {
          data: [
            {
              colaborador_id: 'c1',
              data: '2026-07-10',
              horas_extras: '00:00',
              horas_extras_50: '00:00',
              horas_extras_100: '00:00',
              horas_noturnas: '00:00',
              he_banco_horas: '00:00',
              horas_falta: '01:00',
            },
          ],
          error: null,
        },
      })
    );

    await calculoLoteService.processarLote('emp-1', '2026-07');

    expect(mockFrom).toHaveBeenCalledWith('solicitacoes_hora_extra');
    // 2h aprovadas no dia: viram 2h de HE 50% na base do cálculo.
    expect(folhaCalc.processar).toHaveBeenCalledWith(
      3000,
      expect.objectContaining({ horasExtras50: 2, horasExtras100: 0 })
    );
  });

  it('usa somente relações existentes e lê jornada do colaborador canônico', () => {
    expect(COLABORADOR_FOLHA_SELECT).not.toContain('contratos_trabalho');
    // dependentes não tem coluna `tipo` e eventos_variaveis não tem codigo/descricao/tipo
    // (vêm da rubrica): o embed antigo dava 42703 e derrubava o lote inteiro.
    expect(COLABORADOR_FOLHA_SELECT).not.toContain('eventos_variaveis');
    expect(COLABORADOR_FOLHA_SELECT).toContain('dependentes (id, para_irrf, para_salario_familia)');
    expect(EVENTO_VARIAVEL_SELECT).toContain(
      'rubrica:rubricas_folha(codigo, descricao, tipo, incide_inss, incide_irrf, incide_fgts)'
    );
  });

  it('aplica eventos variáveis da competência via rubrica e dependentes de IRRF', async () => {
    const { folhaCalc } = await import('@/utils/folhaCalc');
    mockFrom.mockImplementation(
      buildSupabaseChain({
        v_colaboradores_pii_projetada: {
          data: [
            {
              ...colaboradoresMock[0],
              dependentes: [
                { id: 'd1', para_irrf: true },
                { id: 'd2', para_irrf: false },
              ],
            },
          ],
          error: null,
        },
        eventos_variaveis: {
          data: [
            {
              colaborador_id: 'c1',
              valor: '150.5',
              rubrica: { codigo: '1010', descricao: 'Comissão', tipo: 'provento' },
            },
            { colaborador_id: 'c1', valor: 99, rubrica: { codigo: '9000', descricao: 'Base', tipo: 'informativo' } },
            { colaborador_id: 'outro', valor: 10, rubrica: { codigo: '5100', descricao: 'Multa', tipo: 'desconto' } },
          ],
          error: null,
        },
      })
    );

    await calculoLoteService.processarLote('emp-1', '2026-07');

    expect(mockIn).toHaveBeenCalledWith('competencia', ['2026-07', '2026-07-01']);
    expect(folhaCalc.processar).toHaveBeenCalledWith(
      3000,
      expect.objectContaining({
        dependentes: 1,
        eventos: [
          {
            codigo: '1010',
            descricao: 'Comissão',
            tipo: 'provento',
            valor: 150.5,
            incideInss: true,
            incideIrrf: true,
            incideFgts: true,
          },
        ],
      })
    );
  });

  it('grava no cabeçalho os totais somados dos itens, só com a folha aberta', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        folha_itens_select: {
          data: [
            { total_proventos: 3000, total_descontos: 500.1, total_liquido: 2499.9, fgts_mes: 240 },
            { total_proventos: 1000.2, total_descontos: 100, total_liquido: 900.2, fgts_mes: 80.02 },
          ],
          error: null,
        },
      })
    );

    await calculoLoteService.processarLote('emp-1', '2026-07');

    expect(mockFolhaUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        total_proventos: 4000.2,
        total_descontos: 600.1,
        total_liquido: 3400.1,
        total_fgts: 320.02,
        total_colaboradores: 2,
      })
    );
    const eqId = mockFolhaUpdate.mock.results[0].value.eq;
    expect(eqId).toHaveBeenCalledWith('id', 'folha-1');
    expect(eqId.mock.results[0].value.eq).toHaveBeenCalledWith('status', 'aberta');
  });

  // Lista vazia por falha pagaria sem hora extra ou sem descontar o consignado.
  it.each(['registros_ponto', 'solicitacoes_hora_extra', 'emprestimos_consignados', 'adiantamentos_salariais'])(
    'falha ao ler %s para o cálculo, sem gravar item',
    async (tabela) => {
      mockItemUpsert.mockClear();
      const demais = buildSupabaseChain();
      const falha = makeChain({ data: null, error: { message: 'fora do ar' } });
      mockFrom.mockImplementation((t: string) => (t === tabela ? falha : demais(t)));
      await expect(calculoLoteService.processarLote('emp-1', '2026-07')).rejects.toMatchObject({
        message: 'fora do ar',
      });
      expect(mockItemUpsert).not.toHaveBeenCalled();
    }
  );

  it('pessoa não calculada para o lote, sem gravar os totais', async () => {
    mockItemUpsert.mockClear();
    mockFrom.mockImplementation(
      buildSupabaseChain({ beneficios_colaborador: { data: null, error: { message: 'fora do ar' } } })
    );
    mockFolhaUpdate.mockClear();
    const erro = await calculoLoteService.processarLote('emp-1', '2026-07').catch((e: Error) => e);
    // O nome vai para a tela, não para o erro que segue ao registro.
    expect((erro as Error).message).toBe(
      'O cálculo falhou para 1 pessoa(s) e a folha não foi atualizada. Tente calcular de novo.'
    );
    expect(mockToast.error).toHaveBeenCalledWith('Não calculados: Ana Silva.', { duration: 20000 });
    expect(mockItemUpsert).not.toHaveBeenCalled();
    expect(mockFolhaUpdate).not.toHaveBeenCalled();
  });

  it('throws when no colaboradores found', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        v_colaboradores_pii_projetada: { data: [], error: null },
      })
    );
    await expect(calculoLoteService.processarLote('emp-1', '2026-07')).rejects.toThrow(
      'Nenhum colaborador ativo encontrado'
    );
    expect(mockToast.error).toHaveBeenCalled();
  });

  it('throws when colaboradores query returns error', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        v_colaboradores_pii_projetada: { data: null, error: new Error('DB error') },
      })
    );
    await expect(calculoLoteService.processarLote('emp-1', '2026-07')).rejects.toThrow('DB error');
  });

  it('filtra pensões pela empresa do colaborador (pensoes não tem empresa_id) e propaga erro', async () => {
    const base = buildSupabaseChain();
    const pensoesSelect = vi.fn();
    const pensoesEqEmpresa = vi.fn();
    const pensoesEqAtivo = vi.fn().mockResolvedValue({ data: null, error: new Error('pensoes falhou') });
    pensoesEqEmpresa.mockReturnValue({ eq: pensoesEqAtivo });
    pensoesSelect.mockReturnValue({ eq: pensoesEqEmpresa });
    mockFrom.mockImplementation((table: string) => (table === 'pensoes' ? { select: pensoesSelect } : base(table)));

    await expect(calculoLoteService.processarLote('emp-1', '2026-07')).rejects.toThrow('pensoes falhou');
    expect(pensoesSelect).toHaveBeenCalledWith(PENSAO_FOLHA_SELECT);
    expect(PENSAO_FOLHA_SELECT).toContain('colaboradores!pensoes_colaborador_id_fkey!inner(empresa_id)');
    expect(pensoesEqEmpresa).toHaveBeenCalledWith('colaboradores.empresa_id', 'emp-1');
    expect(pensoesEqEmpresa).not.toHaveBeenCalledWith('empresa_id', expect.anything());
    expect(pensoesEqAtivo).toHaveBeenCalledWith('ativo', true);
  });

  it('throws conflict when header update matches 0 rows (status changed mid-batch)', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        folha_update: { data: [], error: null },
      })
    );
    await expect(calculoLoteService.processarLote('emp-1', '2026-07')).rejects.toThrow('Conflito');
  });

  it('throws when folha is already fechada', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        folhas_pagamento: { data: { id: 'f1', status: 'fechada' }, error: null },
      })
    );
    const erro = await erroDoLote();
    expect(erro).toBeInstanceOf(Error);
    expect((erro as Error).message).toContain('não está aberta para recálculo');
  });

  // Etapa 119: antes só 'fechada' era barrada. Uma folha 'paga' passava na
  // checagem inicial, gravava item por item e só abortava no fim.
  it('recusa a folha paga antes de gravar qualquer item', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        folhas_pagamento: { data: { id: 'f1', status: 'paga' }, error: null },
      })
    );
    const erro = await erroDoLote();
    expect(erro).toBeInstanceOf(Error);
    expect((erro as Error).message).toContain('não está aberta para recálculo');
    expect(mockItemUpsert).not.toHaveBeenCalled();
    expect(mockFolhaUpdate).not.toHaveBeenCalled();
  });

  // Etapa 119: competência com pagamento efetivado não é recalculável — o
  // item pago é a prova do valor que foi pago.
  it('recusa a competência que já tem item pago, sem gravar item', async () => {
    // folha_itens_select é o resultado das leituras de folha_itens; uma linha
    // com status pago já basta para a trava disparar.
    mockFrom.mockImplementation(
      buildSupabaseChain({
        folha_itens_select: { data: [{ id: 'item-1', status_pagamento: 'pago' }], error: null },
      })
    );
    const erro = await erroDoLote();
    expect((erro as Error).message).toContain('pagamento efetivado');
    expect(mockItemUpsert).not.toHaveBeenCalled();
  });

  it('aborta quando o status muda entre a checagem inicial e o laço de itens', async () => {
    // Primeira leitura do cabeçalho: 'aberta' (e já existe, então não cria
    // folha nova). A releitura antes do laço devolve 'fechada': outro operador
    // fechou a folha no meio do cálculo.
    let leituras = 0;
    const chainAberta = buildSupabaseChain();
    const chainFechada = buildSupabaseChain({
      folhas_pagamento: { data: { id: 'f1', status: 'fechada' }, error: null },
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'folhas_pagamento') {
        leituras += 1;
        return leituras === 1 ? chainAberta(table) : chainFechada(table);
      }
      return chainAberta(table);
    });
    const erro = await calculoLoteService.processarLote(EMPRESA_UUID, '2026-07').catch((e: unknown) => e);
    expect((erro as Error).message).toContain('alterada durante o cálculo');
    expect(mockItemUpsert).not.toHaveBeenCalled();
  });

  // Folha de competência sem tabela oficial: avisa e não grava nada, nem o cabeçalho.
  it('01/2027 sem portaria, na opção de recusar: avisa e não consulta nem grava', async () => {
    mockFrom.mockImplementation(buildSupabaseChain());
    definirPoliticaParaTeste('recusar');
    await expect(calculoLoteService.processarLote('emp-1', '2027-01')).rejects.toThrow(
      'falta a tabela oficial de INSS e salário-família para 01/2027'
    );
    expect(mockFrom).not.toHaveBeenCalled();
    definirPoliticaParaTeste();
  });

  it('modo provisório: cada item guarda quais tabelas faltavam; com tabela, não guarda nada', async () => {
    mockFrom.mockImplementation(buildSupabaseChain());
    await calculoLoteService.processarLote('emp-1', '2027-01');
    expect(mockItemUpsert.mock.calls.at(-1)?.[0].detalhes.tabelas_provisorias).toEqual(['INSS', 'salário-família']);
    await calculoLoteService.processarLote('emp-1', '2026-07');
    expect(mockItemUpsert.mock.calls.at(-1)?.[0].detalhes).not.toHaveProperty('tabelas_provisorias');
  });

  // Decreto 13.173/2026 no meio de dezembro: 10 h antes do dia 16 e 10 h depois.
  it('divisor que muda no dia 16: a hora de cada dia vale o divisor do dia', async () => {
    const { folhaCalc } = await import('@/utils/folhaCalc');
    const ponto = (data: string) => ({
      colaborador_id: 'c1',
      data,
      horas_extras: null,
      horas_extras_50: '10:00:00',
      horas_extras_100: '00:00:00',
      he_banco_horas: '00:00:00',
      horas_noturnas: null,
      horas_falta: null,
    });
    mockFrom.mockImplementation(
      buildSupabaseChain({
        registros_ponto: { data: [ponto('2026-12-10'), ponto('2026-12-20')], error: null },
        parametros_fiscais: { data: [{ vigencia_inicio: '2026-12-16', valor_fixo: 210 }], error: null },
      })
    );
    const { pontoIntegracaoUtils } = await import('@/utils/folha/pontoIntegracaoUtils');
    vi.mocked(pontoIntegracaoUtils.intervalToDecimal).mockImplementation((v) => (v ? parseInt(String(v), 10) : 0));
    await calculoLoteService.processarLote('emp-1', '2026-12');
    vi.mocked(pontoIntegracaoUtils.intervalToDecimal).mockReturnValue(0);
    const params = vi.mocked(folhaCalc.processar).mock.calls.at(-1)?.[1];
    expect(params?.jornada).toBe(220);
    expect(params?.horasExtras50).toBeCloseTo(10 + (10 * 220) / 210, 6);
  });

  it('quem está de férias continua na folha, e as linhas geradas das férias não entram de novo', async () => {
    const { folhaCalc } = await import('@/utils/folhaCalc');
    const ferias = {
      colaborador_id: 'c1',
      data_inicio: '2027-01-01',
      data_fim: '2027-01-30',
      dias_gozo: 30,
      status: 'aprovada',
      valor_ferias: 3000,
      valor_terco: 1000,
      descontos_inss: 368.58,
      pagamento_confirmado_em: null,
    };
    const rubrica = { codigo: '1050', descricao: 'Férias', tipo: 'provento' };
    mockFrom.mockImplementation(
      buildSupabaseChain({
        v_colaboradores_pii_projetada: { data: [colaboradoresMock[0]], error: null },
        ferias: { data: [ferias], error: null },
        eventos_variaveis: {
          data: [{ colaborador_id: 'c1', valor: 3000, origem_ferias_id: 'f1', rubrica }],
          error: null,
        },
      })
    );
    await calculoLoteService.processarLote('emp-1', '2027-01');
    expect(mockIn).toHaveBeenCalledWith('status', ['ativo', 'ferias']);
    // Só empregado: PJ, representante, estagiário e cadastro sem tipo não entram.
    expect(mockIn).toHaveBeenCalledWith('tipo_contrato', ['clt', 'temporario', 'intermitente', 'aprendiz']);
    const params = vi.mocked(folhaCalc.processar).mock.calls.at(-1)?.[1];
    expect(params).toMatchObject({ eventos: [], ferias: { dias: 30, inss: 368.58, semPagamento: true } });
    expect(mockItemUpsert.mock.calls.at(-1)?.[0].detalhes).toMatchObject({
      ferias: { dias: 30, semAprovacao: false, semPagamento: true },
      divisor_hora: [{ de: '2026-12-16', horas: 210 }],
    });
  });

  it('férias sem recibo calculado param a folha antes de gravar', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        ferias: {
          data: [
            {
              colaborador_id: 'c1',
              data_inicio: '2027-01-04',
              data_fim: '2027-01-13',
              status: 'aprovada',
              valor_ferias: 0,
            },
          ],
          error: null,
        },
      })
    );
    await expect(calculoLoteService.processarLote('emp-1', '2027-01')).rejects.toThrow('sem o recibo calculado');
    expect(mockItemUpsert).not.toHaveBeenCalled();
  });

  it('falha ao ler o divisor para o cálculo em vez de usar 220 calado', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({ parametros_fiscais: { data: null, error: new Error('divisor fora do ar') } })
    );
    await expect(calculoLoteService.processarLote('emp-1', '2026-12')).rejects.toThrow('divisor fora do ar');
    expect(mockItemUpsert).not.toHaveBeenCalled();
  });

  it('returns progress with success count', async () => {
    mockFrom.mockImplementation(buildSupabaseChain());
    const progress = await calculoLoteService.processarLote('emp-1', '2026-07');
    expect(progress).toBeDefined();
    expect(progress?.total).toBe(1);
    expect(progress?.success).toBe(1);
    expect(progress?.errors).toBe(0);
  });

  it('calls onProgress callback with updates', async () => {
    mockFrom.mockImplementation(buildSupabaseChain());
    const onProgress = vi.fn();
    await calculoLoteService.processarLote('emp-1', '2026-07', onProgress);
    expect(onProgress).toHaveBeenCalled();
    const lastCall = onProgress.mock.calls[onProgress.mock.calls.length - 1][0];
    expect(lastCall.success).toBe(1);
  });

  it('queries colaboradores from correct empresa', async () => {
    mockFrom.mockImplementation(buildSupabaseChain());
    await calculoLoteService.processarLote('emp-42', '2026-07');
    expect(mockFrom).toHaveBeenCalledWith('v_colaboradores_pii_projetada');
  });

  it('increments errors when colaborador processing fails', async () => {
    const { folhaCalc } = await import('@/utils/folhaCalc');
    vi.mocked(folhaCalc.processar).mockImplementationOnce(() => {
      throw new Error('calc error');
    });
    mockFrom.mockImplementation(buildSupabaseChain());
<<<<<<< HEAD
    const progress = await calculoLoteService.processarLote('emp-1', '2026-07');
    expect(progress?.errors).toBe(1);
    expect(progress?.success).toBe(0);
||||||| 451674af61
    const progress = await calculoLoteService.processarLote('emp-1', '2024-07');
    expect(progress?.errors).toBe(1);
    expect(progress?.success).toBe(0);
=======
    const onProgress = vi.fn();
    await expect(calculoLoteService.processarLote('emp-1', '2026-07', onProgress)).rejects.toThrow('falhou para 1');
    expect(onProgress.mock.lastCall?.[0]).toMatchObject({ errors: 1, success: 0 });
>>>>>>> origin/claude/feat-lote3-261229-1055
  });

  it('counts an item upsert failure as an error instead of reporting false success', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({
        folha_itens: { data: null, error: new Error('unique constraint missing') },
      })
    );
<<<<<<< HEAD
    const progress = await calculoLoteService.processarLote('emp-1', '2026-07');
    expect(progress?.errors).toBe(1);
    expect(progress?.success).toBe(0);
||||||| 451674af61
    const progress = await calculoLoteService.processarLote('emp-1', '2024-07');
    expect(progress?.errors).toBe(1);
    expect(progress?.success).toBe(0);
=======
    const onProgress = vi.fn();
    await expect(calculoLoteService.processarLote('emp-1', '2026-07', onProgress)).rejects.toThrow('falhou para 1');
    expect(onProgress.mock.lastCall?.[0]).toMatchObject({ errors: 1, success: 0 });
>>>>>>> origin/claude/feat-lote3-261229-1055
  });

  it('uses the folha/colaborador compound conflict target for batch item writes', async () => {
    mockFrom.mockImplementation(buildSupabaseChain());

    await calculoLoteService.processarLote('emp-1', '2026-07');

    expect(mockItemUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ folha_id: 'folha-1', colaborador_id: 'c1' }),
      { onConflict: 'folha_id,colaborador_id' }
    );
  });
});
