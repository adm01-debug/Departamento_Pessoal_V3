import React, { Component, type ReactNode } from 'react';
import { RefreshCw, Home, ShieldAlert, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { loggerService } from '@/services/loggerService';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

// React.lazy() memoiza a Promise REJEITADA do import() que falhou. Resetar o
// state do error boundary (o botao "Tentar novamente") NAO refaz o fetch: ele
// relanca a mesma rejeicao em cache, e a tela de erro volta na hora. Esse erro
// e tipicamente transitorio — um deploy novo trocou o hash dos chunks enquanto
// a aba ainda tinha o index.html antigo. A unica recuperacao real e um reload
// completo do documento.
const CHUNK_LOAD_ERROR_RE =
  /fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i;
const CHUNK_RELOAD_KEY = 'chunk-reload-attempted';

function isChunkLoadError(error: Error | null): boolean {
  return !!error?.message && CHUNK_LOAD_ERROR_RE.test(error.message);
}

/**
 * Libera o guard de reload depois que uma rota lazy monta com sucesso, para que
 * uma falha de chunk futura (em outra rota, depois de outro deploy) ainda possa
 * se recuperar sozinha. Chamado pelo `LazyPage` em `App.tsx`.
 */
// O guard mora junto da regex e da chave que o boundary usa: separar em outro
// arquivo duplicaria a definicao de "erro de chunk" em dois lugares.
// eslint-disable-next-line react-refresh/only-export-components
export function clearChunkReloadGuard() {
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // sessionStorage indisponivel (aba privada, storage bloqueado): sem guard,
    // o pior caso e nao auto-recuperar — nunca um loop.
  }
}

export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    loggerService.fatal(
      'Route rendering error',
      {
        componentStack: info.componentStack,
        location: window.location.pathname,
      },
      error
    );

    // Auto-recupera UMA vez por aba: evita mostrar tela de erro para o que
    // costuma ser um deploy novo trocando o hash dos chunks. Se o reload nao
    // resolver, o guard impede o loop e cai na tela de erro normal.
    if (isChunkLoadError(error)) {
      try {
        if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
          window.location.reload();
        }
      } catch {
        // Sem sessionStorage nao ha como garantir "uma vez so": nao recarrega.
      }
    }
  }

  handleRetry = () => {
    if (isChunkLoadError(this.state.error)) {
      // Resetar o state nao refaz o import() (ver comentario acima): o botao
      // precisa recarregar de verdade, senao nao faz nada.
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null });
  };

  handleGoHome = () => {
    window.location.href = '/dashboard';
  };

  handleReport = async () => {
    try {
      // E046: o relatório vai pelo loggerService (mesmo caminho do erro capturado em
      // componentDidCatch — banco + Sentry). `log` é o que rejeita quando não gravou.
      const erro = this.state.error;
      await loggerService.log(
        'error',
        `Relatório manual de erro na tela: ${erro?.message ?? 'erro desconhecido'}`,
        { origem: 'RouteErrorBoundary' },
        erro?.stack
      );
      toast.success('Relatório de erro enviado para a equipe técnica.');
    } catch {
      toast.error('Não foi possível enviar o relatório agora. Tente novamente.');
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8 p-8 animate-in fade-in zoom-in-95 duration-300">
          <div className="relative">
            <div className="absolute inset-0 bg-destructive/20 blur-3xl rounded-full" />
            <div className="relative p-6 rounded-3xl bg-destructive/10 border border-destructive/20 shadow-glow-destructive">
              <ShieldAlert className="h-12 w-12 text-destructive animate-pulse" />
            </div>
          </div>
          <div className="text-center space-y-3 max-w-lg">
            <h2 className="text-2xl font-display font-bold text-foreground tracking-tight">Instabilidade Detectada</h2>
            <p className="text-base text-muted-foreground font-body leading-relaxed">
              Ocorreu uma falha na renderização deste módulo. Nossa equipe de engenharia já foi notificada
              automaticamente via telemetria.
            </p>
            {this.state.error && import.meta.env.DEV && (
              <div className="mt-6 p-4 bg-muted/30 border border-border rounded-2xl text-left">
                <p className="text-overline text-muted-foreground mb-2">Stack Trace Resume</p>
                <code className="text-xs text-destructive/80 font-mono break-all line-clamp-3">
                  {this.state.error.message}
                </code>
              </div>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
            <Button variant="outline" onClick={this.handleRetry} className="flex-1  h-9  rounded-xl gap-2 shadow-xs">
              <RefreshCw className="h-4 w-4" /> Tentar novamente
            </Button>
            <Button
              onClick={this.handleGoHome}
              className="flex-1  h-9  rounded-xl gap-2 bg-foreground text-background hover:bg-foreground/90"
            >
              <Home className="h-4 w-4" /> Ir ao início
            </Button>
          </div>
          <button
            onClick={this.handleReport}
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors mt-4"
          >
            <Send className="h-3 w-3" />
            Enviar relatório manual detalhado
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
