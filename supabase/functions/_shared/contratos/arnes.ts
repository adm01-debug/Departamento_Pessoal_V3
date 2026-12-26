/**
 * Arnês dos testes de contrato: sobe o handler REAL de cada Edge Function, sem
 * rede e sem banco.
 *
 * A maioria das funções chama `serve()`/`Deno.serve()` no topo do arquivo, então
 * importar abriria uma porta. Aqui o servidor é trocado por um capturador antes
 * do import, e o `fetch` global vira um Supabase de mentira que autentica,
 * autoriza e devolve tabelas vazias. O que roda de verdade é a ordem de guardas e
 * a validação do endpoint, que é o contrato.
 *
 * Uso exclusivo de teste: nenhum `index.ts` importa este arquivo.
 */
type Handler = (req: Request) => Response | Promise<Response>;

export const SUPABASE_URL_FALSO = 'https://contrato-teste.supabase.co';
export const ORIGEM = 'https://departamento-pessoal-v3.vercel.app';

const AMBIENTE: Record<string, string> = {
  SUPABASE_URL: SUPABASE_URL_FALSO,
  SUPABASE_ANON_KEY: 'anon-de-teste',
  SUPABASE_SERVICE_ROLE_KEY: 'service-de-teste',
};

const b64url = (v: unknown) =>
  btoa(JSON.stringify(v)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** JWT sem valor criptográfico: só o Supabase de mentira o aceita. */
export function tokenDeTeste(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${b64url({ alg: 'none' })}.${b64url({ sub: userId, aal: 'aal2', role: 'authenticated', exp })}.x`;
}

function usuarioDoToken(req: Request): string {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  try {
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(p.padEnd(p.length + ((4 - (p.length % 4)) % 4), '='))).sub;
  } catch {
    return crypto.randomUUID();
  }
}

export type TabelasFalsas = Record<string, unknown[]>;

function supabaseFalso(tabelas: TabelasFalsas) {
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

  return async (entrada: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req = new Request(entrada, init);
    const url = new URL(req.url);
    // Nada sai da máquina: destino externo recebe 503 e o handler lida com isso.
    if (url.origin !== SUPABASE_URL_FALSO) return json({ error: 'rede desligada no teste' }, 503);

    if (url.pathname === '/auth/v1/user') {
      const id = usuarioDoToken(req);
      return json({ id, aud: 'authenticated', role: 'authenticated', email: 'contrato@teste.local' });
    }
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const nome = url.pathname.slice('/rest/v1/rpc/'.length);
      const args = await req.json().catch(() => ({}));
      const reset = Math.floor(Date.now() / 1000) + 60;
      if (nome === 'edge_rate_limit_check') {
        return json({ allowed: true, current: 1, limit: args.p_limit, remaining: args.p_limit - 1, reset });
      }
      return json(true);
    }
    if (url.pathname.startsWith('/rest/v1/')) {
      const linhas = req.method === 'GET' ? tabelas[url.pathname.slice('/rest/v1/'.length)] ?? [] : [];
      if (req.headers.get('Accept')?.includes('vnd.pgrst.object')) {
        return linhas.length
          ? json(linhas[0])
          : json({ code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows', hint: null }, 406);
      }
      return json(linhas);
    }
    return json({ error: 'nao implementado no teste' }, 400);
  };
}

/** Escuta falsa para o `serve()` do std, que usa `Deno.listen` + `Deno.serveHttp`. */
function escutaFalsa(capturar: (h: Handler) => void) {
  const fila: Array<(conn: unknown) => void> = [];
  const pendentes: unknown[] = [];
  const addr = { transport: 'tcp', hostname: '127.0.0.1', port: 0 };
  capturar((request) =>
    new Promise<Response>((resolve) => {
      const conn = { localAddr: addr, remoteAddr: addr, evento: { request, respondWith: resolve } };
      const espera = fila.shift();
      if (espera) espera(conn);
      else pendentes.push(conn);
    })
  );
  return {
    addr,
    accept: () =>
      new Promise((resolve) => {
        const conn = pendentes.shift();
        if (conn) resolve(conn);
        else fila.push(resolve);
      }),
    close: () => {},
  };
}

function conexaoFalsa(conn: { evento: unknown }) {
  let entregue = false;
  return {
    nextRequest: () => {
      if (entregue) return Promise.resolve(null);
      entregue = true;
      return Promise.resolve(conn.evento);
    },
    close: () => {},
  };
}

export interface Arnes {
  carregar(funcao: string): Promise<Handler>;
  restaurar(): void;
}

export function montarArnes(tabelas: TabelasFalsas, env: Record<string, string>): Arnes {
  const novoEnv = { ...AMBIENTE, ...env };
  const envAnterior = new Map(Object.keys(novoEnv).map((k) => [k, Deno.env.get(k)]));
  for (const [k, v] of Object.entries(novoEnv)) Deno.env.set(k, v);

  const fetchReal = globalThis.fetch;
  globalThis.fetch = supabaseFalso(tabelas) as typeof fetch;

  // deno-lint-ignore no-explicit-any
  const deno = Deno as any;
  const originais = { serve: deno.serve, listen: deno.listen, serveHttp: deno.serveHttp, resolveDns: deno.resolveDns };
  const trocar = (nome: string, valor: unknown) =>
    Object.defineProperty(deno, nome, { value: valor, configurable: true, writable: true });

  let capturado: Handler | null = null;
  const capturar = (h: Handler) => { capturado = h; };
  trocar('serve', (...args: unknown[]) => {
    capturar(args.find((a) => typeof a === 'function') as Handler);
    return { finished: Promise.resolve(), shutdown: () => Promise.resolve() };
  });
  trocar('listen', () => escutaFalsa(capturar));
  trocar('serveHttp', conexaoFalsa);
  trocar('resolveDns', () => Promise.reject(new Error('rede desligada no teste')));

  return {
    async carregar(funcao) {
      capturado = null;
      const modulo = await import(new URL(`../../${funcao}/index.ts`, import.meta.url).href);
      const handler = capturado ?? modulo.handler;
      if (typeof handler !== 'function') throw new Error(`${funcao}: handler não encontrado`);
      return handler;
    },
    restaurar() {
      globalThis.fetch = fetchReal;
      for (const [nome, valor] of Object.entries(originais)) trocar(nome, valor);
      for (const [k, v] of envAnterior) {
        if (v === undefined) Deno.env.delete(k);
        else Deno.env.set(k, v);
      }
    },
  };
}
