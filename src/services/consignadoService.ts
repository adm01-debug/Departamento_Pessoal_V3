import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

/** Empréstimo consignado contratado. Criado só pela edge function
 * `emprestimo-consignado`, que calcula a parcela (Tabela Price em centavos) e
 * barra contratação acima da margem consignável. */
export type Consignado = Tables<'emprestimos_consignados'>;

export interface ConsignadoComColaborador extends Consignado {
  colaborador_nome: string;
}

export interface ColaboradorConsignado {
  id: string;
  nome_completo: string;
  salario_base: number | null;
}

/** Percentual do salário que a edge function usa como teto
 * (`MARGEM_CONSIGNAVEL_PCT` em `supabase/functions/emprestimo-consignado/index.ts`). */
export const MARGEM_CONSIGNAVEL_PCT = 35;

export const STATUS_CONSIGNADO = ['ativo', 'quitado', 'suspenso', 'cancelado'] as const;
export type StatusConsignado = (typeof STATUS_CONSIGNADO)[number];

export const ROTULO_STATUS: Record<StatusConsignado, string> = {
  ativo: 'Ativo',
  quitado: 'Quitado',
  suspenso: 'Suspenso',
  cancelado: 'Cancelado',
};

export async function listarConsignados(empresaId: string): Promise<ConsignadoComColaborador[]> {
  const { data, error } = await supabase
    .from('emprestimos_consignados')
    .select('*, colaborador:colaboradores(nome_completo)')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  return (data ?? []).map((linha) => {
    const { colaborador, ...resto } = linha as Consignado & {
      colaborador: { nome_completo: string | null } | null;
    };
    return { ...resto, colaborador_nome: colaborador?.nome_completo ?? '—' };
  });
}

/** Ativos da empresa com salário: só eles podem contratar — a edge recusa
 * colaborador inativo (422 INACTIVE_EMPLOYEE) e salário <= 0 (422 INVALID_SALARY). */
export async function listarColaboradoresParaConsignado(empresaId: string): Promise<ColaboradorConsignado[]> {
  const { data, error } = await supabase
    .from('colaboradores')
    .select('id, nome_completo, salario_base')
    .eq('empresa_id', empresaId)
    .eq('status', 'ativo')
    .order('nome_completo');
  if (error) throw error;
  return (data ?? [])
    .filter((c) => !!c.id && !!c.nome_completo)
    .map((c) => ({ id: c.id, nome_completo: c.nome_completo, salario_base: c.salario_base ?? null }));
}

/** Convênios ativos da empresa (opcional na contratação). */
export async function listarConveniosAtivos(empresaId: string): Promise<{ id: string; nome: string }[]> {
  const { data, error } = await supabase
    .from('convenios')
    .select('id, nome')
    .eq('empresa_id', empresaId)
    .eq('ativo', true)
    .order('nome');
  if (error) throw error;
  return (data ?? []).filter((c): c is { id: string; nome: string } => !!c.id && !!c.nome);
}

/**
 * Soma das parcelas dos empréstimos ativos do colaborador — a mesma conta que
 * a edge function faz antes de aprovar. Serve para a tela mostrar quanto da
 * margem já está comprometido; a decisão continua sendo do servidor.
 */
export function margemComprometida(consignados: Consignado[], colaboradorId: string): number {
  return consignados
    .filter((c) => c.colaborador_id === colaboradorId && c.status === 'ativo')
    .reduce((acc, c) => acc + Number(c.valor_parcela ?? 0), 0);
}

export function margemMaxima(salarioBase: number | null): number {
  return (Number(salarioBase ?? 0) * MARGEM_CONSIGNAVEL_PCT) / 100;
}

/** `parcelas_pagas / numero_parcelas` em percentual inteiro. */
export function progressoParcelas(c: Pick<Consignado, 'parcelas_pagas' | 'numero_parcelas'>): number {
  if (!c.numero_parcelas) return 0;
  return Math.round(((c.parcelas_pagas ?? 0) / c.numero_parcelas) * 100);
}

/**
 * Registra uma parcela paga. Ao chegar na última, o empréstimo vira `quitado`
 * no mesmo UPDATE: deixar `ativo` com todas as parcelas pagas manteria a
 * margem do colaborador bloqueada para sempre.
 */
export async function registrarParcelaPaga(c: Consignado): Promise<void> {
  const pagas = (c.parcelas_pagas ?? 0) + 1;
  if (pagas > c.numero_parcelas) {
    throw new Error('Todas as parcelas já foram registradas.');
  }
  const { error } = await supabase
    .from('emprestimos_consignados')
    .update({ parcelas_pagas: pagas, status: pagas === c.numero_parcelas ? 'quitado' : c.status })
    .eq('id', c.id);
  if (error) throw error;
}

export async function alterarStatusConsignado(id: string, status: StatusConsignado): Promise<void> {
  const { error } = await supabase.from('emprestimos_consignados').update({ status }).eq('id', id);
  if (error) throw error;
}
