import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

/** Ordem de Serviço (NR-01) emitida pela edge `gerar-ltcat-os`. */
export type OrdemServicoSst = Tables<'sst_ordens_servico'>;

/** LTCAT emitido pela edge `gerar-ltcat-os`. */
export type LaudoLtcat = Tables<'sst_ltcat_laudos'>;

/** Risco ambiental do inventário do PGR — fonte dos riscos da OS e dos agentes
 * nocivos do LTCAT. */
export type RiscoAmbiental = Tables<'sst_riscos_ambientais'>;

/** Bucket privado dos documentos técnicos de SST, com policy por empresa
 * (`tenant_select_sst_programas`, path `<empresa_id>/...`). */
export const BUCKET_SST = 'sst-programas';

/** Tempo de vida da URL assinada, igual ao resto do repo (5 min). */
const SEGUNDOS_URL = 300;

export async function listarOrdensServico(empresaId: string): Promise<OrdemServicoSst[]> {
  const { data, error } = await supabase
    .from('sst_ordens_servico')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listarLaudosLtcat(empresaId: string): Promise<LaudoLtcat[]> {
  const { data, error } = await supabase
    .from('sst_ltcat_laudos')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** URL assinada para baixar o PDF já emitido. A edge devolve uma URL de 5 min
 * no momento da geração; depois disso só este caminho recupera o documento. */
export async function urlDocumentoSst(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET_SST).createSignedUrl(path, SEGUNDOS_URL);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Não foi possível gerar o link do documento.');
  return data.signedUrl;
}

export interface CargoOpcao {
  id: string;
  nome: string;
}

export interface ColaboradorOpcao {
  id: string;
  nome_completo: string;
}

export interface EpiOpcao {
  id: string;
  nome: string;
  ca: string | null;
}

export async function listarCargosDaEmpresa(empresaId: string): Promise<CargoOpcao[]> {
  const { data, error } = await supabase.from('cargos').select('id, nome').eq('empresa_id', empresaId).order('nome');
  if (error) throw error;
  return (data ?? []) as CargoOpcao[];
}

export async function listarColaboradoresDaEmpresa(empresaId: string): Promise<ColaboradorOpcao[]> {
  const { data, error } = await supabase
    .from('v_colaboradores_pii_projetada')
    .select('id, nome_completo')
    .eq('empresa_id', empresaId)
    .neq('status', 'desligado')
    .order('nome_completo');
  if (error) throw error;
  return (data ?? []).filter((c): c is ColaboradorOpcao => !!c.id && !!c.nome_completo);
}

export async function listarRiscosDaEmpresa(empresaId: string): Promise<RiscoAmbiental[]> {
  const { data, error } = await supabase
    .from('sst_riscos_ambientais')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('agente');
  if (error) throw error;
  return data ?? [];
}

export async function listarEpisDaEmpresa(empresaId: string): Promise<EpiOpcao[]> {
  const { data, error } = await supabase.from('epis').select('id, nome, ca').eq('empresa_id', empresaId).order('nome');
  if (error) throw error;
  return (data ?? []) as EpiOpcao[];
}

/** Tipo de agente aceito por `LTCATSchema.agentes_nocivos[].tipo` na edge. */
export type TipoAgenteNocivo = 'fisico' | 'quimico' | 'biologico' | 'ergonomico';

/** `CATEGORIAS_RISCO` do cadastro usa acento e maiúscula ('Físico'); a edge
 * aceita só o enum sem acento. 'Acidente' não tem equivalente no LTCAT, então
 * o agente vai sem `tipo` em vez de ser classificado errado. */
export function tipoAgenteDaCategoria(categoria: string | null): TipoAgenteNocivo | undefined {
  switch ((categoria ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()) {
    case 'fisico':
      return 'fisico';
    case 'quimico':
      return 'quimico';
    case 'biologico':
      return 'biologico';
    case 'ergonomico':
      return 'ergonomico';
    default:
      return undefined;
  }
}

/** Risco do inventário → item de `OSSchema.riscos`. */
export function riscoParaItemOs(risco: RiscoAmbiental): { tipo: string; descricao: string; nivel?: string } {
  const nivel = risco.intensidade_concentracao ?? undefined;
  return {
    tipo: risco.categoria ?? 'Não classificado',
    descricao: risco.agente,
    ...(nivel ? { nivel } : {}),
  };
}

/** Risco do inventário → item de `LTCATSchema.agentes_nocivos`. */
export function riscoParaAgenteNocivo(risco: RiscoAmbiental): {
  agente: string;
  tipo?: TipoAgenteNocivo;
  limite_tolerancia?: string;
  medicao?: string;
  tecnica_medicao?: string;
} {
  const tipo = tipoAgenteDaCategoria(risco.categoria);
  return {
    agente: risco.agente,
    ...(tipo ? { tipo } : {}),
    ...(risco.limite_tolerancia ? { limite_tolerancia: risco.limite_tolerancia } : {}),
    ...(risco.intensidade_concentracao ? { medicao: risco.intensidade_concentracao } : {}),
    ...(risco.tecnica_utilizada ? { tecnica_medicao: risco.tecnica_utilizada } : {}),
  };
}

/** Uma medida de controle por linha, sem linhas vazias. */
export function medidasDoTexto(texto: string): string[] {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}
