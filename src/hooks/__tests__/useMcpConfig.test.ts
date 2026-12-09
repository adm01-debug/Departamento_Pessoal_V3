import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * O teste que importa aqui é o de NÃO-VAZAMENTO: o valor de uma chave sensível
 * de `dp_mcp_config` não pode chegar ao navegador. Ele é provado por três
 * asserções independentes:
 *  1. a consulta das chaves sensíveis não pede a coluna de valor no select;
 *  2. a consulta que pede valor exclui essas chaves no PRÓPRIO filtro;
 *  3. mesmo com um servidor hostil devolvendo o segredo, nada dele sobra no
 *     estado do hook nem no console.
 */

interface Registro {
  select: string;
  filtros: string[];
}

const { mockFrom, registros, resposta } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  registros: { value: [] as Registro[] },
  resposta: {
    sensiveis: [] as unknown[],
    comuns: [] as unknown[],
  },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u-1' }, isAdmin: false, isReady: true }) }));

import { useMcpConfig, SELECT_COMUM, SELECT_SENSIVEL } from '../useMcpConfig';
import { PADROES_CHAVE_SENSIVEL, chaveSensivel } from '@/schemas/gatewayMcp';

/** Bearer de 64 chars, no formato do `auth_path_token` medido no canônico. */
const SEGREDO = 'f3a9c1d7e5b84620a1c9d8e7f6b5a4938271605948372615f4e3d2c1b0a99887';

const SENSIVEIS_SEM_VALOR = [
  {
    config_key: 'auth_path_token',
    description: 'Token do path do gateway',
    updated_at: '2026-12-09T10:00:00Z',
    sensivel: true,
    valor_definido: true,
    tamanho_valor: 64,
  },
  {
    config_key: 'auth_api_key',
    description: 'Bearer do conector',
    updated_at: '2026-12-09T10:00:00Z',
    sensivel: true,
    valor_definido: true,
    tamanho_valor: 48,
  },
];

const COMUNS = [
  {
    config_key: 'auth_status',
    description: 'Status da autenticacao bearer',
    updated_at: '2026-12-09T10:00:00Z',
    sensivel: false,
    valor_definido: true,
    tamanho_valor: 18,
    config_val: 'PRONTO_PARA_ATIVAR',
  },
  {
    config_key: 'schema_version',
    description: 'Versao semantica do schema dp_*',
    updated_at: '2026-12-09T10:00:00Z',
    sensivel: false,
    valor_definido: true,
    tamanho_valor: 5,
    config_val: '2.0.0',
  },
  {
    config_key: 'mcp_user_status',
    description: 'Status do dp_mcp_user',
    updated_at: '2026-12-09T10:00:00Z',
    sensivel: false,
    valor_definido: true,
    tamanho_valor: 6,
    config_val: 'CRIADO',
  },
];

/** Imita o construtor do PostgREST, registrando select e filtros de cada consulta. */
function construtor(): Record<string, unknown> {
  const registro: Registro = { select: '', filtros: [] };
  const alvo: Record<string, unknown> = {};
  alvo.select = (colunas: string) => {
    registro.select = colunas;
    registros.value.push(registro);
    return alvo;
  };
  alvo.eq = (coluna: string, valor: unknown) => {
    registro.filtros.push(`eq:${coluna}=${String(valor)}`);
    return alvo;
  };
  alvo.not = (coluna: string, operador: string, valor: unknown) => {
    registro.filtros.push(`not:${coluna}.${operador}.${String(valor)}`);
    return alvo;
  };
  alvo.order = () => alvo;
  const resolver = () => {
    const ehSensivel = registro.filtros.includes('eq:sensivel=true');
    return { data: ehSensivel ? resposta.sensiveis : resposta.comuns, error: null };
  };
  alvo.then = (fn: (v: unknown) => unknown) => Promise.resolve(resolver()).then(fn);
  alvo.catch = (fn: (v: unknown) => unknown) => Promise.resolve(resolver()).catch(fn);
  alvo.finally = (fn: () => unknown) => Promise.resolve(resolver()).finally(fn);
  return alvo;
}

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

async function montar() {
  const { result } = renderHook(() => useMcpConfig(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  return result;
}

describe('useMcpConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registros.value = [];
    resposta.sensiveis = SENSIVEIS_SEM_VALOR;
    resposta.comuns = COMUNS;
    mockFrom.mockImplementation((relacao: string) => {
      if (relacao !== 'dp_mcp_config_safe') {
        throw new Error(`o front só pode ler a view segura, tentou: ${relacao}`);
      }
      return construtor();
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lê a configuração do gateway pela view segura, nunca pela tabela base', async () => {
    const result = await montar();

    expect(result.current.totalChaves).toBe(5);
    expect(mockFrom).toHaveBeenCalledWith('dp_mcp_config_safe');
    expect(mockFrom).not.toHaveBeenCalledWith('dp_mcp_config');
  });

  it('NÃO pede a coluna de valor no select das chaves sensíveis', async () => {
    await montar();

    const consultaSensivel = registros.value.find((r) => r.filtros.includes('eq:sensivel=true'));
    expect(consultaSensivel).toBeDefined();
    expect(consultaSensivel?.select).toBe(SELECT_SENSIVEL);
    expect(consultaSensivel?.select).not.toContain('config_val');
  });

  it('exclui as chaves sensíveis no próprio filtro da consulta que pede valor', async () => {
    await montar();

    const consultaComum = registros.value.find((r) => r.filtros.includes('eq:sensivel=false'));
    expect(consultaComum?.select).toBe(SELECT_COMUM);
    for (const padrao of PADROES_CHAVE_SENSIVEL) {
      expect(consultaComum?.filtros).toContain(`not:config_key.ilike.%${padrao}%`);
    }
  });

  it('não deixa passar o segredo nem quando o banco o devolve por engano', async () => {
    const logs = [
      vi.spyOn(console, 'log').mockImplementation(() => undefined),
      vi.spyOn(console, 'warn').mockImplementation(() => undefined),
      vi.spyOn(console, 'error').mockImplementation(() => undefined),
      vi.spyOn(console, 'debug').mockImplementation(() => undefined),
    ];
    // Servidor hostil: view quebrada devolvendo valor em chave sensível, e uma
    // chave sensível escapando pela consulta das comuns.
    resposta.sensiveis = SENSIVEIS_SEM_VALOR.map((linha) => ({ ...linha, config_val: SEGREDO }));
    resposta.comuns = [
      ...COMUNS,
      {
        config_key: 'auth_new_url',
        description: 'URL do gateway',
        updated_at: '2026-12-09T10:00:00Z',
        sensivel: false,
        valor_definido: true,
        tamanho_valor: 119,
        config_val: `https://gateway.exemplo/dp/${SEGREDO}/mcp`,
      },
    ];

    const result = await montar();

    const serializado = JSON.stringify(result.current.itens);
    expect(serializado).not.toContain(SEGREDO);
    expect(result.current.itens.every((item) => !item.sensivel || item.config_val === null)).toBe(true);
    // `auth_new_url` casa com o padrão `url`: entra como sensível e sem valor.
    const url = result.current.itens.find((item) => item.config_key === 'auth_new_url');
    expect(url?.sensivel).toBe(true);
    expect(url?.config_val).toBeNull();
    for (const spy of logs) {
      for (const chamada of spy.mock.calls) {
        expect(JSON.stringify(chamada)).not.toContain(SEGREDO);
      }
    }
  });

  it('mostra metadado suficiente para a tela sem o valor: definido e tamanho', async () => {
    const result = await montar();

    const token = result.current.itens.find((item) => item.config_key === 'auth_path_token');
    expect(token).toMatchObject({ sensivel: true, valor_definido: true, tamanho_valor: 64, config_val: null });
    expect(result.current.chavesSensiveis).toHaveLength(2);
    expect(chaveSensivel('auth_path_token')).toBe(true);
    expect(chaveSensivel('schema_version')).toBe(false);
  });

  it('agrupa a configuração e informa o estado declarado da conexão', async () => {
    const result = await montar();

    expect(result.current.grupos.map((g) => g.id)).toEqual(['auth', 'mcp', 'entrega']);
    expect(result.current.conexao.estado).toBe('pronto_para_ativar');
    expect(result.current.conexao.etapas.map((e) => e.valor)).toEqual([
      'PRONTO_PARA_ATIVAR',
      'CRIADO',
      'não declarado',
    ]);
  });

  it('expõe estado de erro quando a leitura da view falha', async () => {
    mockFrom.mockImplementation(() => {
      const alvo: Record<string, unknown> = {};
      for (const metodo of ['select', 'eq', 'not', 'order']) alvo[metodo] = () => alvo;
      const falha = { data: null, error: { message: 'relation "dp_mcp_config_safe" does not exist' } };
      alvo.then = (fn: (v: unknown) => unknown) => Promise.resolve(falha).then(fn);
      alvo.catch = (fn: (v: unknown) => unknown) => Promise.resolve(falha).catch(fn);
      alvo.finally = (fn: () => unknown) => Promise.resolve(falha).finally(fn);
      return alvo;
    });

    const { result } = renderHook(() => useMcpConfig(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.itens).toEqual([]);
    expect(result.current.erro).toBeTruthy();
  });
});
