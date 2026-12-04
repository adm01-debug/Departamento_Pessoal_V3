import { describe, it, expect, vi, beforeEach } from 'vitest';

// Etapa 064 (RN-19): o service mantinha um terceiro vocabulário de etapa —
// ['comunicacao','documentacao','calculo','homologacao','pagamento','finalizado'] —
// enquanto o CHECK chk_desligamentos_etapa e DESLIGAMENTO_ETAPA usam
// 'calculo_rescisao' e 'concluido'. Toda transição que gravasse 'calculo' ou
// 'finalizado' era recusada pelo banco, e a validação de ordem deixava passar
// saltos inválidos (etapa desconhecida = indexOf -1). Estes testes provam que
// a ordem agora deriva da constante e que as gravações usam nomes do CHECK.

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } } }) },
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    functions: { invoke: vi.fn() },
  },
}));

import { rescisaoService } from '../rescisaoService';
import { DESLIGAMENTO_ETAPA } from '@/constants/workflow-status';

const EMPRESA_ID = 'emp-1';

function chainAtual(etapa: string | null, status = 'em_andamento') {
  const single = vi.fn().mockResolvedValue({ data: { etapa, status }, error: null });
  const eq2 = vi.fn().mockReturnValue({ single });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  const select = vi.fn().mockReturnValue({ eq: eq1 });
  return { select };
}

beforeEach(() => {
  mockFrom.mockReset();
});

describe('rescisaoService — vocabulário de etapas (etapa 064)', () => {
  it('reconhece toda etapa do CHECK e recusa as antigas fora dele', async () => {
    // Percorre todo o fluxo a partir de 'iniciado' e confirma que cada nome
    // aceito pertence a DESLIGAMENTO_ETAPA; 'calculo' e 'finalizado' precisam
    // ser recusados em qualquer ponto.
    // Etapa 123 do QA: com a guarda de retrocesso, `etapa` nula (que resolve
    // para 'comunicacao') deixou de aceitar 'iniciado'. O primeiro passo
    // possível a partir do estado nulo é 'comunicacao', então o percurso
    // começa nele e mantém 'iniciado' como etapa corrente de partida.
    for (let i = 1; i < DESLIGAMENTO_ETAPA.length; i += 1) {
      const etapa = DESLIGAMENTO_ETAPA[i];
      const anterior = DESLIGAMENTO_ETAPA[i - 1];
      mockFrom.mockReturnValue(chainAtual(anterior, 'calculado'));
      const aceita = await rescisaoService
        .validarTransicao('d-1', etapa, EMPRESA_ID)
        .then(() => true)
        .catch(() => false);
      expect(aceita, `etapa ${etapa} deveria ser reconhecida`).toBe(true);
    }
    for (const antiga of ['calculo', 'finalizado']) {
      mockFrom.mockReturnValue(chainAtual('iniciado'));
      const erro = await rescisaoService
        .validarTransicao('d-1', antiga, EMPRESA_ID)
        .then(() => null)
        .catch((e: Error) => e);
      expect(erro?.message, `etapa ${antiga} não pode passar`).toMatch(/não existe no fluxo/);
    }
  });

  it('avança de documentacao para calculo_rescisao, o nome que o banco aceita', async () => {
    mockFrom.mockReturnValue(chainAtual('documentacao'));

    await expect(
      rescisaoService.validarTransicao('d-1', 'calculo_rescisao', EMPRESA_ID)
    ).resolves.toBe(true);
  });

  it('recusa etapa que não existe no CHECK (antes era aceita: indexOf -1)', async () => {
    // Baseline: com o literal antigo, 'calculo' e 'finalizado' eram etapas
    // DESCONHECIDAS (indexOf === -1), então `indexNova > indexAtual + 1` dava
    // falso e a transição passava — gravando no banco um valor que o CHECK
    // recusa. Agora a ordem deriva de DESLIGAMENTO_ETAPA e o vocabulário
    // antigo é recusado no service, antes de chegar ao banco.
    for (const etapaAntiga of ['calculo', 'finalizado', 'etapa_inexistente']) {
      mockFrom.mockReturnValue(chainAtual('documentacao'));
      const erro = await rescisaoService
        .validarTransicao('d-1', etapaAntiga, EMPRESA_ID)
        .then(() => null)
        .catch((e: Error) => e);
      expect(erro).toBeInstanceOf(Error);
    }
  });

  it('recusa saltar de documentacao direto para pagamento', async () => {
    mockFrom.mockReturnValue(chainAtual('documentacao'));

    const erro = await rescisaoService
      .validarTransicao('d-1', 'pagamento', EMPRESA_ID)
      .then(() => null)
      .catch((e: Error) => e);
    expect(erro?.message).toMatch(/deve concluir a etapa 'documentacao'/);
  });

  it('recusa saltar de calculo_rescisao direto para esocial', async () => {
    mockFrom.mockReturnValue(chainAtual('calculo_rescisao', 'calculado'));

    const erro = await rescisaoService
      .validarTransicao('d-1', 'esocial', EMPRESA_ID)
      .then(() => null)
      .catch((e: Error) => e);
    expect(erro?.message).toMatch(/deve concluir a etapa 'calculo_rescisao'/);
  });

  it('a ordem percorrida usa apenas nomes presentes em DESLIGAMENTO_ETAPA', async () => {
    const ordem = ['comunicacao', 'documentacao', 'calculo_rescisao', 'pagamento', 'homologacao'] as const;
    for (const etapa of ordem) {
      expect(DESLIGAMENTO_ETAPA as readonly string[]).toContain(etapa);
    }
    for (let i = 0; i < ordem.length - 1; i += 1) {
      const proxima = ordem[i + 1];
      // Chegar em homologacao exige status 'calculado' (trava de negócio).
      mockFrom.mockReturnValue(chainAtual(ordem[i], proxima === 'homologacao' ? 'calculado' : 'em_andamento'));
      await expect(rescisaoService.validarTransicao('d-1', proxima, EMPRESA_ID)).resolves.toBe(true);
    }
  });

  it('aceita a transição final para concluido', async () => {
    mockFrom.mockReturnValue(chainAtual('revogacao_acessos'));
    await expect(rescisaoService.validarTransicao('d-1', 'concluido', EMPRESA_ID)).resolves.toBe(true);
  });
});
