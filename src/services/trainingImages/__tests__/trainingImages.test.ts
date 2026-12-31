import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { invalidarCapasDeTreinamento, trainingImagesQueryKey } from '@/hooks/useTrainingImages';
import {
  MAPA_IMAGENS_VAZIO,
  carregarImagensDaEmpresa,
  chaveConteudo,
  empresaDoCaminho,
  imagensDeTreinamentoHabilitadas,
  montarCaminhoImagem,
  resolverImagemDoMapa,
  urlAssinadaDoCaminho,
  validarCaminhoDaEmpresa,
} from '@/services/trainingImages';

/**
 * ============================================================================
 * INFRAESTRUTURA DE IMAGENS — LEITURA (o navegador não gera capa).
 *
 * A geração (provedor, pedido, briefing, hash, upload) vive no servidor:
 * `supabase/functions/training-image-*` + `_shared/trainingImages/`. Aqui só se
 * testa o que o navegador faz: caminhos, herança, leitura por empresa, URL
 * assinada e cache. Nenhum teste aqui faz rede: o client Supabase é o mock
 * global do `setupTests`.
 * ============================================================================
 */

const EMPRESA_A = 'empresa-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const EMPRESA_B = 'empresa-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CURSO_ID = '11111111-1111-4111-8111-111111111111';
const TRILHA_ID = '22222222-2222-4222-8222-222222222222';
const TURMA_ID = '33333333-3333-4333-8333-333333333333';

beforeEach(() => {
  // O mock global é um vi.fn; `restoreAllMocks` não desfaz `mockImplementation`.
  // Reset explícito garante que um teste não vaze implementação para o outro.
  vi.mocked(supabase.storage.from).mockImplementation((() => ({
    createSignedUrl: vi.fn(async () => ({ data: { signedUrl: 'https://example.test/signed' }, error: null })),
  })) as never);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('caminhos do bucket training-images', () => {
  it('monta o caminho canônico por tipos de conteúdo', () => {
    expect(montarCaminhoImagem({ empresaId: EMPRESA_A, contentType: 'course', contentId: CURSO_ID })).toBe(
      `${EMPRESA_A}/courses/${CURSO_ID}/cover.webp`
    );
    expect(montarCaminhoImagem({ empresaId: EMPRESA_A, contentType: 'learning_path', contentId: TRILHA_ID })).toBe(
      `${EMPRESA_A}/learning-paths/${TRILHA_ID}/cover.webp`
    );
    expect(montarCaminhoImagem({ empresaId: EMPRESA_A, contentType: 'training_session', contentId: TURMA_ID })).toBe(
      `${EMPRESA_A}/training-sessions/${TURMA_ID}/cover.webp`
    );
  });

  it('recusa identificadores que quebrariam o escopo do tenant', () => {
    expect(() => montarCaminhoImagem({ empresaId: '', contentType: 'course', contentId: CURSO_ID })).toThrow();
    expect(() =>
      montarCaminhoImagem({ empresaId: EMPRESA_A, contentType: 'course', contentId: '../../outra' })
    ).toThrow();
    expect(() =>
      montarCaminhoImagem({ empresaId: `${EMPRESA_A}/x`, contentType: 'course', contentId: CURSO_ID })
    ).toThrow();
  });

  it('valida o caminho contra a empresa (isolamento multiempresa)', () => {
    const caminho = montarCaminhoImagem({ empresaId: EMPRESA_A, contentType: 'course', contentId: CURSO_ID });
    expect(validarCaminhoDaEmpresa(caminho, EMPRESA_A)).toBe(true);
    expect(validarCaminhoDaEmpresa(caminho, EMPRESA_B)).toBe(false);
    expect(validarCaminhoDaEmpresa(`${EMPRESA_A}/../${EMPRESA_B}/courses/x/cover.webp`, EMPRESA_A)).toBe(false);
    expect(empresaDoCaminho(caminho)).toBe(EMPRESA_A);
  });
});

describe('herança de capa (turma/certificado usam o curso)', () => {
  const mapa = new Map<string, string>([
    [chaveConteudo('course', CURSO_ID), 'https://example.test/curso.webp'],
    [chaveConteudo('training_session', TURMA_ID), 'https://example.test/turma.webp'],
  ]);

  it('a turma sem capa própria recebe a capa do curso', () => {
    expect(resolverImagemDoMapa(mapa, 'training_session', 'outra-turma', CURSO_ID)).toBe(
      'https://example.test/curso.webp'
    );
  });

  it('a capa própria tem prioridade sobre a herdada', () => {
    expect(resolverImagemDoMapa(mapa, 'training_session', TURMA_ID, CURSO_ID)).toBe('https://example.test/turma.webp');
  });

  it('certificado herda a capa do curso', () => {
    expect(resolverImagemDoMapa(mapa, 'certificate', 'cert-1', CURSO_ID)).toBe('https://example.test/curso.webp');
  });

  it('sem capa e sem origem devolve null (fallback visual)', () => {
    expect(resolverImagemDoMapa(mapa, 'course', 'desconhecido')).toBeNull();
    expect(resolverImagemDoMapa(mapa, 'certificate', 'cert-1', null)).toBeNull();
  });
});

describe('leitura das capas por empresa', () => {
  it('desligada por padrão: nenhuma consulta é disparada', async () => {
    const fromSpy = vi.spyOn(supabase, 'from');
    expect(imagensDeTreinamentoHabilitadas()).toBe(false);

    const mapa = await carregarImagensDaEmpresa(EMPRESA_A);

    expect(mapa).toBe(MAPA_IMAGENS_VAZIO);
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('com a flag ligada e tabela ausente/erro, devolve mapa vazio sem lançar', async () => {
    vi.stubEnv('VITE_TRAINING_IMAGES', 'true');

    vi.mocked(supabase.from).mockImplementation((() => {
      const builder = {
        select: vi.fn(() => builder),
        eq: vi.fn(() => builder),
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve({ data: null, error: { message: 'relation does not exist', code: '42P01' } }).then(resolve),
      };
      return builder;
    }) as never);

    await expect(carregarImagensDaEmpresa(EMPRESA_A)).resolves.toBe(MAPA_IMAGENS_VAZIO);
  });

  it('com a flag ligada, monta o mapa e descarta linhas de outra empresa', async () => {
    vi.stubEnv('VITE_TRAINING_IMAGES', 'true');
    const linhas = [
      {
        content_type: 'course',
        content_id: CURSO_ID,
        source_content_id: null,
        storage_path: `${EMPRESA_A}/courses/${CURSO_ID}/cover.webp`,
        status: 'succeeded',
      },
      {
        content_type: 'course',
        content_id: 'curso-alheio',
        source_content_id: null,
        storage_path: `${EMPRESA_B}/courses/curso-alheio/cover.webp`,
        status: 'succeeded',
      },
      {
        content_type: 'training_session',
        content_id: TURMA_ID,
        source_content_id: CURSO_ID,
        storage_path: `${EMPRESA_A}/training-sessions/${TURMA_ID}/cover.webp`,
        status: 'succeeded',
      },
    ];

    vi.mocked(supabase.from).mockImplementation((() => {
      const builder = {
        select: vi.fn(() => builder),
        eq: vi.fn(() => builder),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: linhas, error: null }).then(resolve),
      };
      return builder;
    }) as never);

    vi.mocked(supabase.storage.from).mockImplementation((() => ({
      createSignedUrl: vi.fn(async (caminho: string) => ({
        data: { signedUrl: `https://example.test/${String(caminho).split('/')[0]}` },
        error: null,
      })),
    })) as never);

    const mapa = await carregarImagensDaEmpresa(EMPRESA_A);

    expect(mapa.get(chaveConteudo('course', CURSO_ID))).toBe(`https://example.test/${EMPRESA_A}`);
    expect(mapa.get(chaveConteudo('training_session', TURMA_ID))).toBe(`https://example.test/${EMPRESA_A}`);
    // Herança explícita: a turma também alimenta a chave do curso de origem.
    expect(mapa.get(chaveConteudo('course', CURSO_ID))).toBeTruthy();
    expect([...mapa.values()].every((url) => url.includes(EMPRESA_B))).toBe(false);
    expect(mapa.size).toBeGreaterThan(0);
  });
});

describe('URL assinada e cache', () => {
  it('não assina caminho de OUTRA empresa', async () => {
    const fromSpy = vi.spyOn(supabase.storage, 'from');
    fromSpy.mockClear();
    const caminhoAlheio = `${EMPRESA_B}/courses/${CURSO_ID}/cover.webp`;
    await expect(urlAssinadaDoCaminho(caminhoAlheio, EMPRESA_A)).resolves.toBeNull();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('assina caminho da própria empresa', async () => {
    const caminho = montarCaminhoImagem({ empresaId: EMPRESA_A, contentType: 'course', contentId: CURSO_ID });
    await expect(urlAssinadaDoCaminho(caminho, EMPRESA_A)).resolves.toBe('https://example.test/signed');
  });

  it('a chave de cache inclui a empresa e a invalidação usa a mesma chave', async () => {
    expect(trainingImagesQueryKey(EMPRESA_A)).toEqual(['training_images', EMPRESA_A]);
    expect(trainingImagesQueryKey(EMPRESA_B)).not.toEqual(trainingImagesQueryKey(EMPRESA_A));
    expect(trainingImagesQueryKey(null)).toEqual(['training_images', null]);

    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await invalidarCapasDeTreinamento(queryClient, EMPRESA_A);
    expect(spy).toHaveBeenCalledWith({ queryKey: trainingImagesQueryKey(EMPRESA_A) });
  });
});
