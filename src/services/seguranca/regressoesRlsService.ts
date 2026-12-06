import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { toCsv } from '@/utils/csv';

/**
 * REGRESSÕES DE RLS — leitura da varredura diária de políticas.
 *
 * `sec_policy_regressions` é escrita por uma varredura agendada que registra,
 * a cada execução, toda política permissiva demais (`USING (true)`) ou sem
 * correlação de tenant. A tabela existia sem nenhum leitor no front: o achado
 * ficava só no banco. Leitura protegida por `is_admin(auth.uid())` (policy
 * `sec_policy_regressions_admin_read`), sem DDL nova.
 */
export type RegressaoRls = Tables<'sec_policy_regressions'>;

/** Teto de linhas lidas: ~50 achados por varredura, logo cobre ~12 varreduras. */
export const LIMITE_REGRESSOES = 600;

export interface ScanRls {
  scan_at: string;
  total: number;
}

export interface PanoramaRegressoesRls {
  ultimoScan: string | null;
  achados: RegressaoRls[];
  scanAnterior: string | null;
  novas: RegressaoRls[];
  corrigidas: RegressaoRls[];
  historico: ScanRls[];
  /** `false` quando o teto de linhas cortou varreduras antigas da janela. */
  janelaCompleta: boolean;
}

export function chaveRegressao(linha: RegressaoRls): string {
  return [linha.tabela, linha.policy_name, linha.cmd ?? '', linha.motivo].join('|');
}

export async function listarRegressoesRls(limite = LIMITE_REGRESSOES): Promise<RegressaoRls[]> {
  const { data, error } = await supabase
    .from('sec_policy_regressions')
    .select('*')
    .order('scan_at', { ascending: false })
    .order('tabela', { ascending: true })
    .limit(limite);

  if (error) throw error;
  return data ?? [];
}

export function montarPanorama(linhas: RegressaoRls[], limite = LIMITE_REGRESSOES): PanoramaRegressoesRls {
  const historico: ScanRls[] = [];
  for (const linha of linhas) {
    const atual = historico[historico.length - 1];
    if (atual && atual.scan_at === linha.scan_at) atual.total += 1;
    else historico.push({ scan_at: linha.scan_at, total: 1 });
  }

  const ultimoScan = historico[0]?.scan_at ?? null;
  const scanAnterior = historico[1]?.scan_at ?? null;
  const achados = ultimoScan ? linhas.filter((l) => l.scan_at === ultimoScan) : [];
  const anteriores = scanAnterior ? linhas.filter((l) => l.scan_at === scanAnterior) : [];

  const chavesAtuais = new Set(achados.map(chaveRegressao));
  const chavesAnteriores = new Set(anteriores.map(chaveRegressao));

  return {
    ultimoScan,
    achados,
    scanAnterior,
    novas: scanAnterior ? achados.filter((l) => !chavesAnteriores.has(chaveRegressao(l))) : [],
    corrigidas: scanAnterior ? anteriores.filter((l) => !chavesAtuais.has(chaveRegressao(l))) : [],
    historico,
    janelaCompleta: linhas.length < limite,
  };
}

const COLUNAS_CSV = ['scan_at', 'tabela', 'policy_name', 'cmd', 'motivo'];

export function gerarCsvRegressoes(achados: RegressaoRls[]): string {
  return toCsv(
    achados.map((l) => ({
      scan_at: l.scan_at,
      tabela: l.tabela,
      policy_name: l.policy_name,
      cmd: l.cmd ?? '',
      motivo: l.motivo,
    })),
    COLUNAS_CSV,
    { delimiter: ';' }
  );
}
