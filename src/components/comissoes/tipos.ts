export interface ComissaoColaborador {
  colaborador_id: string;
  nome: string;
  cargo: string;
  percentual: number;
  origem: 'pessoa' | 'cargo' | 'padrao_empresa' | 'padrao_sistema';
  vigencia_inicio: string | null;
}

export interface ComissaoRegra {
  id: string;
  escopo: 'cargo' | 'colaborador';
  alvo_id: string;
  alvo_nome: string | null;
  percentual: number;
  vigencia_inicio: string;
  vigencia_fim: string | null;
  situacao: 'vigente' | 'futura' | 'encerrada' | 'cancelada';
  motivo: string | null;
  criado_por_email: string | null;
  criado_em: string;
  encerrado_por_email: string | null;
  arquivado_por_email: string | null;
}

export const ORIGEM_LABEL: Record<ComissaoColaborador['origem'], string> = {
  pessoa: 'Regra da pessoa',
  cargo: 'Regra do cargo',
  padrao_empresa: 'Padrão',
  padrao_sistema: 'Padrão',
};

// O prefixo 'parametros-comissao' faz o salvamento do padrão (ComissaoConfigTab)
// recarregar também estas listas.
export const chaveComissao = (parte: 'por-colaborador' | 'regras', empresaId?: string) =>
  ['parametros-comissao', parte, empresaId] as const;

export const formatarData = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '—');
export const formatarTaxa = (n: number) => `${Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 3 })}%`;
