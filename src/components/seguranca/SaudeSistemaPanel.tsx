import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { Activity } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { avaliarSaude, descreverAtraso, type SaudeSistemaRow } from './saudeSistema';

/**
 * SAÚDE DO SISTEMA — retrato de `public.v_system_health`, que existia no banco
 * canônico (uma linha, só para admin) e não tinha nenhum chamador.
 *
 * Responde quatro perguntas que a tela de segurança não respondia:
 *   • a RLS cobre todas as tabelas?
 *   • a trilha de auditoria ainda está recebendo evento?
 *   • há alerta de segurança em aberto?
 *   • há chave estrangeira sem índice (dívida de desempenho)?
 *
 * A view devolve ZERO LINHAS para quem não é admin — aqui isso vira recado de
 * permissão, nunca "sem problemas".
 */

const GRADE = 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4';

async function buscarSaude(): Promise<SaudeSistemaRow | null> {
  const { data, error } = await supabase.from('v_system_health').select('*').maybeSingle();
  if (error) throw error;
  return (data as SaudeSistemaRow | null) ?? null;
}

function Indicador({
  rotulo,
  valor,
  detalhe,
  tom,
}: {
  rotulo: string;
  valor: string;
  detalhe: string;
  tom: 'ok' | 'alerta';
}) {
  return (
    <div className="rounded-xl border border-border/30 bg-muted/20 p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{rotulo}</span>
        <Badge
          className={
            tom === 'ok' ? 'border-0 bg-success/15 text-success' : 'border-0 bg-destructive/15 text-destructive'
          }
        >
          {tom === 'ok' ? 'OK' : 'Atenção'}
        </Badge>
      </div>
      <div className="mt-1 font-display text-2xl font-semibold">{valor}</div>
      <div className="font-body text-xs text-muted-foreground">{detalhe}</div>
    </div>
  );
}

export function SaudeSistemaPanel() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['v_system_health'],
    queryFn: buscarSaude,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (isLoading) {
    return (
      <Card className="border-border/30">
        <CardContent className="flex justify-center py-12">
          <Spinner />
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-border/30">
        <CardContent className="py-10 text-center font-body text-sm italic text-muted-foreground">
          Retrato de saúde do sistema disponível apenas para administradores. Isto NÃO significa que esteja tudo em
          ordem.
        </CardContent>
      </Card>
    );
  }

  const saude = avaliarSaude(data, new Date());

  return (
    <Card className="border-border/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-heading flex items-center gap-2 font-display">
          <Activity className="h-5 w-5 text-primary" />
          Saúde do sistema
        </CardTitle>
        <CardDescription className="font-body">
          Medido no banco no momento da consulta
          {saude.medidoEm ? ` (${new Date(saude.medidoEm).toLocaleString('pt-BR')})` : ''}.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div className={GRADE}>
          <Indicador
            rotulo="RLS nas tabelas"
            valor={`${saude.tabelasComRls}/${saude.tabelasTotal}`}
            detalhe={saude.rlsCompleta ? 'Todas as tabelas protegidas' : `${saude.tabelasSemRls} sem RLS`}
            tom={saude.rlsCompleta ? 'ok' : 'alerta'}
          />
          <Indicador
            rotulo="Trilha de auditoria"
            valor={saude.eventosAuditoria.toLocaleString('pt-BR')}
            detalhe={`Último evento ${descreverAtraso(saude.horasSemEvento)}`}
            tom={saude.trilhaParada ? 'alerta' : 'ok'}
          />
          <Indicador
            rotulo="Alertas em aberto"
            valor={String(saude.alertasAbertos)}
            detalhe={saude.alertasAbertos === 0 ? 'Nenhum alerta sem tratativa' : 'Alertas aguardando resolução'}
            tom={saude.alertasAbertos === 0 ? 'ok' : 'alerta'}
          />
          <Indicador
            rotulo="FKs sem índice"
            valor={String(saude.fksSemIndice)}
            detalhe={saude.fksSemIndice === 0 ? 'Nenhuma chave sem índice' : 'Consultas de junção sem índice'}
            tom={saude.fksSemIndice === 0 ? 'ok' : 'alerta'}
          />
        </div>
      </CardContent>
    </Card>
  );
}
