import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

/** Espelho de ponto assinado digitalmente (hash SHA-256 do canonical JSON das
 * batidas da competência). Gravado pela RPC `assinar_espelho_ponto`. */
export type EspelhoAssinado = Tables<'ponto_espelhos_assinados'>;

/** Revogação de uma assinatura, gravada pela RPC `revogar_espelho_ponto`.
 * A linha nunca é apagada: é a evidência de quem revogou e por quê. */
export type EspelhoRevogacao = Tables<'ponto_espelhos_revogacoes'>;

export interface ColaboradorEspelhoAssinado {
  id: string;
  nome_completo: string;
}

/** Retorno da RPC `verificar_espelho_ponto`: compara o hash gravado na
 * assinatura com o hash recalculado agora sobre as batidas atuais. */
export interface VerificacaoEspelho {
  espelho_id: string;
  hash_original: string | null;
  hash_atual: string | null;
  integro: boolean;
  assinado_em: string | null;
  total_batidas_original: number | null;
  total_batidas_atual: number | null;
  revogado: boolean;
}

export async function listarEspelhosAssinados(empresaId: string): Promise<EspelhoAssinado[]> {
  const { data, error } = await supabase
    .from('ponto_espelhos_assinados')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** Revogações dos espelhos informados. Sem ids, não consulta: `in()` com lista
 * vazia devolve tudo o que a RLS permite, que não é o que a tela pede. */
export async function listarRevogacoes(espelhoIds: string[]): Promise<EspelhoRevogacao[]> {
  if (espelhoIds.length === 0) return [];
  const { data, error } = await supabase
    .from('ponto_espelhos_revogacoes')
    .select('*')
    .in('espelho_id', espelhoIds)
    .order('revogado_em', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listarColaboradoresAtivos(empresaId: string): Promise<ColaboradorEspelhoAssinado[]> {
  const { data, error } = await supabase
    .from('v_colaboradores_pii_projetada')
    .select('id, nome_completo')
    .eq('empresa_id', empresaId)
    .neq('status', 'desligado')
    .order('nome_completo');
  if (error) throw error;
  return (data ?? []).filter((c): c is ColaboradorEspelhoAssinado => !!c.id && !!c.nome_completo);
}

/** Recalcula o hash e diz se as batidas mudaram depois da assinatura. */
export async function verificarEspelho(espelhoId: string): Promise<VerificacaoEspelho> {
  const { data, error } = await supabase.rpc('verificar_espelho_ponto', { _espelho_id: espelhoId });
  if (error) throw error;
  if (!data) throw new Error('A verificação não devolveu resultado.');
  return data as unknown as VerificacaoEspelho;
}

/** Mínimo que a RPC exige no motivo (`length(trim(_motivo)) < 5` levanta
 * exceção no banco); validar antes evita o round-trip e dá mensagem em PT-BR. */
export const MOTIVO_REVOGACAO_MIN = 5;

/**
 * Revoga a assinatura. Só `admin` passa: a própria RPC levanta
 * "Apenas administradores podem revogar assinaturas".
 */
export async function revogarEspelho(espelhoId: string, motivo: string): Promise<void> {
  if (motivo.trim().length < MOTIVO_REVOGACAO_MIN) {
    throw new Error(`O motivo da revogação precisa de pelo menos ${MOTIVO_REVOGACAO_MIN} caracteres.`);
  }
  const { error } = await supabase.rpc('revogar_espelho_ponto', {
    _espelho_id: espelhoId,
    _motivo: motivo.trim(),
    _user_agent: navigator.userAgent.slice(0, 500),
  });
  if (error) throw error;
}

/** `2026-11-01` ou `2026-11` → `11/2026`. */
export function competenciaBr(competencia: string | null): string {
  if (!competencia) return '—';
  const m = /^(\d{4})-(\d{2})/.exec(competencia);
  return m ? `${m[2]}/${m[1]}` : competencia;
}

export type SituacaoEspelho = 'revogado' | 'assinado' | 'pendente';

/** `revogado_em` preenchido vence qualquer status; sem hash não há assinatura. */
export function situacaoDoEspelho(e: Pick<EspelhoAssinado, 'revogado_em' | 'hash_sha256'>): SituacaoEspelho {
  if (e.revogado_em) return 'revogado';
  return e.hash_sha256 ? 'assinado' : 'pendente';
}
