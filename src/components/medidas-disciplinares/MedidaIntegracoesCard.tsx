import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, CalendarX2, Loader2, Receipt, RefreshCw, Send, UserMinus } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  CITACAO_ART_474,
  MOTIVO_SEM_PAPEL_ESOCIAL,
  MOTIVO_SEM_PAPEL_FOLHA,
  TIPOS_COM_INTEGRACAO_FOLHA,
  desligamentoRegistrado,
  detalheTexto,
  mensagemErroEvento,
  podeEnfileirarESocial,
  podeIntegrarFolhaPonto,
  tipoEventoESocial,
} from '@/schemas/medidasIntegracao';
import {
  chaveEventoESocial,
  chaveIntegracao,
  useEnfileirarEventoESocial,
  useIntegrarFolhaPonto,
  useMedidaEventoESocial,
  useMedidaIntegracoes,
} from '@/hooks/useMedidaIntegracoes';
import type { MedidaDisciplinarComColaborador, MedidaIntegracaoRow } from '@/types/medidasDisciplinares';
import { formatCurrency } from '@/utils/format';

interface MedidaIntegracoesCardProps {
  medida: MedidaDisciplinarComColaborador;
  /** Mesmo papel que a página já calcula por `get_user_roles`: só RH/admin age. */
  isRHOrAdmin: boolean;
}

type Estado = 'ok' | 'pendente' | 'erro' | 'ausente';

const VARIANTE: Record<Estado, 'success' | 'warning' | 'destructive' | 'outline'> = {
  ok: 'success',
  pendente: 'warning',
  erro: 'destructive',
  ausente: 'outline',
};

const ROTULO: Record<Estado, string> = {
  ok: 'Concluído',
  pendente: 'Pendente',
  erro: 'Erro',
  ausente: 'Não gerado',
};

function data(valor: string | null | undefined): string {
  if (!valor) return '—';
  try {
    return format(parseISO(valor), 'dd/MM/yyyy', { locale: ptBR });
  } catch {
    return valor;
  }
}

/** Estado de uma linha de `medidas_disciplinares_integracao`. */
function estadoDaLinha(linha: MedidaIntegracaoRow | null, erro: MedidaIntegracaoRow | undefined): Estado {
  if (linha?.status === 'aplicado') return 'ok';
  if (linha?.status === 'pendente') return 'pendente';
  if (linha) return 'pendente';
  return erro ? 'erro' : 'ausente';
}

/** Estado do evento eSocial a partir do `status` da linha em `esocial_eventos`. */
function estadoDoEvento(status: string | null | undefined): Estado {
  if (status === 'enviado' || status === 'processado') return 'ok';
  if (status === 'erro' || status === 'rejeitado') return 'erro';
  return status ? 'pendente' : 'ausente';
}

function Item({
  titulo,
  Icon,
  estado,
  rotuloEstado,
  linhas,
  erro,
  acao,
}: {
  titulo: string;
  Icon: typeof Receipt;
  estado: Estado;
  rotuloEstado?: string;
  linhas: Array<string | null>;
  erro?: string | null;
  acao?: ReactNode;
}) {
  return (
    <div className="rounded-md border border-border/40 p-3 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon className="h-4 w-4 text-muted-foreground" />
          {titulo}
        </span>
        <Badge variant={VARIANTE[estado]} className="text-[10px]">
          {rotuloEstado ?? ROTULO[estado]}
        </Badge>
      </div>
      {linhas
        .filter((l): l is string => !!l)
        .map((l, i) => (
          <p key={`${titulo}-${i}`} className="text-xs text-muted-foreground">
            {l}
          </p>
        ))}
      {erro && (
        <Alert variant="destructive" className="py-2">
          <AlertTriangle className="h-3.5 w-3.5" />
          <AlertDescription className="text-xs">{erro}</AlertDescription>
        </Alert>
      )}
      {acao}
    </div>
  );
}

/**
 * Bloco "Integrações" da medida disciplinar: o que o banco fez quando a medida
 * passou a `aplicada` — afastamento (ou desligamento), desconto enfileirado em
 * folha e evento eSocial — com as duas ações de reprocessamento.
 *
 * Nada é presumido: cada bloco mostra a linha real de
 * `medidas_disciplinares_integracao` / `esocial_eventos`. Reenfileirar é
 * idempotente por medida e a tela diz isso ao usuário.
 */
export function MedidaIntegracoesCard({ medida, isRHOrAdmin }: MedidaIntegracoesCardProps) {
  const qc = useQueryClient();
  const empresaId = medida.empresa_id;
  const { integracoes, isLoading, erro: erroLeitura } = useMedidaIntegracoes(medida.id);
  const { evento, isLoading: carregandoEvento, erro: erroEvento } = useMedidaEventoESocial(medida.id, empresaId);
  const enfileirar = useEnfileirarEventoESocial(medida.id, empresaId);
  const integrarFolha = useIntegrarFolhaPonto(medida.id, empresaId);

  const integraFolha = TIPOS_COM_INTEGRACAO_FOLHA.includes(medida.tipo);
  const eventoEsperado = tipoEventoESocial(medida.tipo);
  const decisaoESocial = podeEnfileirarESocial({
    medida,
    isRHOrAdmin,
    temDesligamento: desligamentoRegistrado(integracoes),
  });
  const decisaoFolha = podeIntegrarFolhaPonto({ medida, isRHOrAdmin });

  // Motivos de bloqueio mostrados UMA vez por card: as duas ações compartilham
  // as guardas de status e de teto legal, e repetir a mesma frase em cada bloco
  // só polui. Falta de papel sai daqui: tem aviso próprio no pé do card.
  const bloqueios = Array.from(
    new Set(
      [
        integraFolha && !decisaoFolha.permitido ? decisaoFolha.motivo : null,
        eventoEsperado && !decisaoESocial.permitido ? decisaoESocial.motivo : null,
      ].filter((m): m is string => !!m && m !== MOTIVO_SEM_PAPEL_ESOCIAL && m !== MOTIVO_SEM_PAPEL_FOLHA)
    )
  );

  const erroAfastamento = integracoes.erros.find((l) => l.tipo_integracao === 'afastamento');
  const erroDesligamento = integracoes.erros.find((l) => l.tipo_integracao === 'desligamento');
  const estadoEvento = estadoDoEvento(evento?.status);

  if (!integraFolha && !eventoEsperado) {
    return (
      <Card className="border border-border/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-heading">Integrações</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Advertência não gera afastamento, desconto em folha nem evento eSocial.
          </p>
        </CardContent>
      </Card>
    );
  }

  const botaoFolha =
    integracoes.erros.length > 0 && isRHOrAdmin ? (
      <Button
        size="sm"
        variant="outline"
        className="mt-1 h-7 rounded-lg text-xs"
        disabled={!decisaoFolha.permitido || integrarFolha.isPending}
        title={decisaoFolha.motivo}
        onClick={() => integrarFolha.mutate()}
      >
        {integrarFolha.isPending ? (
          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
        ) : (
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
        )}
        Reprocessar folha e ponto
      </Button>
    ) : null;

  // Reenfileirar fica liberado mesmo com o evento já na fila: a função é
  // idempotente por medida e devolve `reused`, então o clique no máximo
  // reconfirma — e é assim que o usuário vê que nada foi duplicado.
  const botaoESocial = isRHOrAdmin ? (
    <Button
      size="sm"
      variant="outline"
      className="mt-1 h-7 rounded-lg text-xs"
      disabled={!decisaoESocial.permitido || enfileirar.isPending}
      title={decisaoESocial.motivo}
      onClick={() => enfileirar.mutate()}
    >
      {enfileirar.isPending ? (
        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
      ) : estadoEvento === 'erro' ? (
        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
      ) : (
        <Send className="mr-1.5 h-3.5 w-3.5" />
      )}
      {estadoEvento === 'ausente' ? 'Enfileirar evento eSocial' : 'Reenfileirar evento eSocial'}
    </Button>
  ) : null;

  return (
    <Card className="border border-border/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-heading flex items-center justify-between gap-2">
          <span>Integrações</span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 rounded-lg text-xs"
            onClick={() => {
              void qc.invalidateQueries({ queryKey: chaveIntegracao(medida.id) });
              void qc.invalidateQueries({ queryKey: chaveEventoESocial(medida.id, empresaId) });
            }}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Atualizar
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading || carregandoEvento ? (
          <p className="text-xs text-muted-foreground">Carregando integrações…</p>
        ) : (
          <>
            {erroLeitura && (
              <Alert variant="destructive" className="py-2">
                <AlertTriangle className="h-3.5 w-3.5" />
                <AlertDescription className="text-xs">{erroLeitura}</AlertDescription>
              </Alert>
            )}

            {medida.tipo === 'suspensao' && (
              <Item
                titulo="Afastamento (suspensão)"
                Icon={CalendarX2}
                estado={estadoDaLinha(integracoes.afastamento, erroAfastamento)}
                linhas={[
                  integracoes.afastamento
                    ? `${integracoes.afastamento.dias ?? medida.dias_suspensao ?? 0} dia(s) · ${data(
                        detalheTexto(integracoes.afastamento, 'data_inicio')
                      )} a ${data(detalheTexto(integracoes.afastamento, 'data_fim'))}`
                    : 'Nenhum afastamento gerado para esta medida.',
                  integracoes.afastamento?.ref_id ? `Afastamento ${integracoes.afastamento.ref_id}` : null,
                ]}
                erro={detalheTexto(erroAfastamento ?? null, 'erro')}
                acao={botaoFolha}
              />
            )}

            {medida.tipo !== 'suspensao' && integraFolha && (
              <Item
                titulo="Desligamento (justa causa)"
                Icon={UserMinus}
                estado={estadoDaLinha(integracoes.desligamento, erroDesligamento)}
                linhas={[
                  integracoes.desligamento
                    ? `Registrado em ${data(detalheTexto(integracoes.desligamento, 'data'))}`
                    : 'Nenhum desligamento gerado para esta medida.',
                  integracoes.desligamento?.ref_id ? `Desligamento ${integracoes.desligamento.ref_id}` : null,
                ]}
                erro={detalheTexto(erroDesligamento ?? null, 'erro')}
                acao={botaoFolha}
              />
            )}

            {medida.tipo === 'suspensao' && (
              <Item
                titulo="Desconto em folha"
                Icon={Receipt}
                estado={estadoDaLinha(integracoes.folha, undefined)}
                rotuloEstado={integracoes.folha?.status === 'pendente' ? 'Enfileirado' : undefined}
                linhas={[
                  integracoes.folha
                    ? `Competência ${integracoes.folha.competencia ?? '—'} · ${formatCurrency(
                        integracoes.folha.valor
                      )} · ${integracoes.folha.dias ?? 0} dia(s)`
                    : 'Nenhum desconto enfileirado para esta medida.',
                  integracoes.folha
                    ? `Rubrica ${detalheTexto(integracoes.folha, 'rubrica_codigo') ?? 'DESC_SUSP'}`
                    : null,
                ]}
              />
            )}

            <Item
              titulo={`Evento eSocial ${eventoEsperado ?? ''}`.trim()}
              Icon={Send}
              estado={estadoEvento}
              rotuloEstado={estadoEvento === 'ausente' ? 'Não enfileirado' : (evento?.status ?? undefined)}
              linhas={[
                evento
                  ? `${evento.tipo_evento} · competência ${evento.competencia ?? '—'}`
                  : eventoEsperado
                    ? 'Nenhum evento enfileirado para esta medida.'
                    : 'Este tipo de medida não gera evento eSocial.',
                evento ? `Lote/protocolo ${evento.protocolo ?? '—'}` : null,
                evento?.recibo || evento?.id_recibo ? `Recibo ${evento.recibo ?? evento.id_recibo}` : null,
                evento?.data_envio ? `Enviado em ${data(evento.data_envio)}` : null,
                evento && estadoEvento !== 'erro' && isRHOrAdmin
                  ? 'Reenfileirar não cria evento duplicado: a função é idempotente por medida.'
                  : null,
              ]}
              erro={erroEvento ?? mensagemErroEvento(evento?.erros)}
              acao={eventoEsperado ? botaoESocial : null}
            />

            {bloqueios.map((motivo) => (
              <Alert
                key={motivo}
                variant={motivo.includes(CITACAO_ART_474) ? 'destructive' : 'default'}
                className="py-2"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <AlertDescription className="text-xs">{motivo}</AlertDescription>
              </Alert>
            ))}

            {!isRHOrAdmin && (
              <p className="text-xs text-muted-foreground">
                Somente RH ou administrador pode agir nas integrações desta medida.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
