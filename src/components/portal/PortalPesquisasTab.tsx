/**
 * Pesquisas abertas para o colaborador responder, dentro do Portal.
 *
 * Responder uma pesquisa só existia na tela de RH (`PesquisasClimaPage`), que o
 * colaborador comum não acessa: na prática ninguém além do RH tinha caminho até
 * a pesquisa. Aqui a lista mostra só o que está em andamento (`status = 'ativa'`
 * — rascunho ainda não foi publicado e encerrada não aceita resposta) e abre o
 * mesmo diálogo de resposta usado pelo RH.
 */
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, EyeOff, MessageSquareHeart, MessageSquarePlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { EmptyState } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { ResponderPesquisaDialog } from '@/components/pesquisas/ResponderPesquisaDialog';
import { temaTipo, type PesquisaListada } from '@/components/pesquisas/pesquisasComum';
import { pesquisaService } from '@/services';
import { formatDate } from '@/utils/format';
import { cn } from '@/lib/utils';

interface PortalPesquisasTabProps {
  empresaId?: string;
}

export function PortalPesquisasTab({ empresaId }: PortalPesquisasTabProps) {
  const qc = useQueryClient();
  const [respondendo, setRespondendo] = useState<PesquisaListada | null>(null);

  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['portal-pesquisas', empresaId],
    enabled: !!empresaId,
    queryFn: async (): Promise<PesquisaListada[]> => {
      // `tipo`, `status` e `anonima` são anuláveis no banco; o normalizador é o
      // mesmo de PesquisasClimaPage (defaults do formulário).
      const linhas = await pesquisaService.listar(empresaId!);
      return linhas.map((linha) => ({
        ...linha,
        tipo: linha.tipo ?? 'clima',
        status: linha.status ?? 'rascunho',
        anonima: linha.anonima ?? false,
      }));
    },
  });

  const abertas = useMemo(() => data.filter((p) => p.status === 'ativa'), [data]);

  if (!empresaId) {
    return <p className="py-6 text-sm text-muted-foreground">Sem empresa ativa para buscar as pesquisas.</p>;
  }

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <EstadoErroConsulta
        data-testid="portal-pesquisas-erro"
        titulo="Não foi possível carregar as pesquisas"
        descricao="A lista não chegou agora. Isto não quer dizer que não haja pesquisa aberta."
        onTentarNovamente={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-4" data-testid="portal-pesquisas">
      {!abertas.length ? (
        <Card>
          <EmptyState
            className="py-8"
            icon={MessageSquareHeart}
            title="Nenhuma pesquisa aberta para você responder agora."
            description="Quando o RH abrir uma pesquisa, ela aparece aqui."
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {abertas.map((pesquisa) => {
            const tema = temaTipo(pesquisa.tipo);
            return (
              <Card key={pesquisa.id} className="rounded-2xl shadow-elevated">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-heading font-display">{pesquisa.titulo}</CardTitle>
                    <Badge variant="outline" className={cn('shrink-0', tema.tag)}>
                      {tema.rotulo}
                    </Badge>
                  </div>
                  {pesquisa.descricao ? <CardDescription>{pesquisa.descricao}</CardDescription> : null}
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {pesquisa.data_fim ? (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Responda até {formatDate(pesquisa.data_fim)}
                      </span>
                    ) : null}
                    {pesquisa.anonima ? (
                      <span className="inline-flex items-center gap-1">
                        <EyeOff className="h-3.5 w-3.5" />
                        Anônima
                      </span>
                    ) : null}
                  </div>
                  <Button
                    className="w-full gap-2 rounded-xl"
                    onClick={() => setRespondendo(pesquisa)}
                    aria-label={`Responder ${pesquisa.titulo}`}
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                    Responder
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Montado só com pesquisa escolhida: o diálogo lê o usuário do contexto
          de autenticação no topo e não deve rodar essa consulta à toa. */}
      {respondendo && (
        <ResponderPesquisaDialog
          pesquisa={respondendo}
          open
          onOpenChange={(aberto) => {
            if (!aberto) setRespondendo(null);
          }}
          onRespondida={() => {
            qc.invalidateQueries({ queryKey: ['portal-pesquisas'] });
            qc.invalidateQueries({ queryKey: ['pesquisa-ja-respondeu'] });
          }}
        />
      )}
    </div>
  );
}
