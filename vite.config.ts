import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { createRequire } from 'node:module';
import { imagetools } from 'vite-imagetools';
import { sentryVitePlugin } from '@sentry/vite-plugin';

// VITE_REACT_COMPILER=1 exige `oxc-transform-react`, que é peer OPCIONAL do
// @vitejs/plugin-react e não está nas dependências: falha cedo e com mensagem clara.
function reactCompilerAtivo(): boolean {
  if (process.env.VITE_REACT_COMPILER !== '1') return false;
  try {
    createRequire(import.meta.url).resolve('oxc-transform-react');
  } catch {
    throw new Error('VITE_REACT_COMPILER=1 exige o pacote oxc-transform-react: npm i -D oxc-transform-react');
  }
  return true;
}

export default defineConfig(({ mode }) => {
  // O proxy de functions segue o projeto Supabase configurado — sem isso, um
  // dev apontando VITE_SUPABASE_URL para staging teria as invocations enviadas
  // ao projeto canônico (Devin Review #293).
  const env = loadEnv(mode, process.cwd(), '');
  const functionsProxyTarget = env.VITE_SUPABASE_URL || 'https://frjbfeamybqsejlvmqbl.supabase.co';
  const functionsProxyOrigin = env.VITE_PROXY_FUNCTIONS_ORIGIN || 'https://departamento-pessoal-v3.vercel.app';
  return {
    // PREVIA E003 (nao versionado): devtools fora do pre-bundle do otimizador.
    optimizeDeps: { exclude: ['@tanstack/react-query-devtools'], noDiscovery: true, include: [] },
    server: {
      host: '::',
      // E2E usa uma porta dedicada para nunca reaproveitar acidentalmente outro
      // serviço local. `strictPort` transforma conflito em falha explícita.
      port: Number(process.env.VITE_DEV_PORT ?? 4173),
      strictPort: true,
      proxy: {
        // Dev local: encaminha chamadas de edge functions para o Supabase remoto.
        // O gate estrito rejeita Origin localhost. O proxy reescreve
        // Origin/Referer para o deployment Vercel canônico da allowlist (somente
        // dev/E2E); isso testa a mesma política usada em produção sem liberar
        // localhost na Edge Function publicada.
        '/functions/v1': {
          target: functionsProxyTarget,
          changeOrigin: true,
          secure: true,
          configure(proxy) {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('origin', functionsProxyOrigin);
              proxyReq.setHeader('referer', `${functionsProxyOrigin}/`);
            });
          },
        },
      },
    },
    plugins: [
      // CSP do <meta> em index.html protege o build de produção em hosts sem
      // headers (Vercel/Netlify já os enviam). Em dev ela bloquearia o preamble
      // inline do react-refresh e quebraria o HMR — removemos só em `vite dev`.
      {
        name: 'strip-csp-meta-in-dev',
        apply: 'serve' as const,
        transformIndexHtml: (html: string) => html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, ''),
      },
      // W91a: injeta <meta name="build-sha"> no HTML publicado para o
      // healthcheck comparar o deploy em produção com o commit esperado.
      // Prioridade: VITE_GIT_SHA (setado explicitamente, ex. deploy.yml) →
      // VERCEL_GIT_COMMIT_SHA (system env var da Vercel, auto-exposta se o
      // projeto tiver "Automatically expose System Environment Variables"
      // ligado) → GITHUB_SHA (fallback para builds feitos em CI puro, sem
      // Vercel). Se nenhuma estiver presente (ex. build local), a tag não é
      // emitida — scripts/healthcheck.sh já trata a ausência como aviso, nunca
      // como falha.
      {
        name: 'inject-build-sha-meta',
        transformIndexHtml(html: string) {
          const sha = process.env.VITE_GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '';
          if (!sha) return html;
          const tag = `    <meta name="build-sha" content="${sha}" />\n`;
          return html.includes('</head>') ? html.replace('</head>', `${tag}  </head>`) : html + tag;
        },
      },
      // P1-022: React Compiler — compila automaticamente components/hooks com
      // dependências estáveis (elimina useMemo/useCallback redundantes).
      // @vitejs/plugin-react v6 removeu a opção `babel` (era ignorada em
      // silêncio); agora é `compiler`, que exige `oxc-transform-react`.
      // Experimental, desligado por padrão — ativar com:
      //   VITE_REACT_COMPILER=1 npm run build
      react({
        compiler: reactCompilerAtivo(),
      }),
      imagetools(),
      // P3-053: source maps upload automático para Sentry em builds de prod
      mode === 'production' &&
        Boolean(process.env.VITE_SENTRY_DSN) &&
        sentryVitePlugin({
          org: process.env.VITE_SENTRY_ORG ?? 'dp-team',
          project: process.env.VITE_SENTRY_PROJECT ?? 'departamento-pessoal-v2',
          authToken: process.env.SENTRY_AUTH_TOKEN,
          // GUARD: `build.sourcemap` liga os mapas quando há DSN. Sem esta linha
          // eles ficam em dist/ e são publicados junto com o site — inclusive
          // quando o envio ao Sentry não roda (build sem SENTRY_AUTH_TOKEN).
          // Com `delete: true` o plugin nunca grava os mapas na saída.
          sourcemaps: { delete: true },
          // Associação de commits e registro de deploy no Sentry (intenção original, que
          // estava no nível errado e era ignorada pelo plugin v5). Opt-in: com
          // SENTRY_RELEASE_TRACKING=1 o build cria release/deploy no Sentry e, por padrão,
          // FALHA se o Sentry falhar — validar num deploy de preview antes de ligar.
          // (A chave original `telemetries: 'debug'` não existe no plugin; a opção
          // válida é `telemetry: boolean` — mantido o padrão.)
          ...(process.env.SENTRY_RELEASE_TRACKING === '1'
            ? { release: { setCommits: { auto: true }, deploy: { env: mode } } }
            : {}),
        }),
      // Service worker único: public/sw-custom.js (allowlist E-037, fail-closed).
      // O vite-plugin-pwa gerava um segundo SW (workbox sw.js) + registerSW.js —
      // os dois disputavam o escopo '/' e o sw-custom vencia sempre, então o
      // workbox nunca ativava (REDUNDANT) e seu cache de imagens era código
      // morto. Plugin removido: um SW só, registrado por main.tsx.
    ].filter(Boolean),
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
      dedupe: ['react', 'react-dom', 'react/jsx-runtime'],
    },
    optimizeDeps: {
      // force: true foi removido — forçar re-otimização a cada dev start prejudica a DX
    },
    plugins: [],
    build: {
      // P3-053: source maps para Sentry — upload via @sentry/vite-plugin em CI
      sourcemap: !!process.env.VITE_SENTRY_DSN,
      // P2-038: minificação oxc (padrão do Vite 8). ATENÇÃO: a forma de objeto
      // `minify: { type: 'oxc', compress: { dropConsole: [...] } }` não existe
      // no Vite 8 — ele só aceita boolean | 'oxc' | 'terser' | 'esbuild' e, com
      // um objeto, caía em `output.minify = false`: o bundle de produção saía
      // SEM minificação (1,7 MB / 45 mil linhas no maior chunk, medido 12/11).
      // console.log/debug/info/trace saem via `manualPureFunctions` (chamada
      // pura sem uso é removida no tree-shaking). console.error/warn são
      // MANTIDOS para integração com Sentry (P3-053). Obs.: o `dropConsole`
      // do oxc é só boolean e removeria também error/warn.
      minify: 'oxc',
      rollupOptions: {
        treeshake: {
          manualPureFunctions: ['console.log', 'console.debug', 'console.info', 'console.trace'],
        },
        output: {
          // O React fica num grupo de prioridade maior: cada grupo puxa junto as
          // dependências dos seus módulos, e o `recharts` levava o React para o
          // `vendor-charts`, obrigando o login a baixar os gráficos.
          codeSplitting: {
            groups: [
              // Shell autenticado (sidebar/header). Sem grupo próprio, os módulos que
              // o layout e as páginas usam em comum (useEmpresas, dropdown-menu,
              // tooltip, retry) saem do chunk de entrada e viram vários chunks
              // pequenos, cada um contado como 1 KB inteiro pelo orçamento.
              // Calendário do Design System. Todo `Input` do app é o `DateInput`
              // (`src/components/ui/input.tsx`), então `react-day-picker` e o
              // `date-fns` inteiro (98 + 79 módulos) entram em qualquer página.
              // Sem grupo próprio eles escorriam para o chunk `layout` pelo
              // caminho MainLayout → Input: 1182 KB no CI de 29/12 (limite 908).
              // Animações compartilhadas. O `layout` puxa `framer-motion` pelo
              // `PageTransition` e o `motion-dom` inteiro escorre junto (186 +
              // 55 + 23 módulos, medido 29/12). Com os dois fora, o shell cabe
              // no limite de 908 KB por chunk.
              // Ícones, cliente Supabase e primitivos Radix são código do shell
              // (sidebar, header, AuthContext, contexts). No `layout` eles
              // pesavam 105 + 40 + 36 módulos e estouravam os 908 KB.
              {
                name: 'vendor-icons',
                test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                priority: 2,
              },
              {
                name: 'vendor-supabase',
                test: /[\\/]node_modules[\\/]@supabase[\\/]/,
                priority: 2,
              },
              {
                name: 'vendor-ui',
                test: /[\\/]node_modules[\\/]@radix-ui[\\/]/,
                priority: 2,
              },
              {
                name: 'vendor-motion',
                test: /[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/,
                priority: 2,
              },
              {
                name: 'vendor-date',
                test: /[\\/]node_modules[\\/](react-day-picker|date-fns|@date-fns)[\\/]/,
                priority: 2,
              },
              {
                name: 'layout',
                test: /[\\/]src[\\/]components[\\/]layout[\\/]/,
                priority: 2,
              },
              // Fica ACIMA do `layout`: no Linux o rolldown colava o exceljs dentro do
              // chunk do shell e o maior chunk ia a 1191 KB (medido 29/12).
              {
                name: 'excelDownload',
                test: /[\\/]node_modules[\\/]exceljs[\\/]/,
                priority: 3,
              },
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
                priority: 1,
              },
              {
                name(id: string) {
                  if (!id.includes('node_modules')) return undefined;
                  if (/[\\/]node_modules[\\/]@radix-ui[\\/]/.test(id)) return 'vendor-ui';
                  if (/[\\/]node_modules[\\/]@tanstack[\\/]/.test(id)) return 'vendor-query';
                  if (/[\\/]node_modules[\\/]recharts[\\/]/.test(id)) return 'vendor-charts';
                  if (/[\\/]node_modules[\\/]@supabase[\\/]/.test(id)) return 'vendor-supabase';
                  if (/[\\/]node_modules[\\/]framer-motion[\\/]/.test(id)) return 'vendor-motion';
                  // Sentry (core + browser + replay + feedback + conventions) é ~1,7 MB
                  // de fonte e cai inteiro no chunk de entrada quando fica no default.
                  // Ele não precisa estar no caminho crítico do primeiro paint: entra
                  // em chunk próprio, carregado por `import()` em `main.tsx`.
                  if (/[\\/]node_modules[\\/]@sentry[\\/]/.test(id)) return 'vendor-sentry';
                  if (/[\\/]node_modules[\\/](react-hook-form|@hookform[\\/]resolvers|zod)[\\/]/.test(id))
                    return 'vendor-forms';
                  // exceljs fica em chunk PRÓPRIO (só carrega no export/template). Deixá-lo
                  // no default o cola no chunk `index` (entry) e o Vite ainda duplica um
                  // chunk `excelDownload` para quebrar o ciclo index ↔ exceljs (medido
                  // 04/12: index 986 KB + excelDownload 929 KB).
                  // O chunk manual precisa ter o MESMO nome do chunk que o import()
                  // dinâmico já gera (`excelDownload`): com nomes diferentes o
                  // rolldown emite os dois (905 KB + 908 KB, medido 05/12) e o
                  // exceljs inteiro pesa duas vezes no total do bundle.
                  if (/[\\/]node_modules[\\/]exceljs[\\/]/.test(id)) return 'excelDownload';
                  // jspdf, jspdf-autotable, xlsx são carregados sob demanda via import dinâmico
                  return undefined;
                },
              },
            ],
          },
        },
      },
    },
  };
});
