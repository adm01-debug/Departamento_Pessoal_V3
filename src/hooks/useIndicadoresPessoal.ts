import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Indicadores de pessoal servidos pelo banco a partir das materialized views
 * de dashboard (refresh diário 05:00). Antes existia só a MV: nenhuma API nem
 * tela consumia os dados.
 */
export interface IndicadoresPeriodo {
  dias: number;
  meses: number;
  corte: string;
  primeiro_mes: string;
}

export interface TurnoverMes {
  mes: string;
  admissoes: number;
  desligamentos: number;
  movimentacao: number;
  efetivo_inicio: number;
  efetivo_fim: number;
  turnover_pct: number | null;
}

export interface CadastroDia {
  data: string;
  departamento: string;
  status: string;
  total: number;
}

export interface CadastroDepartamento {
  departamento: string;
  total: number;
  ativos: number;
  /** Férias e afastados chegam separados só para o RH; para os demais vem a soma em `ausentes`. */
  em_ferias: number | null;
  afastados: number | null;
  ausentes?: number | null;
  desligados: number;
}

export interface AbsenteismoMes {
  mes: string;
  /** Nulo para quem não é do RH: férias e afastamentos somados, sem o tipo. */
  tipo: string | null;
  total: number;
  dias_totais: number | null;
  media_dias: number;
  em_andamento: number;
  encerrados: number;
}

export interface FeriasSaldoColaborador {
  colaborador_id: string;
  nome: string;
  departamento: string;
  admissao: string;
  saldo_dias: number;
  anos_trabalhados: number;
  /** Só para o RH. */
  gozos_12m: number | null;
}

export interface FeriasResumo {
  colaboradores: number;
  saldo_total_dias: number;
  saldo_medio_dias: number;
  acima_30_dias: number;
  sem_gozo_12m: number | null;
}

export interface IndicadoresAtualizacao {
  disponivel: boolean;
  agenda?: string | null;
  ultima_execucao?: string | null;
  ultimo_status?: string | null;
}

export interface IndicadoresPessoal {
  periodo: IndicadoresPeriodo;
  turnover_mensal: TurnoverMes[];
  cadastros_diarios: CadastroDia[];
  cadastros_por_departamento: CadastroDepartamento[];
  absenteismo: AbsenteismoMes[];
  ferias_saldo: FeriasSaldoColaborador[];
  ferias_resumo: FeriasResumo;
  atualizacao: IndicadoresAtualizacao | null;
}

/**
 * Frescor REAL dos indicadores, medido no dado que a tela já recebeu.
 *
 * `atualizacao.ultima_execucao` / `ultimo_status` vêm do `cron.job_run_details`
 * e dizem apenas que o job TERMINOU — não que alguma matview se moveu. Em
 * 17/12/2026 o job `refresh-dashboard-mvs-daily` marcava `succeeded` todo dia
 * às 05:00 enquanto `mv_headcount_daily` parava em 15/10/2026, porque a função
 * agendada dá `REFRESH` em duas matviews que não existem e engole o erro num
 * `EXCEPTION WHEN OTHERS`. A tela anunciava "Indicadores recalculados em
 * 16/12/2026" sobre números de dois meses antes.
 *
 * A série diária (`cadastros_diarios`, vinda de `mv_headcount_daily.snapshot_date`)
 * é a única com cadência garantida de um ponto por dia, então é ela que mede o
 * atraso. Sem série, não há o que afirmar: devolve nulo e a tela fica neutra.
 */
export interface FrescorIndicadores {
  /** Data do ponto mais recente da série diária, em ISO (yyyy-mm-dd). */
  dadoMaisRecente: string | null;
  /** Dias inteiros entre esse ponto e hoje. */
  diasAtraso: number | null;
  /** A partir de 3 dias: cabe um fim de semana ou uma execução falha sem alarme falso. */
  atrasado: boolean;
}

export const DIAS_ATRASO_INDICADORES = 3;

export function avaliarFrescorIndicadores(
  dados: Pick<IndicadoresPessoal, 'cadastros_diarios'> | null | undefined,
  agora: Date = new Date()
): FrescorIndicadores {
  const vazio: FrescorIndicadores = { dadoMaisRecente: null, diasAtraso: null, atrasado: false };
  const serie = dados?.cadastros_diarios ?? [];
  if (serie.length === 0) return vazio;

  let maisRecente: string | null = null;
  for (const ponto of serie) {
    const iso = String(ponto?.data ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;
    if (maisRecente === null || iso > maisRecente) maisRecente = iso;
  }
  if (maisRecente === null) return vazio;

  // Comparação em UTC puro: só a data importa, e assim o fuso do navegador não
  // vira um dia de atraso a mais ou a menos.
  const [ano, mes, dia] = maisRecente.split('-').map(Number);
  const pontoUtc = Date.UTC(ano, mes - 1, dia);
  const hojeUtc = Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate());
  const diasAtraso = Math.max(0, Math.round((hojeUtc - pontoUtc) / 86400000));

  return {
    dadoMaisRecente: maisRecente,
    diasAtraso,
    atrasado: diasAtraso >= DIAS_ATRASO_INDICADORES,
  };
}

export function useIndicadoresPessoal(empresaId?: string, dias = 90, meses = 12) {
  return useQuery({
    queryKey: ['indicadores-pessoal', empresaId, dias, meses],
    enabled: !!empresaId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<IndicadoresPessoal> => {
      const { data, error } = await supabase.rpc('get_indicadores_pessoal', {
        p_empresa_id: empresaId as string,
        p_dias: dias,
        p_meses: meses,
      });

      if (error) throw error;
      return data as unknown as IndicadoresPessoal;
    },
  });
}
