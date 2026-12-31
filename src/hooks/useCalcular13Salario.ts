import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { montarPayload13Salario } from './calculo13Payload';

interface Dados13Salario {
  colaboradorId: string;
  salario: number;
  mediaVariaveis: number;
  dataAdmissao: string;
  anoReferencia: number;
  parcela: 1 | 2;
  mesesAfastamento: number;
  dependentesIRRF: number;
  pensaoAlimenticia: number;
  primeiraParcelaPaga?: number;
}

interface Resultado13Salario {
  colaboradorId: string;
  anoReferencia: number;
  parcela: number;
  avos: number;
  proventos: {
    salarioBase: number;
    mediaVariaveis: number;
    valorBruto: number;
    valorParcela: number;
  };
  descontos: {
    inss: number;
    irrf: number;
    pensaoAlimenticia: number;
    adiantamento1Parcela: number;
    totalDescontos: number;
  };
  liquido: number;
  dataLimitePagamento: string;
  /** Tabelas ainda não publicadas: o valor é provisório. */
  tabelasProvisorias: string[];
}

/** Corpo de `resultado` como a edge devolve (snake_case). */
interface RespostaEdge {
  colaborador_id: string;
  competencia: string;
  parcela: string;
  avos: number;
  proventos?: { salario_base: number; media_variaveis: number; valor_bruto_integral: number; valor_parcela: number };
  descontos?: {
    inss: number;
    irrf: number;
    pensao_alimenticia: number;
    adiantamento_1_parcela: number;
    total: number;
  };
  liquido: number;
  data_limite_pagamento?: string;
  tabelas_provisorias?: string[];
}

/**
 * Traduz a resposta da edge. A tela lia os nomes em camelCase, que a edge nunca
 * devolveu: a simulação quebrava ao mostrar o resultado.
 */
export function lerResultado13(r: RespostaEdge): Resultado13Salario {
  return {
    colaboradorId: r.colaborador_id,
    anoReferencia: Number(r.competencia?.slice(0, 4)),
    parcela: Number(r.parcela) || 0,
    avos: r.avos,
    proventos: {
      salarioBase: r.proventos?.salario_base ?? 0,
      mediaVariaveis: r.proventos?.media_variaveis ?? 0,
      valorBruto: r.proventos?.valor_bruto_integral ?? 0,
      valorParcela: r.proventos?.valor_parcela ?? 0,
    },
    descontos: {
      inss: r.descontos?.inss ?? 0,
      irrf: r.descontos?.irrf ?? 0,
      pensaoAlimenticia: r.descontos?.pensao_alimenticia ?? 0,
      adiantamento1Parcela: r.descontos?.adiantamento_1_parcela ?? 0,
      totalDescontos: r.descontos?.total ?? 0,
    },
    liquido: r.liquido,
    dataLimitePagamento: r.data_limite_pagamento ?? '',
    tabelasProvisorias: r.tabelas_provisorias ?? [],
  };
}

export function useCalcular13Salario() {
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<Resultado13Salario | null>(null);

  const calcular = async (dados: Dados13Salario, empresaId?: string | null) => {
    setLoading(true);
    setResultado(null);
    try {
      const { data, error } = await supabase.functions.invoke('calcular-13-salario', {
        // folha-paga-0020: a edge valida snake_case; mandar o objeto da tela
        // (camelCase, sem empresa_id) dava 400 em toda simulação.
        body: montarPayload13Salario(dados, empresaId),
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Erro no cálculo');
      const lido = lerResultado13(data.resultado as RespostaEdge);
      setResultado(lido);
      toast.success(`13º Salário (${dados.parcela}ª parcela) calculado!`);
      return lido;
    } catch (err) {
      // Prefixo de contexto ajuda o usuário a saber qual operação falhou.
      toast.error(`Erro ao calcular 13º: ${safeErrorMessage(err, 'tente novamente.')}`);
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { calcular, loading, resultado };
}

export type { Dados13Salario, Resultado13Salario };
