/**
 * Mock canônico e encadeável do client Supabase para testes.
 *
 * Motivação (gap encontrado na auditoria de testes):
 * dezenas de suítes falhavam com `...select(...).eq(...).eq is not a function`
 * porque cada teste montava seu próprio mock ad-hoc, cobrindo apenas o
 * encadeamento que aquele serviço usava no dia em que o teste foi escrito.
 * Quando o serviço passou a exigir isolamento de tenant (`.eq('empresa_id')`),
 * o encadeamento ganhou um nível e todos os mocks quebraram.
 *
 * Este helper devolve um builder que:
 *  - aceita QUALQUER método do PostgREST em qualquer ordem (proxy);
 *  - é *thenable*, então `await query` resolve `{ data, count, error }`;
 *  - registra as chamadas para asserção (`builder.__calls`).
 */
import { vi } from 'vitest';
import { TABLE_COLUMNS } from '@/schemas/tableColumns';

export interface SupabaseMockResult<T = unknown> {
  data: T | null;
  error: { message: string; code?: string } | null;
  count?: number | null;
  status?: number;
}

export interface RecordedCall {
  method: string;
  args: unknown[];
}

/** Métodos terminais que resolvem a query imediatamente. */
const TERMINAL_METHODS = new Set(['single', 'maybeSingle', 'csv', 'then']);

/**
 * Filtros cujo primeiro argumento é nome de coluna. `select`/`order` também,
 * mas o argumento vem em formato PostgREST (`'id, nome, empresa:fk(nome)'`,
 * `'criado_em.desc'`) e é conferido por `colunasDeSelect` / `colunasDeOrder`.
 */
const OPERADORES_DE_COLUNA = new Set([
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'like',
  'ilike',
  'is',
  'in',
  'contains',
  'containedBy',
  'overlaps',
  'textSearch',
  'match',
  'not',
]);

/** Colunas citadas num `select(...)`, ignorando alias (`nome:col`) e embed (`rel(col)`). */
export function colunasDeSelect(spec: string): string[] {
  const colunas: string[] = [];
  const semEmbed = spec.replace(/\([^()]*\)/g, ' ');
  for (const bruto of semEmbed.split(',')) {
    const semAlias = bruto.includes(':') ? bruto.slice(bruto.indexOf(':') + 1) : bruto;
    const nome = semAlias.trim().split(/\s+/)[0];
    if (!nome || nome === '*') continue;
    colunas.push(nome);
  }
  return colunas;
}

/** Colunas citadas num `order(...)` no formato `'a.desc, b.asc.nullsfirst'`. */
export function colunasDeOrder(spec: string): string[] {
  return spec
    .split(',')
    .map((item) => item.trim().split('.')[0])
    .filter((nome) => nome.length > 0 && nome !== '*')
    .map((nome) => (nome.includes(':') ? nome.slice(nome.lastIndexOf(':') + 1) : nome));
}

function exigirColunas(tabela: string, colunas: string[], chamada: string): void {
  const conhecidas = new Set(TABLE_COLUMNS[tabela]);
  const desconhecidas = colunas.filter((c) => !conhecidas.has(c));
  if (desconhecidas.length > 0) {
    throw new Error(
      `supabaseMock(strict): coluna desconhecida em ${chamada} — tabela "${tabela}" não tem ${desconhecidas
        .map((c) => `"${c}"`)
        .join(', ')}`
    );
  }
}

export interface ChainableQuery<T = unknown> extends PromiseLike<SupabaseMockResult<T>> {
  __calls: RecordedCall[];
  [key: string]: unknown;
}

/**
 * Cria um query builder encadeável que sempre resolve `result`.
 * Qualquer método desconhecido devolve o próprio builder (encadeamento infinito).
 *
 * Com `strictTable` (nome da tabela em `createSupabaseMock({ strict: true })`),
 * `select`, `order` e os filtros de coluna lançam quando citam coluna que não
 * existe no schema gerado — sem isso um erro de contrato com o banco passa
 * verde no teste.
 */
export function createQueryBuilder<T = unknown>(
  result: SupabaseMockResult<T> = { data: null, error: null, count: 0 },
  strictTable?: string
): ChainableQuery<T> {
  const calls: RecordedCall[] = [];

  const target: Record<string, unknown> = { __calls: calls };

  const proxy: ChainableQuery<T> = new Proxy(target, {
    get(obj, prop: string | symbol) {
      if (prop === '__calls') return calls;
      if (prop === 'then') {
        // Torna o builder aguardável: `await supabase.from('x').select('*')`
        return (resolve: (v: SupabaseMockResult<T>) => unknown, reject?: (e: unknown) => unknown) =>
          Promise.resolve(result).then(resolve, reject);
      }
      if (prop === 'catch') {
        return (reject: (e: unknown) => unknown) => Promise.resolve(result).catch(reject);
      }
      if (prop === 'finally') {
        return (fn: () => void) => Promise.resolve(result).finally(fn);
      }
      if (typeof prop === 'symbol') return (obj as Record<symbol, unknown>)[prop];

      return (...args: unknown[]) => {
        calls.push({ method: prop, args });
        if (strictTable && TABLE_COLUMNS[strictTable]) {
          if (prop === 'select' && typeof args[0] === 'string') {
            exigirColunas(strictTable, colunasDeSelect(args[0]), 'select');
          } else if (prop === 'order' && typeof args[0] === 'string') {
            exigirColunas(strictTable, colunasDeOrder(args[0]), 'order');
          } else if (OPERADORES_DE_COLUNA.has(prop) && typeof args[0] === 'string') {
            exigirColunas(
              strictTable,
              [args[0].includes(':') ? args[0].slice(args[0].lastIndexOf(':') + 1) : args[0]],
              prop
            );
          }
        }
        if (TERMINAL_METHODS.has(prop)) return Promise.resolve(result);
        return proxy;
      };
    },
  }) as unknown as ChainableQuery<T>;

  return proxy;
}

export interface SupabaseMockOptions {
  /** Resultado por tabela; use `*` como fallback global. */
  tables?: Record<string, SupabaseMockResult>;
  /** Resultado por RPC; use `*` como fallback global. */
  rpcs?: Record<string, SupabaseMockResult>;
  /** Usuário autenticado devolvido por `auth.getUser()` / `getSession()`. */
  user?: { id: string; email?: string } | null;
  /**
   * Recusa tabela que não existe em `TABLE_COLUMNS` e recusa coluna que não
   * existe na tabela (`select`, `order` e filtros `eq`/`in`/`gte`/...).
   *
   * Não é ligado no mock global de `src/setupTests.ts` de propósito: os
   * testes de componente montam mocks ad-hoc e citam tabelas fora do mapa
   * gerado. Ligar por arquivo em `createSupabaseMock({ strict: true })`,
   * começando pelos testes de serviço, que são os que montam query.
   *
   * Fail-open em tabela fora do mapa (schema novo, `types.ts` atrás = as 72
   * do baseline de types-drift): mesmo contrato de
   * `validateTablePayload` em `src/schemas/validate.ts`.
   *
   * O modo permissivo (padrão) continua existindo porque o encadeamento do
   * PostgREST muda de forma entre serviços e um mock rígido quebraria dezenas
   * de suítes por motivo que não é o bug que elas testam.
   */
  strict?: boolean;
}

const EMPTY: SupabaseMockResult = { data: null, error: null, count: 0 };

/**
 * Cria um mock completo do client Supabase (from / rpc / auth / storage /
 * functions / channel), seguro para uso global em `setupTests`.
 */
export function createSupabaseMock(options: SupabaseMockOptions = {}) {
  const { tables = {}, rpcs = {}, user = { id: 'test-user-id', email: 'test@example.com' }, strict = false } = options;

  const from = vi.fn((table: string) => {
    if (strict && !tables[table] && !TABLE_COLUMNS[table]) {
      throw new Error(`supabaseMock(strict): tabela desconhecida "${table}"`);
    }
    return createQueryBuilder(resolveTable(table), strict ? table : undefined);
  });

  const resolveTable = (table: string): SupabaseMockResult => tables[table] ?? tables['*'] ?? EMPTY;

  const resolveRpc = (fn: string): SupabaseMockResult => rpcs[fn] ?? rpcs['*'] ?? EMPTY;

  const session = user ? { access_token: 'test-token', refresh_token: 'test-refresh', user } : null;

  return {
    from,
    rpc: vi.fn((fn: string) => createQueryBuilder(resolveRpc(fn))),
    auth: {
      getUser: vi.fn(async () => ({ data: { user }, error: null })),
      getSession: vi.fn(async () => ({ data: { session }, error: null })),
      signInWithPassword: vi.fn(async () => ({ data: { session, user }, error: null })),
      signInWithOAuth: vi.fn(async () => ({ data: { url: 'https://example.test' }, error: null })),
      signOut: vi.fn(async () => ({ error: null })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
      refreshSession: vi.fn(async () => ({ data: { session, user }, error: null })),
    },
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(async () => ({ data: { path: 'mock/path' }, error: null })),
        download: vi.fn(async () => ({ data: new Blob(['mock']), error: null })),
        remove: vi.fn(async () => ({ data: [], error: null })),
        list: vi.fn(async () => ({ data: [], error: null })),
        createSignedUrl: vi.fn(async () => ({
          data: { signedUrl: 'https://example.test/signed' },
          error: null,
        })),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'https://example.test/public' } })),
      })),
    },
    functions: {
      invoke: vi.fn(async () => ({ data: null, error: null })),
    },
    channel: vi.fn(() => {
      const ch = {
        on: vi.fn(() => ch),
        subscribe: vi.fn(() => ch),
        unsubscribe: vi.fn(async () => 'ok'),
        send: vi.fn(async () => 'ok'),
      };
      return ch;
    }),
    removeChannel: vi.fn(async () => 'ok'),
    getChannels: vi.fn(() => []),
  };
}

export type SupabaseMock = ReturnType<typeof createSupabaseMock>;
