import { aliquotasPatronais, type EncargosEmpresa } from '@/lib/encargosPatronais';
import { parseAlertaCalculo, type AlertaCalculoFolha } from '@/components/folha/alertaCalculoFolha';
import { tabelasProvisoriasDe } from '@/utils/folha/folhaProvisoria';
import { divisoresUsados } from '@/utils/folha/divisorHora';
import type { DivisorPorData } from '@/calculators/tabelas';

export interface FolhaItemResumo {
  folha_id: string;
  total_proventos: number | null;
  total_descontos: number | null;
  inss_mes: number | null;
  fgts_mes: number | null;
  irrf_mes: number | null;
  detalhes?: unknown;
}

export interface FolhaCabecalhoResumo {
  id: string;
  status: string;
  /** jsonb gravado pelo gatilho trigger_alerta_divergencia. */
  alerta_calculo?: unknown;
  folha_itens: FolhaItemResumo[] | null;
}

export interface FolhaResumo {
  id?: string;
  colaboradores: number;
  totalProventos: number;
  totalDescontos: number;
  liquido: number;
  inss: number;
  fgts: number;
  irrf: number;
  custoTotalEmpresa: number;
  status: Record<string, string>;
  alertaCalculo: AlertaCalculoFolha | null;
  /** Tabelas que faltavam no cálculo: enquanto houver alguma, a folha não fecha. */
  tabelasProvisorias: string[];
  /** Divisor da hora gravado no cálculo, com o início de cada um. Vazio: folha antiga, sem o registro. */
  divisorHora: DivisorPorData[];
  /** Pessoas com férias pedidas no mês e não aprovadas, e com recibo sem pagamento registrado. */
  feriasSemAprovacao: number;
  feriasSemPagamento: number;
  /** Pessoas cujos descontos passaram do que têm a receber. */
  liquidosNegativos: number;
}

const feriasDe = (detalhes: unknown) =>
  (detalhes as { ferias?: { semAprovacao?: boolean; semPagamento?: boolean } } | null)?.ferias;

const sum = (items: FolhaItemResumo[], key: keyof FolhaItemResumo): number =>
  items.reduce((total, item) => {
    const value = item[key];
    return total + (typeof value === 'number' ? value : 0);
  }, 0);

/**
 * Derives the dashboard aggregate from the one, already tenant-scoped payroll
 * header. Keeping this pure prevents a relationship filter from accidentally
 * aggregating item rows outside the selected empresa/competência.
 */
export function buildFolhaResumo(folha: FolhaCabecalhoResumo | null, empresa?: EncargosEmpresa | null): FolhaResumo {
  const items = folha?.folha_itens ?? [];
  const colaboradores = items.length;
  const totalProventos = sum(items, 'total_proventos');
  const totalDescontos = sum(items, 'total_descontos');
  const inss = sum(items, 'inss_mes');
  const irrf = sum(items, 'irrf_mes');
  const fgts = sum(items, 'fgts_mes');
  const hasData = colaboradores > 0;

  return {
    id: folha?.id,
    colaboradores,
    totalProventos,
    totalDescontos,
    inss,
    fgts,
    irrf,
    liquido: totalProventos - totalDescontos,
    // Etapa 107 / item folha-paga-0327: a alíquota vem do cadastro da empresa
    // (regime, RAT, FAP, terceiros) em vez dos 27,8% fixos de antes.
    custoTotalEmpresa: totalProventos + totalProventos * aliquotasPatronais(empresa).total + fgts,
    status: {
      ponto: hasData ? 'importado' : 'pendente',
      lancamentos: hasData ? 'conferido' : 'pendente',
      beneficios: hasData ? 'processado' : 'pendente',
      calculo: hasData ? 'executado' : 'pendente',
      conferencia: 'pendente',
      fechamento: folha?.status ?? 'aberto',
    },
    alertaCalculo: parseAlertaCalculo(folha?.alerta_calculo),
    tabelasProvisorias: [...new Set(items.flatMap((i) => tabelasProvisoriasDe(i.detalhes)))],
    divisorHora: divisoresUsados(items.map((i) => i.detalhes)),
    feriasSemAprovacao: items.filter((i) => feriasDe(i.detalhes)?.semAprovacao).length,
    feriasSemPagamento: items.filter((i) => feriasDe(i.detalhes)?.semPagamento).length,
    liquidosNegativos: items.filter((i) => Number(i.total_proventos) < Number(i.total_descontos)).length,
  };
}

/**
 * Estados de `folhas_pagamento.status` (enum `status_folha`) em que a folha
 * ainda pode ser encerrada. É a mesma regra que `folhaPagamentoService.fecharFolha`
 * aplica antes de chamar a edge `fechar-folha`; duplicá-la aqui serve só para a
 * tela não oferecer um botão que o serviço vai recusar.
 */
export const STATUS_ENCERRAVEIS = ['aberta', 'calculada'] as const;

/** Único estado em que a edge `reabrir-folha` aceita a reabertura. */
export const STATUS_REABRIVEL = 'fechada';

/** `true` quando "Encerrar" deve ficar habilitado. */
export function podeEncerrarFolha(statusFechamento?: string | null): boolean {
  return (STATUS_ENCERRAVEIS as readonly string[]).includes(statusFechamento ?? '');
}

/** `true` quando a reabertura deve ser oferecida. */
export function podeReabrirFolha(statusFechamento?: string | null): boolean {
  return statusFechamento === STATUS_REABRIVEL;
}
