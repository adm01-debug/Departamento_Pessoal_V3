import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

/** Geração de AFD (Arquivo Fonte de Dados, Portaria 671/2021) registrada pela
 * edge `gerar-afd`. Uma linha por arquivo emitido — é a prova de qual período
 * foi extraído, por quem e com que hash. */
export type AfdGeracao = Tables<'afd_geracoes'>;

/** Geração de AEJ (Arquivo Eletrônico de Jornada) registrada pela edge
 * `gerar-aej`. */
export type AejGeracao = Tables<'aej_geracoes'>;

/** Importação de AFDT/AFD do relógio registrada pela edge `parse-afdt`. */
export type AfdtImportacao = Tables<'afdt_importacoes'>;

/** Teto de linhas por aba. O histórico é usado para fiscalização recente; o
 * arquivo completo continua no ledger do banco. */
export const LIMITE_HISTORICO = 50;

export async function listarGeracoesAfd(empresaId: string, limite = LIMITE_HISTORICO): Promise<AfdGeracao[]> {
  const { data, error } = await supabase
    .from('afd_geracoes')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false })
    .limit(limite);
  if (error) throw error;
  return data ?? [];
}

export async function listarGeracoesAej(empresaId: string, limite = LIMITE_HISTORICO): Promise<AejGeracao[]> {
  const { data, error } = await supabase
    .from('aej_geracoes')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false })
    .limit(limite);
  if (error) throw error;
  return data ?? [];
}

export async function listarImportacoesAfdt(empresaId: string, limite = LIMITE_HISTORICO): Promise<AfdtImportacao[]> {
  const { data, error } = await supabase
    .from('afdt_importacoes')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false })
    .limit(limite);
  if (error) throw error;
  return data ?? [];
}

/** Tamanho em bytes para leitura humana. `null` vira `—` na tela. */
export function formatarBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Os domínios de status do banco são diferentes em cada tabela
 * (`aej_geracoes_status_check`: gerando|gerado|erro; `afdt_importacoes_status_check`:
 * processando|concluido|erro|parcial; `afd_geracoes.status` é livre e escrito
 * como 'gerado' pela edge). Esta função reduz todos a quatro tons de badge. */
export function tomDoStatus(status: string | null): 'ok' | 'erro' | 'parcial' | 'andamento' {
  switch ((status ?? '').toLowerCase()) {
    case 'gerado':
    case 'concluido':
      return 'ok';
    case 'erro':
      return 'erro';
    case 'parcial':
      return 'parcial';
    default:
      return 'andamento';
  }
}
