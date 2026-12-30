/**
 * useElegibilidadeAdiantamento13 — Lei 4.749/65 Art. 2º §2º.
 *
 * A view `v_ferias_adiant13_elegibilidade` existe no banco desde a
 * migration do adiantamento, mas nenhuma tela a consultava: o botão de
 * solicitar em `FeriasActions` só olhava `adiantamento_13o` e
 * `enviado_contabilidade`, então o RH clicava e tomava erro do servidor
 * quando o prazo tinha expirado ou já havia adiantamento no ano.
 *
 * Este hook lê a view por empresa e indexa por `ferias_id`.
 * `elegibilidadeAdiantamento13` reproduz a regra da RPC
 * `solicitar_adiantamento_13_ferias` — inclusive o fato de que férias já
 * iniciadas não caem na trava de 31/jan — para que a UI nunca seja mais
 * restritiva do que o banco.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';

export interface ElegibilidadeAdiant13Row {
  ferias_id: string | null;
  empresa_id: string | null;
  colaborador_id: string | null;
  data_inicio: string | null;
  ano_exercicio: number | null;
  ja_solicitado: boolean | null;
  dentro_do_prazo: boolean | null;
  sem_duplicidade: boolean | null;
}

export type MotivoBloqueio13 =
  'ja_solicitado' | 'enviado_contabilidade' | 'prazo_expirado' | 'duplicidade_no_ano' | 'sem_dados';

export interface Elegibilidade13 {
  permitido: boolean;
  motivo: MotivoBloqueio13 | null;
  /** Texto curto para tooltip/aria-label, já em PT-BR. */
  explicacao: string;
}

const EXPLICACAO: Record<MotivoBloqueio13, string> = {
  ja_solicitado: 'Adiantamento do 13º já solicitado nestas férias.',
  enviado_contabilidade: 'Férias já enviadas à contabilidade — não aceita mais adiantamento.',
  prazo_expirado: 'Prazo legal expirado (Lei 4.749/65: solicitar até 31/jan do ano do gozo).',
  duplicidade_no_ano: 'Colaborador já recebeu o adiantamento do 13º neste ano-exercício.',
  sem_dados: 'Elegibilidade do adiantamento ainda não carregada.',
};

export interface EntradaElegibilidade13 {
  /** Linha da view; `undefined` quando a view ainda não respondeu. */
  linha: ElegibilidadeAdiant13Row | undefined;
  /** `ferias.enviado_contabilidade` — a view não traz esse campo. */
  enviadoContabilidade: boolean;
  /** Data de referência; injetável para teste. */
  hoje?: Date;
}

function somenteData(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function elegibilidadeAdiantamento13({
  linha,
  enviadoContabilidade,
  hoje = new Date(),
}: EntradaElegibilidade13): Elegibilidade13 {
  const nega = (motivo: MotivoBloqueio13): Elegibilidade13 => ({
    permitido: false,
    motivo,
    explicacao: EXPLICACAO[motivo],
  });

  if (enviadoContabilidade) return nega('enviado_contabilidade');
  if (!linha) return nega('sem_dados');
  if (linha.ja_solicitado) return nega('ja_solicitado');
  if (linha.sem_duplicidade === false) return nega('duplicidade_no_ano');

  // Mesma regra da RPC: a trava de 31/jan só vale para férias que ainda não
  // começaram. Férias em curso seguem aceitas pelo banco.
  if (linha.dentro_do_prazo === false) {
    const inicio = linha.data_inicio ? new Date(`${linha.data_inicio}T00:00:00Z`) : null;
    const aindaNaoComecou =
      inicio !== null && !Number.isNaN(inicio.getTime()) && somenteData(inicio) > somenteData(hoje);
    if (aindaNaoComecou) return nega('prazo_expirado');
  }

  return { permitido: true, motivo: null, explicacao: 'Solicitar adiantamento 13º (Lei 4.749/65)' };
}

export function useElegibilidadeAdiantamento13() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  return useQuery({
    queryKey: ['ferias', 'elegibilidade-adiant13', empresaId],
    enabled: !!empresaId,
    staleTime: 60_000,
    queryFn: async (): Promise<Record<string, ElegibilidadeAdiant13Row>> => {
      const { data, error } = await supabase
        .from('v_ferias_adiant13_elegibilidade')
        .select('*')
        .eq('empresa_id', empresaId!)
        .limit(2000);
      if (error) throw error;
      const porFerias: Record<string, ElegibilidadeAdiant13Row> = {};
      for (const linha of (data ?? []) as ElegibilidadeAdiant13Row[]) {
        if (linha.ferias_id) porFerias[linha.ferias_id] = linha;
      }
      return porFerias;
    },
  });
}
