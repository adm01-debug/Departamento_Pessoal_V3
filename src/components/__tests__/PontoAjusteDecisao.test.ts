/**
 * Etapa 156 — trava de concorrência na aprovação do ajuste de ponto.
 *
 * `decidirSolicitacaoAjuste` só pode gravar quando a solicitação ainda está sem
 * decisão. O teste usa um cliente falso que registra a cadeia do PostgREST e
 * simula o banco devolvendo 0 linhas (outra pessoa decidiu primeiro) para provar
 * que, nesse caso, a RPC `processar_ajuste_aprovado` NÃO roda — senão a batida
 * realinhada entraria em duplicidade.
 */
import { describe, it, expect, vi } from 'vitest';
import {
  AjusteJaDecididoError,
  decidirSolicitacaoAjuste,
} from '../ponto/decisaoAjuste';

/** Cliente falso: registra a cadeia e devolve o que o banco devolveria. */
function clienteFalso(opcoes: {
  linhasAtualizadas?: Array<{ id: string }>;
  erroUpdate?: unknown;
  erroRpc?: unknown;
}) {
  const registro = {
    tabela: '',
    payload: null as Record<string, unknown> | null,
    eq: [] as Array<[string, unknown]>,
    or: null as string | null,
    select: null as string | null,
  };
  const query = {
    update(payload: Record<string, unknown>) {
      registro.payload = payload;
      return query;
    },
    eq(coluna: string, valor: unknown) {
      registro.eq.push([coluna, valor]);
      return query;
    },
    or(expressao: string) {
      registro.or = expressao;
      return query;
    },
    select(colunas: string) {
      registro.select = colunas;
      return Promise.resolve({ data: opcoes.linhasAtualizadas ?? [], error: opcoes.erroUpdate ?? null });
    },
  };
  const client = {
    from(tabela: string) {
      registro.tabela = tabela;
      return query;
    },
    rpc: vi.fn(() => Promise.resolve({ error: opcoes.erroRpc ?? null })),
  };
  return { client, registro };
}

describe('decidirSolicitacaoAjuste (etapa 156)', () => {
  it('grava apenas solicitações sem decisão — filtra o status no UPDATE', async () => {
    const { client, registro } = clienteFalso({ linhasAtualizadas: [{ id: 'saj-1' }] });
    await decidirSolicitacaoAjuste(client as never, 'saj-1', 'aprovado');

    expect(registro.tabela).toBe('solicitacoes_ajuste_ponto');
    expect(registro.eq).toEqual([['id', 'saj-1']]);
    expect(registro.or).toBe('status.is.null,status.in.(pendente,em_analise)');
    expect(registro.select).toBe('id');
    expect(registro.payload?.status).toBe('aprovada');
  });

  it('traduz recusado para o status que o CHECK aceita', async () => {
    const { client, registro } = clienteFalso({ linhasAtualizadas: [{ id: 'saj-1' }] });
    await decidirSolicitacaoAjuste(client as never, 'saj-1', 'recusado');
    expect(registro.payload?.status).toBe('rejeitada');
  });

  it('chama a RPC de aplicação quando a aprovação realmente casou a linha', async () => {
    const { client } = clienteFalso({ linhasAtualizadas: [{ id: 'saj-1' }] });
    await decidirSolicitacaoAjuste(client as never, 'saj-1', 'aprovado');
    expect(client.rpc).toHaveBeenCalledWith('processar_ajuste_aprovado', { p_solicitacao_id: 'saj-1' });
  });

  it('NÃO chama a RPC quando outra pessoa já decidiu (zero linhas)', async () => {
    const { client } = clienteFalso({ linhasAtualizadas: [] });
    await expect(decidirSolicitacaoAjuste(client as never, 'saj-1', 'aprovado')).rejects.toBeInstanceOf(
      AjusteJaDecididoError
    );
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it('na rejeição concorrida também falha alto, sem chamar RPC', async () => {
    const { client } = clienteFalso({ linhasAtualizadas: [] });
    await expect(decidirSolicitacaoAjuste(client as never, 'saj-1', 'recusado')).rejects.toBeInstanceOf(
      AjusteJaDecididoError
    );
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it('propaga o erro do UPDATE sem tentar a RPC', async () => {
    const erro = new Error('permission denied');
    const { client } = clienteFalso({ erroUpdate: erro });
    await expect(decidirSolicitacaoAjuste(client as never, 'saj-1', 'aprovado')).rejects.toBe(erro);
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it('propaga o erro da RPC depois de gravar o status', async () => {
    const erro = new Error('falha ao realinhar batida');
    const { client } = clienteFalso({ linhasAtualizadas: [{ id: 'saj-1' }], erroRpc: erro });
    await expect(decidirSolicitacaoAjuste(client as never, 'saj-1', 'aprovado')).rejects.toBe(erro);
  });
});
