import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { History, Calendar, Tag, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { motion } from 'framer-motion';
import type { AuditoriaEvento } from '@/hooks/useFolhaAuditoria';

/** Nomes legíveis dos 4 tipos de `AuditoriaEvento`. Código fora do tipo aparece como veio. */
const ROTULO_EVENTO: Record<AuditoriaEvento, string> = {
  CALCULO: 'Cálculo',
  CONFERENCIA: 'Conferência',
  ESOCIAL: 'eSocial',
  AJUSTE: 'Ajuste',
};

export function FolhaAuditTimeline({ competencia, empresaId }: { competencia: string; empresaId?: string | null }) {
  // Item folha-paga-0358: a consulta só ordenava por `created_at` e trazia os 20
  // últimos eventos de QUALQUER folha/empresa do usuário — numa conta com mais
  // de uma empresa o título dizia "Competência 10/2026" e a lista mostrava as
  // de 09/2026 da outra empresa. `folha_auditoria` não tem competencia nem
  // empresa_id: o vínculo vem de `folhas_pagamento` (inner join).
  const { data: logs = [] } = useQuery({
    queryKey: ['folha-audit-logs', empresaId ?? 'sem-empresa', competencia],
    enabled: Boolean(empresaId && competencia),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('folha_auditoria')
        .select('*, colaborador:colaboradores(nome_completo), folha:folhas_pagamento!inner(empresa_id, competencia)')
        .eq('folha.empresa_id', empresaId as string)
        .eq('folha.competencia', competencia)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
  });

  return (
    <Card className="border shadow-elevated rounded-2xl overflow-hidden mt-6">
      <CardHeader className="bg-muted/30 pb-3">
        <CardTitle className="text-heading font-display flex items-center gap-2">
          <History className="h-4 w-4 text-primary" /> Trilha de Processamento (Competência {competencia})
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[300px] [&>[data-radix-scroll-area-viewport]>div]:!block">
          <div className="p-4 space-y-4">
            {logs.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-xs italic">
                Nenhum registro de processamento para este período.
              </div>
            ) : (
              logs.map((log, idx) => (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="flex gap-3 relative before:absolute before:left-[11px] before:top-6 before:bottom-[-16px] before:w-[1px] before:bg-border/40 last:before:hidden"
                >
                  <div className="h-6 w-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 z-10">
                    {log.tipo_evento === 'CALCULO' ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    ) : (
                      <Tag className="h-3.5 w-3.5 text-primary" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-[9px] h-4 bg-background uppercase font-bold">
                        {ROTULO_EVENTO[log.tipo_evento as AuditoriaEvento] ?? log.tipo_evento}
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1 shrink-0 whitespace-nowrap">
                      <Badge variant="outline" className="text-overline h-4 bg-background ">
                        {log.tipo_evento}
                      </Badge>
                      <span className="text-caption text-muted-foreground flex items-center gap-1">
                      </Badge>
                        <Calendar className="h-3 w-3" />{' '}
                        {format(new Date(log.created_at), 'dd/MM HH:mm', { locale: ptBR })}
                      </span>
                    </div>
                    <p className="text-caption font-medium leading-snug">
                      {log.colaborador?.nome_completo || 'Sistema'}
                    </p>
                    {log.mensagem && (
                      <p className="text-[10px] text-muted-foreground italic truncate" title={log.mensagem}>
                        {log.mensagem}
                      </p>
                      <p className="text-caption text-muted-foreground italic truncate max-w-[300px]">{log.mensagem}</p>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
