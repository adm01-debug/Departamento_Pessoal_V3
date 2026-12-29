import React from 'react';
import ReactDOM from 'react-dom/client';
import { version as versaoReactDom } from 'react-dom';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { QueryProvider, ThemeProvider, ToastProvider } from '@/providers';
import { AuthProvider, NotificationProvider, EmpresaProvider } from '@/contexts';
import { ErrorBoundary } from '@/errors';
import { loggerService } from '@/services/loggerService';
import { instalarFaixasTributarias } from '@/services/faixasTributariasService';
import { MotionConfig } from 'framer-motion';
import { MOTION_REDUCED_MODE, sincronizarModoMovimentoDocumento } from '@/lib/motionMode';
import App from './App';
import './index.css';

// Sentry entra por `import()`: o SDK (core + browser + replay + feedback +
// conventions) é ~1,7 MB de fonte e estava no caminho crítico do primeiro
// paint — sozinho era 85 KB do chunk de entrada acima do teto do orçamento.
// O erro de boot continua coberto: quem executa ANTES deste import falha
// dentro do `main.tsx`, que o relatório do GitHub Actions/vite já registra.
if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
  void Promise.all([import('@sentry/react'), import('@/lib/sentryPrivacidade')])
    .then(
      ([
        Sentry,
        { criarTetoPorSessao, mascararTexto, mascararValor, semQueryString, semTextoDeTela, cortarObjetoCopiado },
      ]) => {
        const cabeNoTetoDaSessao = criarTetoPorSessao();
        Sentry.init({
          dsn: import.meta.env.VITE_SENTRY_DSN,
          // P3-053: release tracking + source maps upload
          release: import.meta.env.VITE_SENTRY_RELEASE ?? 'dp-v2@unknown',
          environment: import.meta.env.MODE,
          // Decisão do dono (25/12/2026): Sentry online, organização `promobrindes`,
          // dados na Europa, e NENHUMA informação de pessoa sai do sistema. As telas
          // deste produto mostram CPF, salário e dados bancários, então não há
          // gravação de tela: a integração de replay não é carregada e as taxas
          // ficam em 0 por garantia.
          //
          // Medição de desempenho desligada: os spans levam o caminho de cada
          // chamada, e aqui o caminho pode trazer nome de arquivo de colaborador
          // (holerite, atestado). `tracesSampleRate` fica no código porque é o
          // marcador que scripts/healthcheck.sh procura no bundle publicado.
          integrations: [],
          tracesSampleRate: 0,
          replaysSessionSampleRate: 0,
          replaysOnErrorSampleRate: 0,
          // GUARD: a partir do SDK 11 a coleta vem LIGADA por padrão (IP do usuário,
          // cookies, cabeçalhos, corpo e query string das requisições). Aqui cada
          // categoria é desligada às claras. Não remover.
          dataCollection: {
            userInfo: false,
            cookies: false,
            // Só o navegador e o sistema de quem teve o erro (ajuda a reproduzir).
            httpHeaders: { allow: ['user-agent'] },
            httpBodies: [],
            urlQueryParams: false,
            graphQL: { document: false, variables: false },
            genAI: { inputs: false, outputs: false },
            mcp: { inputs: false, outputs: false },
            databaseQueryData: false,
            queues: false,
            stackFrameVariables: false,
          },
          // O que foi escrito no console pode trazer nome ou documento de
          // colaborador: essa trilha não sai. As demais passam pela máscara.
          beforeBreadcrumb(breadcrumb) {
            if (breadcrumb.category === 'console') return null;
            if (typeof breadcrumb.message === 'string') {
              // No clique, o SDK leva `aria-label`/`title`/`alt`, que têm nome de pessoa.
              const texto = breadcrumb.category?.startsWith('ui.')
                ? semTextoDeTela(breadcrumb.message)
                : breadcrumb.message;
              breadcrumb.message = mascararTexto(texto);
            }
            if (breadcrumb.data) {
              breadcrumb.data = mascararValor(breadcrumb.data) as typeof breadcrumb.data;
              // O filtro das chamadas ao banco e a busca das telas vão na query
              // (`?nome=ilike.*maria*`): o trecho inteiro sai.
              for (const chave of ['url', 'to', 'from']) {
                const valor = breadcrumb.data[chave];
                if (typeof valor === 'string') breadcrumb.data[chave] = semQueryString(valor);
              }
            }
            return breadcrumb;
          },
          // P3-053: beforeSend — filtra erros de bots e browsers de teste antes do capture
          beforeSend(event) {
            if (event.extra) event.extra = cortarObjetoCopiado(event.extra);
            if (event.transaction) event.transaction = mascararTexto(event.transaction);
            // Erros de bots, scrapers e browsers headless que enviam eventos falsos
            if (typeof navigator !== 'undefined' && navigator.userAgent === '') return null;
            // Erros conhecidos de extensões/chrome-devtools (ruído)
            const chromeExtPatterns = [
              'chrome-extension://',
              'moz-extension://',
              'safari-extension://',
              'webkit-masked-url',
            ];
            const reqUrl = event.request?.url ?? '';
            if (event.request?.url) event.request.url = mascararTexto(semQueryString(event.request.url));
            if (event.request?.query_string) delete event.request.query_string;
            // O endereço de origem pode levar busca ou código na query.
            delete event.request?.headers?.Referer;
            if (chromeExtPatterns.some((p: string) => reqUrl.includes(p))) return null;
            // Eventos sem exception values (podem ser eventos de rede ou custom)
            if (!event.exception?.values?.length) {
              if (typeof event.message === 'string') event.message = mascararTexto(event.message);
              if (event.extra) event.extra = mascararValor(event.extra) as typeof event.extra;
              // Mensagem solta também conta no teto.
              return cabeNoTetoDaSessao(`|${event.message ?? ''}`.slice(0, 300)) ? event : null;
            }
            // Erros de extensões Chrome/Firefox/Safari: filtra via frames
            // Exception.stack não existe no tipo — o caminho correto é stacktrace.frames
            const firstExc = event.exception.values[0];
            const extFrames = firstExc?.stacktrace?.frames?.filter(
              (f) =>
                f?.filename?.includes('extensions/') ||
                f?.filename?.includes('chrome-extension') ||
                f?.filename?.includes('moz-extension')
            );
            if (extFrames?.length) return null;
            // Máscara de e-mail, CPF, telefone e token em todo texto livre.
            if (typeof event.message === 'string') event.message = mascararTexto(event.message);
            for (const exc of event.exception.values) {
              if (typeof exc.value === 'string') exc.value = mascararTexto(exc.value);
              if (exc.mechanism?.data) {
                exc.mechanism.data = mascararValor(exc.mechanism.data) as typeof exc.mechanism.data;
              }
            }
            if (event.extra) event.extra = mascararValor(event.extra) as typeof event.extra;
            if (event.contexts) {
              event.contexts = mascararValor(event.contexts) as typeof event.contexts;
            }
            if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id };
            // Teto por carregamento de página: o plano gratuito aceita 5.000 erros
            // por mês somando todos os sistemas e não tem limite de taxa por projeto.
            const assinatura = `${firstExc?.type ?? ''}|${firstExc?.value ?? ''}`.slice(0, 300);
            return cabeNoTetoDaSessao(assinatura) ? event : null;
          },
          // Erro que nasce em extensão do navegador não é defeito nosso.
          denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari(-web)?-extension:\/\//],
          // Tags globais para filtragem no dashboard Sentry
          initialScope: {
            tags: {
              component: 'frontend',
              app: 'departamento-pessoal-v2',
              tenant_isolation: 'enforced',
            },
          },
          // Filtra erros esperados de bots/scanners
          ignoreErrors: [
            'ResizeObserver loop limit exceeded',
            'NetworkError when attempting to fetch resource',
            'Failed to fetch',
            'No unique DOM nodes matched',
            'net::ERR_NAME_NOT_RESOLVED',
            'net::ERR_INTERNET_DISCONNECTED',
          ],
        });
      }
    )
    .catch(() => {
      // Observabilidade indisponível não pode impedir o app de abrir.
    });
}

// console.error e console.warn ficam em produção (P3-053): o loggerService grava avisos/erros
// estruturados por eles e o vite.config só remove log/debug/info/trace do bundle.
if (import.meta.env.PROD) {
  const noop = () => {};
  console.log = noop;
  console.debug = noop;
  console.info = noop;
  console.table = noop;
  console.trace = noop;
}

// Clickjacking defense-in-depth: break out of foreign frames
const isInIframe = (() => {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
})();

/**
 * Hosts confiáveis onde o app PODE ser embutido em iframe:
 * - Preview/editor Lovable (id-preview--*, *.lovable.app, *.lovable.dev,
 *   *.lovableproject.com, *.sandbox.lovable.dev)
 * - Desenvolvimento local (localhost / 127.0.0.1 / IPs de rede local)
 *
 * IMPORTANTE: manter permissivo. Um falso-negativo aqui apaga o <body>
 * inteiro e resulta em TELA BRANCA no preview.
 */
const TRUSTED_FRAME_HOST_RE =
  /(^|\.)(lovable\.app|lovable\.dev|lovableproject\.com)$|^localhost$|^127\.0\.0\.1$|^\[?::1\]?$|^\d+\.\d+\.\d+\.\d+$/i;

const isPreviewHost =
  TRUSTED_FRAME_HOST_RE.test(window.location.hostname) || window.location.hostname.includes('id-preview--');

// Recuperação de chunk após deploy: o index.html ainda em cache no navegador
// referencia hashes de chunk que não existem mais no servidor. O helper de
// preload do Vite (usado nos import() lazy das rotas) emite este evento; sem
// tratá-lo, a Promise rejeitada fica presa e o usuário vê tela de erro cujo
// botão "Tentar novamente" não funciona (React.lazy memoiza a rejeição). Um
// reload busca o index.html atual e resolve. O guard em sessionStorage — a
// mesma chave usada pelo RouteErrorBoundary — evita loop se a causa for outra.
window.addEventListener('vite:preloadError', () => {
  try {
    const chave = 'chunk-reload-attempted';
    if (sessionStorage.getItem(chave)) return;
    sessionStorage.setItem(chave, '1');
    window.location.reload();
  } catch {
    // sessionStorage indisponível: sem garantia de "uma vez só", não recarrega.
  }
});

// Clickjacking defense-in-depth: só quebra o frame em produção e apenas
// quando o host NÃO é confiável. Nunca apaga o body (evita tela branca).
if (isInIframe && !isPreviewHost && import.meta.env.PROD) {
  try {
    if (window.top) window.top.location.href = window.self.location.href;
  } catch {
    /* cross-origin: navegação bloqueada pelo browser, nada a fazer */
  }
}

// CSP violation monitoring — detect and report policy breaches client-side
if (import.meta.env.PROD) {
  document.addEventListener('securitypolicyviolation', (e) => {
    const payload = {
      directive: e.violatedDirective,
      blocked: e.blockedURI,
      source: e.sourceFile ? `${e.sourceFile}:${e.lineNumber}` : undefined,
    };
    // O SDK é carregado sob demanda: se ainda não chegou, a violação vai para
    // o console (capturado pelo loggerService) em vez de sumir.
    void import('@sentry/react')
      .then((Sentry) =>
        Sentry.captureMessage(`CSP violation: ${e.violatedDirective}`, { level: 'warning', extra: payload })
      )
      .catch(() => {});
  });
}

// PWA Service Worker Registration — produção apenas. Um SW ativo em dev
// intercepta as próprias requisições de módulo do Vite: o fetch do
// `sw-custom.js` reconstrói a Response lendo o stream e recriando os headers,
// o que não preserva content-encoding/length de forma confiável para conteúdo
// arbitrário. Resultado: "Failed to fetch dynamically imported module" só no
// navegador (nunca via curl, que não passa pelo SW).
if (import.meta.env.PROD && !isInIframe && !isPreviewHost && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw-custom.js')
      .then((reg) => {
        if (import.meta.env.DEV) loggerService.info('Service Worker registrado', { scope: reg.scope });
      })
      .catch((err) =>
        loggerService.error(
          'Falha ao registrar Service Worker',
          {},
          err instanceof Error ? err : new Error(String(err))
        )
      );
  });
}

// Env-var guard fail-fast: se VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
// não vieram no build, o client.ts cai em fallback embutido — nesse caso
// mostramos um banner bloqueante ao invés de deixar o app rodar contra config
// silenciosamente incorreta.
(() => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) return;
  const banner = document.createElement('div');
  banner.setAttribute('role', 'alert');
  banner.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;' +
    'justify-content:center;background:rgba(220,38,38,0.95);color:#fff;' +
    'font-family:system-ui,sans-serif;padding:2rem;text-align:center;';
  banner.innerHTML =
    '<div style="max-width:640px;">' +
    '<h1 style="font-size:1.5rem;font-weight:800;margin-bottom:.5rem;">Configuração inválida</h1>' +
    '<p style="margin-bottom:1rem;">As variáveis <code>VITE_SUPABASE_URL</code> e/ou ' +
    '<code>VITE_SUPABASE_PUBLISHABLE_KEY</code> não foram encontradas no build. ' +
    'O app não pode iniciar em segurança. Restaure o <code>.env</code> e recompile.</p>' +
    '<small>ref: <code>src/integrations/supabase/client.ts</code></small></div>';
  document.body.appendChild(banner);
  throw new Error('[BOOT] Variáveis Supabase ausentes — inicialização abortada.');
})();

// Detector de React duplicado (dev-only): explica "Cannot read properties of
// null (reading 'useState')" quando duas cópias de React convivem na aba —
// típico de HMR com cache do Vite re-otimizado. O módulo existia pronto e
// testado, mas ninguém o instalava, então nunca rodava. `import()` mantém os
// 417 linhas fora do bundle de produção e fora do orçamento de entrada.
if (import.meta.env.DEV) {
  void import('./lib/detectorReactDuplicado')
    .then(({ instalarDetectorReactDuplicado }) =>
      instalarDetectorReactDuplicado({
        modulo: React,
        versaoReact: React.version ?? null,
        versaoReactDom: versaoReactDom ?? null,
      })
    )
    .catch(() => {
      /* guarda de diagnóstico: falhar aqui não pode impedir o app de abrir */
    });
}

// Faixas de INSS/IRRF publicadas pelo RH (faixas_inss/faixas_irrf) alimentam o
// cálculo em vez das constantes compiladas. O serviço existia sem chamador:
// um exercício novo entrava no banco e a folha continuava no ano do build.
instalarFaixasTributarias();
// E131: a preferencia de movimento reduzido vale para o app inteiro.
sincronizarModoMovimentoDocumento();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <QueryProvider>
          <BrowserRouter>
            <ThemeProvider>
              <MotionConfig reducedMotion={MOTION_REDUCED_MODE}>
                <ToastProvider>
                  <AuthProvider>
                    <NotificationProvider>
                      <EmpresaProvider>
                        <App />
                      </EmpresaProvider>
                    </NotificationProvider>
                  </AuthProvider>
                </ToastProvider>
              </MotionConfig>
            </ThemeProvider>
          </BrowserRouter>
        </QueryProvider>
      </HelmetProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
