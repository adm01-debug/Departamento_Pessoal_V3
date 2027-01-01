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

/** Nome por trás de um código: pessoa pelo id, item de lista por "campo:id". */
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
const DA_EMPRESA = {
  cargo_id: 'cargos',
  centro_custo_id: 'centros_custo',
  jornada_id: 'jornadas',
  local_trabalho_id: 'locais_trabalho',
  time_id: 'times',
} as const;
/** Listas gerais, iguais para todas as empresas. */
const GERAIS = {
  categoria_trabalhador_id: 'categorias_trabalhador',
  genero_documento_id: 'generos_documento',
  nacionalidade_id: 'nacionalidades',
  tipo_pagamento_id: 'tipos_pagamento',
  tipo_salario_id: 'tipos_salario',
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
    const guardar = (campo: string, linhas: { id: string | number; nome: string | null }[]) => {
      for (const linha of linhas) if (linha.nome) nomes[`${campo}:${linha.id}`] = linha.nome;
    };
    const presentes = <T extends object>(listas: T) =>
      (Object.keys(listas) as (keyof T & string)[]).filter((campo) => campos.includes(campo));

    await Promise.all([
      ...presentes(DA_EMPRESA).map(async (campo) =>
        guardar(
          campo,
          await lerTudo<{ id: string; nome: string }>((de, ate) =>
            supabase.from(DA_EMPRESA[campo]).select('id, nome').eq('empresa_id', empresaId).order('id').range(de, ate)
          )
        )
      ),
      ...presentes(GERAIS).map(async (campo) =>
        guardar(
          campo,
          await lerTudo<{ id: number; nome: string }>((de, ate) =>
            supabase.from(GERAIS[campo]).select('id, nome').order('id').range(de, ate)
          )
        )
      ),
      ...(campos.includes('empregador_id')
        ? [
            lerTudo<{ id: string; razao_social: string; cnpj: string | null }>((de, ate) =>
              supabase.from('empresas').select('id, razao_social, cnpj').order('id').range(de, ate)
            ).then((empresas) =>
              guardar(
                'empregador_id',
                empresas.map((e) => ({ id: e.id, nome: [e.razao_social, e.cnpj].filter(Boolean).join(', CNPJ ') }))
              )
            ),
          ]
        : []),
    ]);
    return nomes;
  },

  /**
   * Registra a escolha do RH. Quem escolheu e quando ficam gravados pelo banco, que
   * também atualiza o cadastro e recusa quem não é do RH. Devolve falso quando a escolha
   * ficou só registrada, sem mudar o cadastro.
   */
  async resolver(escolha: {
    id: string;
    origem: string;
    /** valor de um candidato que veio em `valores`, para escolher uma origem que nao trouxe valor proprio */
    valor?: string;
    observacao?: string;
  }): Promise<boolean> {
    const { data, error } = await supabase.rpc('colaborador_conferencia_resolver', {
      _conferencia_id: escolha.id,
      _origem: escolha.origem,
      ...(escolha.valor ? { _valor: escolha.valor } : {}),
      ...(escolha.observacao ? { _observacao: escolha.observacao } : {}),
    });
    if (error) throw error;
    return (data as { aplicado_no_cadastro?: boolean } | null)?.aplicado_no_cadastro === true;
  },
};
