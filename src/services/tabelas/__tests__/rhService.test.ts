import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

function makeChain(data: unknown = [], error: { message: string; code?: string } | null = null) {
  const result = { data, error };
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn().mockReturnValue({
    eq: vi.fn().mockResolvedValue(result),
    maybeSingle,
    limit,
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  });
  // eqResult needs a self-reference so multiple .eq().eq() chains work
  const eqResult: Record<string, unknown> = {
    order,
    maybeSingle,
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  };
  const eq = vi.fn().mockReturnValue(eqResult);
  eqResult.eq = eq;
  const upsert = vi.fn().mockResolvedValue(result);
  const insert = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({ maybeSingle }),
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  });
  const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue(result) });
  const select = vi.fn().mockReturnValue({
    order,
    eq,
    maybeSingle,
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  });
  return { select, eq, order, upsert, insert, update, maybeSingle };
}

import { onboardingService, treinamentoParticipantesService } from '../rhService';

describe('onboardingService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listarTemplates queries onboarding_templates', async () => {
    const chain = makeChain([]);
    mockFrom.mockReturnValue(chain);
    await onboardingService.listarTemplates();
    expect(mockFrom).toHaveBeenCalledWith('onboarding_templates');
  });

  it('listarTarefas queries onboarding_tarefas by onboardingId', async () => {
    const chain = makeChain([]);
    mockFrom.mockReturnValue(chain);
    await onboardingService.listarTarefas('ob-1');
    expect(mockFrom).toHaveBeenCalledWith('onboarding_tarefas');
  });
});

// ─── cobertura adicional (onda 11) ────────────────────────────────────────────

describe('onboardingService — writes e listagens restantes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('criarTemplate retorna a linha inserida e propaga erro', async () => {
    mockFrom.mockReturnValue(makeChain({ id: '00000000-0000-4000-8000-000000000011' }));
    const r = await onboardingService.criarTemplate({
      nome: 'Onboarding Padrão',
      empresa_id: '00000000-0000-4000-8000-0000000000e1',
    });
    expect(r).toEqual({ id: '00000000-0000-4000-8000-000000000011' });
    mockFrom.mockReturnValue(makeChain(null, { message: 'fail' }));
    await expect(
      onboardingService.criarTemplate({ nome: 'X', empresa_id: '00000000-0000-4000-8000-0000000000e1' })
    ).rejects.toEqual({
      message: 'fail',
    });
  });

  it('listarTemplateTarefas filtra por template', async () => {
    mockFrom.mockReturnValue(makeChain([{ id: 't-1', ordem: 1 }]));
    const r = await onboardingService.listarTemplateTarefas('00000000-0000-4000-8000-000000000011');
    expect(r).toEqual([{ id: 't-1', ordem: 1 }]);
  });

  it('criarTemplateTarefa insere e propaga erro', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await onboardingService.criarTemplateTarefa({
      template_id: '00000000-0000-4000-8000-000000000011',
      titulo: 'Assinar',
    });
    expect(chain.insert).toHaveBeenCalled();
    mockFrom.mockReturnValue(makeChain(null, { message: 'fail' }));
    await expect(
      onboardingService.criarTemplateTarefa({ template_id: '00000000-0000-4000-8000-000000000011', titulo: 'x' })
    ).rejects.toEqual({
      message: 'fail',
    });
  });

  it('listarColaboradores aplica filtro de empresa quando informado', async () => {
    mockFrom.mockReturnValue(makeChain([{ id: 'oc-1' }]));
    const r = await onboardingService.listarColaboradores('00000000-0000-4000-8000-0000000000e1');
    expect(r).toEqual([{ id: 'oc-1' }]);
    const chain = makeChain([]);
    mockFrom.mockReturnValue(chain);
    await onboardingService.listarColaboradores();
    expect(mockFrom).toHaveBeenCalledWith('onboarding_colaborador');
  });

  it('iniciarOnboarding retorna a linha criada', async () => {
    mockFrom.mockReturnValue(makeChain({ id: 'onb-1' }));
    const r = await onboardingService.iniciarOnboarding({
      colaborador_id: '00000000-0000-4000-8000-0000000000c1',
      empresa_id: '00000000-0000-4000-8000-0000000000e1',
    });
    expect(r).toEqual({ id: 'onb-1' });
  });

  it('concluirTarefa valida onboardingId e marca concluída', async () => {
    await expect(onboardingService.concluirTarefa('', 't-1')).rejects.toThrow('onboarding_id');
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await onboardingService.concluirTarefa('onb-1', 't-1');
    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ concluida: true, data_conclusao: expect.stringMatching(/^\d{4}-/) })
    );
  });
});

describe('treinamentoParticipantesService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listar filtra por treinamento e retorna [] quando nulo', async () => {
    mockFrom.mockReturnValue(makeChain([{ id: 'p-1' }]));
    expect(await treinamentoParticipantesService.listar('tr-1')).toEqual([{ id: 'p-1' }]);
    mockFrom.mockReturnValue(makeChain(null));
    expect(await treinamentoParticipantesService.listar()).toEqual([]);
  });

  it('registrarPresenca valida treinamentoId e marca presente', async () => {
    await expect(treinamentoParticipantesService.registrarPresenca('', 'p-1')).rejects.toThrow('treinamento_id');
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await treinamentoParticipantesService.registrarPresenca('tr-1', 'p-1');
    expect(chain.update).toHaveBeenCalledWith(expect.objectContaining({ presente: true }));
  });
});

// Casos resgatados da branch `muri` — cobrem as duas leituras novas que o
// Dossiê (Timeline / Desenvolvimento) precisa.

describe('onboardingService.buscarPorColaborador', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('consulta onboarding_colaborador recortado por colaborador e empresa', async () => {
    const registro = { id: 'ob-1', colaborador_id: 'col-1' };
    const chain = makeChain([registro]);
    mockFrom.mockReturnValue(chain);
    const result = await onboardingService.buscarPorColaborador('col-1', 'emp-1');
    expect(mockFrom).toHaveBeenCalledWith('onboarding_colaborador');
    expect(chain.eq).toHaveBeenCalledWith('colaborador_id', 'col-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
    expect(result).toEqual(registro);
  });

  it('devolve null quando o colaborador não tem onboarding', async () => {
    const chain = makeChain([]);
    mockFrom.mockReturnValue(chain);
    expect(await onboardingService.buscarPorColaborador('col-1', 'emp-1')).toBeNull();
  });

  it('lança quando empresaId falta (guarda de tenant)', async () => {
    await expect(onboardingService.buscarPorColaborador('col-1', '')).rejects.toThrow('empresa_id obrigatório');
  });
});

describe('treinamentoParticipantesService.listarPorColaborador', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('consulta treinamento_participantes por colaborador_id com join do treinamento', async () => {
    const registros = [{ id: 'tp1', colaborador_id: 'col-1', treinamento: { nome: 'NR-35' } }];
    const chain = makeChain(registros);
    mockFrom.mockReturnValue(chain);
    const result = await treinamentoParticipantesService.listarPorColaborador('col-1');
    expect(mockFrom).toHaveBeenCalledWith('treinamento_participantes');
    expect(chain.eq).toHaveBeenCalledWith('colaborador_id', 'col-1');
    expect(result).toEqual(registros);
  });
});
