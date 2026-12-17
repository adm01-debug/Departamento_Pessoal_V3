import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresa } from '@/contexts';
import { avaliarNRs, CATALOGO_NR, TEXTO_NAO_AVALIADO } from './sstNrAvaliacao';
import type { DadosEmpresaNr, SituacaoNr } from './sstNrAvaliacao';

function useDadosEmpresaNr(empresaId: string | undefined) {
  return useQuery({
    queryKey: ['sst_nr_dados', empresaId],
    enabled: !!empresaId,
    queryFn: async (): Promise<DadosEmpresaNr> => {
      const head = { count: 'exact' as const, head: true };
      const [colabs, epis, riscos] = await Promise.all([
        supabase.from('colaboradores_publicos').select('id', head).eq('empresa_id', empresaId!).eq('status', 'ativo'),
        supabase.from('epis').select('id', head).eq('empresa_id', empresaId!),
        supabase.from('sst_riscos_ambientais').select('categoria').eq('empresa_id', empresaId!),
      ]);
      const erro = colabs.error || epis.error || riscos.error;
      if (erro) throw erro;
      return {
        colaboradoresAtivos: colabs.count ?? null,
        epis: epis.count ?? null,
        categoriasRisco: (riscos.data || []).map((r) => String(r.categoria ?? '')),
      };
    },
  });
}

const ESTILO_SITUACAO: Record<SituacaoNr, { texto: string; classe: string }> = {
  aplicavel: { texto: 'Aplicável', classe: 'bg-destructive/15 text-destructive border-0' },
  nao_aplicavel: { texto: 'Não aplicável', classe: 'bg-muted text-muted-foreground border-0' },
  nao_avaliado: { texto: TEXTO_NAO_AVALIADO, classe: 'bg-warning/15 text-warning border-0' },
};

export function SSTNRsTab() {
  const { empresaAtual } = useEmpresa();
  const { data, isLoading, error, refetch } = useDadosEmpresaNr(empresaAtual?.id);

  const situacaoPorNr = new Map((data ? avaliarNRs(data) : []).map((a) => [a.nr, a]));

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground font-body flex items-center gap-2 flex-wrap">
        <span>O selo mostra o que o sistema sabe desta empresa — não o texto da norma.</span>
        {data && (
          <span className="text-[11px] text-muted-foreground/80">
            ({data.colaboradoresAtivos ?? 0} colaborador(es) ativo(s) · {data.epis ?? 0} EPI(s) ·{' '}
            {data.categoriasRisco.length} risco(s) no inventário)
          </span>
        )}
      </p>

      {isLoading && (
        <Card className="border-border/30 rounded-2xl">
          <CardContent className="p-4 text-sm text-muted-foreground font-body">Lendo os dados da empresa…</CardContent>
        </Card>
      )}

      {error && (
        <Card className="border-destructive/30 rounded-2xl">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold font-body text-destructive">Não foi possível avaliar as NRs</p>
              <p className="text-xs text-muted-foreground font-body">
                {(error as Error).message || 'Falha ao ler o dado da empresa.'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="font-body">
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      )}

      {CATALOGO_NR.map((nr, i) => {
        const avaliacao = situacaoPorNr.get(nr.nr);
        const estilo = avaliacao ? ESTILO_SITUACAO[avaliacao.situacao] : null;
        return (
          <motion.div
            key={nr.nr}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className="border-border/30 rounded-2xl hover:shadow-elevated transition-all">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary to-primary-glow">
                  <FileText className="h-4 w-4 text-primary-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display font-bold text-sm">{nr.nr}</p>
                    <p className="font-display font-semibold text-sm">— {nr.titulo}</p>
                  </div>
                  <p className="text-xs text-muted-foreground font-body">{nr.descricao}</p>
                  {avaliacao && <p className="text-[11px] text-muted-foreground/80 font-body">{avaliacao.motivo}</p>}
                </div>
                {estilo ? (
                  <Badge className={cn('font-body text-[10px]', estilo.classe)}>{estilo.texto}</Badge>
                ) : (
                  <Badge className="font-body text-[10px] bg-muted text-muted-foreground border-0">
                    {TEXTO_NAO_AVALIADO}
                  </Badge>
                )}
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
