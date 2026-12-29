import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type Diferenca = Tables<'colaboradores_conferencia'>;

/** Situação do cadastro de cada pessoa: o que falta para ativar e para completar. */
export interface SituacaoCadastro {
  colaborador_id: string;
  nome_completo: string;
  status: string;
  cadastro_incompleto: boolean;
  falta_para_ativar: string[];
  falta_completar: string[];
  conferencias_pendentes: number;
}

/** Nome de quem ou do que está por trás de um código guardado no cadastro. */
export type NomesPorId = Record<string, string>;

const PAGINA = 1000; // teto da ponte por consulta

type Resposta<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/** Lê todas as páginas: passar do teto não pode esconder pessoa da conferência. */
async function lerTudo<T>(pagina: (de: number, ate: number) => Resposta<T>): Promise<T[]> {
  const tudo: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await pagina(de, de + PAGINA - 1);
    if (error) throw error;
    tudo.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGINA) return tudo;
  }
}

/** Campos do cadastro que guardam um código e a lista onde está o nome. */
const LISTAS = {
  cargo_id: 'cargos',
  jornada_id: 'jornadas',
  centro_custo_id: 'centros_custo',
  time_id: 'times',
} as const;

export const conferenciaCadastroService = {
  listarDiferencas: (empresaId: string) =>
    lerTudo<Diferenca>((de, ate) =>
      supabase
        .from('colaboradores_conferencia')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('aberta_em')
        .order('id')
        .range(de, ate)
    ),

  listarSituacoes: (empresaId: string) =>
    lerTudo<SituacaoCadastro>((de, ate) =>
      supabase
        .from('vw_colaboradores_situacao_cadastro')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('nome_completo')
        .order('colaborador_id')
        .range(de, ate)
    ),

  /** Só consulta as listas que aparecem nas diferenças. */
  async nomesDasListas(campos: string[], empresaId: string): Promise<NomesPorId> {
    const nomes: NomesPorId = {};
    await Promise.all(
      (Object.keys(LISTAS) as (keyof typeof LISTAS)[])
        .filter((campo) => campos.includes(campo))
        .map(async (campo) => {
          const linhas = await lerTudo<{ id: string; nome: string }>((de, ate) =>
            supabase.from(LISTAS[campo]).select('id, nome').eq('empresa_id', empresaId).order('id').range(de, ate)
          );
          for (const linha of linhas) nomes[linha.id] = linha.nome;
        })
    );
    return nomes;
  },

  /**
   * Registra a escolha do RH. Quem escolheu e quando ficam gravados pelo banco, que
   * também atualiza o cadastro e recusa quem não é do RH.
   */
  async resolver(escolha: { id: string; origem: string; valor?: string; observacao?: string }): Promise<void> {
    const { error } = await supabase.rpc('colaborador_conferencia_resolver', {
      _conferencia_id: escolha.id,
      _origem: escolha.origem,
      ...(escolha.valor ? { _valor: escolha.valor } : {}),
      ...(escolha.observacao ? { _observacao: escolha.observacao } : {}),
    });
    if (error) throw error;
  },
};
