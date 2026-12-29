import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { parsePgIntervalToHours } from '@/utils/pgInterval';
import type { Tables, Insertable } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';
import { motivoDeNaoDecidir, QUEM_DECIDE } from '@/utils/quemDecide';

/**
 * Lançamento da empresa com o cabeçalho do colaborador embutido — o extrato e os
 * agregados da tela de Banco de Horas precisam de nome/departamento/cargo/foto
 * sem uma segunda consulta por linha.
 */
export type RegistroBancoHorasDaEmpresa = Tables<'banco_horas'> & {
  colaborador: Pick<Tables<'colaboradores'>, 'nome_completo' | 'departamento' | 'cargo' | 'foto_url'> | null;
};

/**
 * Item ponto-jorn-0247: `registrar` só filtrava colunas e checava empresa_id.
 * Datas inválidas, horas <= 0 (ou > 24) e tipos fora de crédito/débito
 * entravam no saldo e corrompiam o extrato do banco de horas.
 */
export const esquemaLancamentoBancoHoras = z.object({
  empresa_id: z.string().min(1, 'empresa_id obrigatório'),
  colaborador_id: z.string().min(1, 'colaborador_id obrigatório'),
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'data deve estar no formato AAAA-MM-DD')
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'data inválida'),
  tipo: z.enum(['credito', 'debito'], { message: 'tipo deve ser credito ou debito' }),
  horas: z
    .string()
    .regex(/^\d{1,2}:\d{2}(:\d{2})?$/, 'horas deve estar no formato HH:MM')
    .refine((v) => {
      const [h, m] = v.split(':').map(Number);
      return h < 24 && m < 60 && h * 60 + m > 0;
    }, 'horas deve ser maior que zero e menor que 24h'),
  /**
   * Etapa 124 do QA: natureza do crédito (50 = dia útil, 100 = domingo/feriado).
   * `null`/ausente = crédito legado, gravado antes da separação.
   */
  percentual_adicional: z
    .union([z.literal(50), z.literal(100), z.null()])
    .optional()
    .describe('Adicional da hora creditada'),
});

export const bancoHorasService = {
  async listarPorColaborador(colaboradorId: string, empresaId: string): Promise<Tables<'banco_horas'>[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('banco_horas')
      .select('*')
      .eq('colaborador_id', colaboradorId)
      .eq('empresa_id', empresaId)
      .order('data', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  /**
   * Lançamentos da empresa (com o colaborador embutido), para o extrato e os
   * agregados da tela de Banco de Horas. `limite` é teto de segurança da
   * consulta: a tela recorta por período em memória, sobre a base carregada.
   * Ordenação: `data` desc (ordem de leitura do extrato) e `created_at` desc como
   * desempate — é o que torna determinístico o "último `saldo_atual`" usado como
   * foto do saldo de cada pessoa.
   */
  async listarDaEmpresa(empresaId: string, limite = 2000): Promise<RegistroBancoHorasDaEmpresa[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('banco_horas')
      .select('*, colaborador:colaboradores_publicos(nome_completo, departamento, cargo, foto_url)')
      .eq('empresa_id', empresaId)
      .order('data', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limite);
    if (error) throw error;
    return (data || []) as unknown as RegistroBancoHorasDaEmpresa[];
  },

  /**
   * Saldo em horas decimais. A coluna `horas` é do tipo `interval` no Postgres —
   * o valor chega como texto ("1 day 02:00:00"), nunca como número, por isso o
   * parsing dedicado. Tipos desconhecidos são tratados como débito (conservador).
   */
  async getSaldo(colaboradorId: string, empresaId: string): Promise<number> {
    return (await bancoHorasService.getSaldoPorNatureza(colaboradorId, empresaId)).total;
  },

  /**
   * Etapa 124 do QA: o saldo é o mesmo total de antes (as telas não mudam),
   * mas separado pela natureza do crédito — é o que a folha precisa para pagar
   * 50% e 100% com o adicional certo (etapa 126).
   */
  async getSaldoPorNatureza(
    colaboradorId: string,
    empresaId: string
  ): Promise<{ total: number; adicional50: number; adicional100: number; legado: number }> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('banco_horas')
      .select('tipo, horas, percentual_adicional')
      .eq('colaborador_id', colaboradorId)
      .eq('empresa_id', empresaId);
    if (error) throw error;
    const porNatureza = { total: 0, adicional50: 0, adicional100: 0, legado: 0 };
    for (const item of data ?? []) {
      const horas = parsePgIntervalToHours(item.horas);
      const sinal = item.tipo === 'credito' ? 1 : -1;
      porNatureza.total += sinal * horas;
      // Débito não carrega natureza: ele abate o total e não entra na abertura
      // por percentual, senão a soma das três parcelas divergiria do total.
      if (item.tipo !== 'credito') continue;
      if (item.percentual_adicional === 50) porNatureza.adicional50 += horas;
      else if (item.percentual_adicional === 100) porNatureza.adicional100 += horas;
      else porNatureza.legado += horas;
    }
    return porNatureza;
  },

  async registrar(d: Insertable<'banco_horas'>): Promise<Tables<'banco_horas'> | null> {
    if (!d.empresa_id) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const validado = esquemaLancamentoBancoHoras.safeParse(d);
    if (!validado.success) {
      throw new Error(
        `Lançamento de banco de horas inválido: ${validado.error.issues[0]?.message ?? 'dados inválidos'}`
      );
    }
    const { data, error } = await supabase
      .from('banco_horas')
      .insert(validateTablePayload('banco_horas', d, 'bancoHorasService:banco_horas'))
      .select()
      .maybeSingle();
    if (error?.code === '42501')
      throw new Error(await motivoDeNaoDecidir(`Você não pode lançar neste banco de horas: ${QUEM_DECIDE}`));
    if (error) throw error;
    return data;
  },
};
