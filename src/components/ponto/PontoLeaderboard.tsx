/**
 * @fileoverview Ranking de assiduidade da equipe — a peça de gamificação que
 * faltava ao lado do Streak de Pontualidade.
 *
 * O card original (branch `feat-integracao-trabalho-muri`) era só um mock:
 * cinco nomes fixos e "você está na 14ª posição entre 42". Aqui a mesma UI é
 * alimentada pelos dados reais do mês corrente. A conta de pontualidade é a
 * MESMA do `PontoStreakCard` (`pontual / (pontual + atrasado)`), para que o
 * número individual e o do ranking nunca divergirem.
 *
 * Reaproveita os caches de `usePontoDashboard` e o cache de vínculo do
 * `PontoPage` (mesma `queryKey`), então não abre consulta nova.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Trophy, Star, TrendingUp, Users, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts';
import {
  periodoDoMesCorrente,
  useColaboradoresEquipePonto,
  useRegistrosPontoEmpresa,
} from '@/hooks/usePontoDashboard';
import { calcularRankingAssiduidade } from './pontoRanking';

/** Quantas linhas aparecem antes de "ver a posição de quem está fora". */
const TOPO = 5;

export function PontoLeaderboard() {
  const { user } = useAuth();
  const periodo = useMemo(() => periodoDoMesCorrente(), []);
  const { data: colaboradores = [], isLoading: carregandoEquipe } = useColaboradoresEquipePonto();
  const { data: registros = [], isLoading: carregandoRegistros } = useRegistrosPontoEmpresa(periodo);

  // Mesma `queryKey` do PontoPage: o vínculo e-mail -> colaborador já está em
  // cache na tela, então destacar "você" no ranking não custa uma consulta.
  const { data: meuColaborador } = useQuery({
    queryKey: ['me-colaborador-ponto', user?.email],
    queryFn: async () => {
      if (!user?.email) return null;
      const { data } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('id, nome_completo')
        .eq('email', user.email)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.email,
    staleTime: Infinity,
  });

  const ranking = useMemo(
    () => calcularRankingAssiduidade(colaboradores, registros),
    [colaboradores, registros]
  );

  const minhaLinha = meuColaborador?.id
    ? ranking.find((linha) => linha.colaboradorId === meuColaborador.id)
    : undefined;
  const topo = ranking.slice(0, TOPO);
  const minhaForaDoTopo = minhaLinha && minhaLinha.posicao > TOPO ? minhaLinha : undefined;

  const carregando = carregandoEquipe || carregandoRegistros;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.4 }}
    >
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden bg-gradient-to-br from-card to-accent/5">
        <div className="h-[2px] bg-gradient-to-r from-yellow-400 via-orange-500 to-yellow-400" />
        <CardHeader className="pb-2">
          <CardTitle className="font-display flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-yellow-500" /> Ranking de Assiduidade
            </div>
            <Badge variant="secondary" className="text-[9px] font-bold">
              MÊS ATUAL
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4 p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
            <div className="p-2 bg-yellow-500/20 rounded-full text-yellow-600">
              <Star className="h-5 w-5 fill-yellow-500" />
            </div>
            <div>
              <p className="text-xs font-bold text-yellow-700">Gamificação Ativa</p>
              <p className="text-[10px] text-yellow-600/80 leading-tight">
                Ganhe pontos por bater o ponto no horário e manter seu streak!
              </p>
            </div>
          </div>

          {carregando ? (
            <div className="space-y-2" aria-busy="true" aria-label="Carregando ranking">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : ranking.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <Sparkles className="h-5 w-5 text-muted-foreground" />
              <p className="text-xs font-bold text-muted-foreground">
                Nenhuma batida de ponto no mês corrente
              </p>
              <p className="text-[10px] text-muted-foreground/80 max-w-xs leading-relaxed">
                O ranking aparece assim que a equipe começar a registrar o ponto neste mês.
              </p>
            </div>
          ) : (
            <>
              <ol className="space-y-2">
                {[...topo, ...(minhaForaDoTopo ? [minhaForaDoTopo] : [])].map((linha, indice) => {
                  const souEu = linha.colaboradorId === meuColaborador?.id;
                  const separador = minhaForaDoTopo && indice === topo.length;
                  return (
                    <li key={linha.colaboradorId}>
                      {separador && (
                        <p className="text-[9px] uppercase font-bold text-muted-foreground text-center py-1">
                          sua posição
                        </p>
                      )}
                      <div
                        className={[
                          'flex items-center justify-between p-2.5 rounded-xl border transition-all group',
                          souEu
                            ? 'bg-primary/10 border-primary/40'
                            : 'bg-background/50 border-border/40 hover:border-primary/20',
                        ].join(' ')}
                        aria-current={souEu ? 'true' : undefined}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-6 h-6 rounded-lg font-display font-bold text-xs bg-muted text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                            {linha.posicao}
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                              {linha.nome.charAt(0)}
                            </div>
                            <div>
                              <p className="text-xs font-bold">
                                {linha.nome}
                                {souEu && (
                                  <span className="ml-1 text-[9px] font-bold uppercase text-primary">(você)</span>
                                )}
                              </p>
                              <p className="text-[9px] text-muted-foreground flex items-center gap-1">
                                <TrendingUp className="h-2 w-2" /> {linha.streak} dias de streak
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-display font-bold text-primary">
                            {linha.score.toFixed(0)}%
                          </p>
                          <p className="text-[9px] font-bold text-muted-foreground uppercase">Score</p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {minhaLinha && (
                <div className="pt-2 text-center">
                  <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1 font-medium">
                    <Users className="h-3 w-3" /> Você está na {minhaLinha.posicao}ª posição entre{' '}
                    {ranking.length} colaboradores
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
