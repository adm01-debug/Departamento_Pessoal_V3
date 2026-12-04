import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Info, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { EmprestimoItem } from '@/types/descontos';

/** Campos editáveis do empréstimo, no formato textual usado pelo formulário. */
export interface EmprestimoFormState {
  colaborador_id: string;
  instituicao_financeira: string;
  valor_total: string;
  numero_parcelas: string;
  data_inicio: string;
}

/** Parcela ativa que consome margem do colaborador. */
export interface ParcelaAtivaEmprestimo {
  id: string;
  colaborador_id: string;
  valor_parcela: number;
  status: string | null;
}

/**
 * Edição (QA 173): só enquanto nenhuma parcela foi paga. Depois disso, mudar valor
 * ou prazo reescreveria um desconto já aplicado em holerite fechado.
 */
export function podeEditarEmprestimo(e: Pick<EmprestimoItem, 'status' | 'parcelas_pagas'>): boolean {
  return e.status === 'ativo' && (e.parcelas_pagas ?? 0) === 0;
}

/** Motivo exibido no tooltip quando o lápis está desabilitado. */
export function motivoBloqueioEdicaoEmprestimo(e: Pick<EmprestimoItem, 'status' | 'parcelas_pagas'>): string {
  if (e.status !== 'ativo') return 'Empréstimo encerrado: não há o que corrigir';
  return 'Já tem parcela descontada em folha: cancele e lance de novo';
}

const numeroParaTexto = (v: number | null | undefined) => (v == null ? '' : String(v));

/** Preenche o formulário a partir do empréstimo existente. */
export function emprestimoParaForm(e: {
  colaborador_id?: string | null;
  instituicao_financeira?: string | null;
  valor_total?: number | null;
  numero_parcelas?: number | null;
  data_inicio?: string | null;
}): EmprestimoFormState {
  return {
    colaborador_id: e.colaborador_id ?? '',
    instituicao_financeira: e.instituicao_financeira ?? '',
    valor_total: numeroParaTexto(e.valor_total),
    numero_parcelas: numeroParaTexto(e.numero_parcelas),
    data_inicio: e.data_inicio ?? '',
  };
}

/**
 * Margem consignável de um colaborador para um valor/prazo em digitação.
 * `excluirEmprestimoId` tira da conta as parcelas do próprio empréstimo em edição.
 */
export function useMargemConsignavel(
  form: { colaborador_id: string; valor_total: string; numero_parcelas: string },
  parcelas: ParcelaAtivaEmprestimo[],
  margemTela: number,
  excluirEmprestimoId?: string | null
) {
  const {
    data: colaboradorData,
    isSuccess: colaboradorCarregado,
    isError: erroColaborador,
  } = useQuery({
    queryKey: ['colaborador-margin', form.colaborador_id],
    queryFn: async () => {
      if (!form.colaborador_id) return null;
      const { data, error } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('salario_proj')
        .eq('id', form.colaborador_id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!form.colaborador_id,
  });

  const parcelasAtivas = useMemo(
    () =>
      parcelas
        .filter((e) => e.id !== excluirEmprestimoId && e.colaborador_id === form.colaborador_id && e.status === 'ativo')
        .reduce((acc, e) => acc + Number(e.valor_parcela || 0), 0),
    [parcelas, excluirEmprestimoId, form.colaborador_id]
  );

  const semSalario = colaboradorCarregado && !colaboradorData?.salario_proj;

  const marginData = useMemo(() => {
    // Sem salário base não há como calcular a margem: bloqueia em vez de liberar.
    if (!colaboradorData?.salario_proj) return { margin: 0, percent: 0, isValid: false };
    const valor_parcela = Number(form.valor_total) / (Number(form.numero_parcelas) || 1);
    const margin = colaboradorData.salario_proj * margemTela;
    const comprometido = parcelasAtivas + valor_parcela;
    const currentPercent = (comprometido / colaboradorData.salario_proj) * 100;

    return {
      margin,
      percent: currentPercent,
      isValid: comprometido <= margin,
    };
  }, [colaboradorData, form.valor_total, form.numero_parcelas, parcelasAtivas, margemTela]);

  const prazo = Number(form.numero_parcelas);
  const total = Number(form.valor_total);
  // numeric(12,2) no banco: parcela abaixo de 1 centavo arredonda para 0 e viola a CHECK
  const valoresValidos = total >= 0.01 && Number.isInteger(prazo) && prazo >= 1 && total / prazo >= 0.01;

  return {
    marginData,
    parcelasAtivas,
    colaboradorCarregado,
    erroColaborador,
    semSalario,
    valoresValidos,
    podeSalvar: marginData.isValid && valoresValidos && !!form.colaborador_id,
  };
}

