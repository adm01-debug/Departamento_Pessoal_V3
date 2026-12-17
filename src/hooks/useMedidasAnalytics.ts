import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { formatDateLocalISO } from '@/utils/dateLocal';
import { safeErrorMessage } from '@/utils/safeError';
import type {
  MedidasAnalyticsColaborador,
  MedidasAnalyticsGestor,
  MedidasAnalyticsHeatmapCelula,
  MedidasAnalyticsPeriodo,
  MedidasAnalyticsReincidencia,
  MedidasAnalyticsResumo,
  MedidasAnalyticsSetor,
} from '@/types/medidasAnalytics';

/**
 * ANALYTICS DE REINCIDÊNCIA de medidas disciplinares.
 *
 * Duas leituras, dois papéis distintos:
 *
 *  1. `rpc('medidas_analytics_reincidencia')` — panorama do que foi REGISTRADO na
 *     janela. A função é `SECURITY DEFINER` e só responde a `admin`/`rh`
 *     (migration 20261209200000_versiona_funcoes_orfas.sql:395-397); ela também
 *     NÃO filtra `status_workflow`, então os totais dela incluem rascunho e
 *     rejeitada. É o número de referência de "quanto se registrou".
 *
 *  2. `medidas_disciplinares` com `status_workflow = 'aplicada'` — a base da
 *     REINCIDÊNCIA. A regra de negócio é que só medida efetivamente aplicada
 *     conta; como a função do banco não distingue status (e DDL está fora do
 *     escopo desta entrega), a apuração por colaborador/setor/gestor e o heatmap
 *     da tela são derivados aqui, com os mesmos agrupamentos dos CTEs da função.
 *
 * `arquivada` NÃO entra: `medida_arquivar` sobrescreve o status
 * (canonical_schema.sql:6070-6073) e nada no banco registra que a medida já
 * esteve aplicada (`aplicado_por` existe na tabela mas nenhuma função grava).
 * Contá-la seria inferência.
 */

/** Único status que conta reincidência. */
export const STATUS_MEDIDA_APLICADA = 'aplicada';

/** A partir de quantas medidas aplicadas na janela o colaborador é caso de atenção. */
export const CASO_ATENCAO_MIN_MEDIDAS = 3;

/** Janela padrão da análise, em meses. */
export const JANELA_PADRAO_MESES = 12;

const SETOR_SEM = 'Sem setor';
const GESTOR_SEM = 'Sem gestor';

/** Linha crua de medida aplicada, com o colaborador embutido. */
export interface MedidaAplicadaLinha {
  id: string;
  tipo: string;
  gravidade: string | null;
  data_ocorrencia: string;
  status_workflow: string | null;
  colaborador_id: string;
  colaborador: {
    nome_completo?: string | null;
    departamento: string | null;
    gestor_ferias_id: string | null;
  } | null;
}

/** Apuração da reincidência sobre as medidas aplicadas da janela. */
export interface MedidasAnalyticsAplicado {
  resumo: MedidasAnalyticsResumo;
  porColaborador: MedidasAnalyticsColaborador[];
  porSetor: MedidasAnalyticsSetor[];
  porGestor: MedidasAnalyticsGestor[];
  heatmap: MedidasAnalyticsHeatmapCelula[];
  /** Colaboradores com `CASO_ATENCAO_MIN_MEDIDAS` ou mais medidas aplicadas. */
  casosAtencao: number;
}

/** Janela padrão: últimos `JANELA_PADRAO_MESES` meses até hoje. */
export function janelaPadrao(hoje: Date = new Date()): MedidasAnalyticsPeriodo {
  const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - JANELA_PADRAO_MESES, hoje.getDate());
  return { inicio: formatDateLocalISO(inicio), fim: formatDateLocalISO(hoje) };
}

/** Período só é aceito com as duas datas preenchidas e início menor ou igual ao fim. */
export function periodoValido(inicio: string, fim: string): boolean {
  if (!inicio || !fim) return false;
  return inicio <= fim;
}

/** Meses (`YYYY-MM`) cobertos pelo período, do mais antigo ao mais recente. */
export function mesesDoPeriodo(inicio: string, fim: string): string[] {
  if (!periodoValido(inicio, fim)) return [];
  const meses: string[] = [];
  const [anoInicio, mesInicio] = inicio.split('-').map(Number);
  const [anoFim, mesFim] = fim.split('-').map(Number);
  for (let ano = anoInicio, mes = mesInicio; ano * 12 + mes <= anoFim * 12 + mesFim;) {
    meses.push(`${ano}-${String(mes).padStart(2, '0')}`);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }
  return meses;
}

/** Acumulador dos cortes por setor e por gestor (mesmas colunas nos dois). */
interface AcumuladoGrupo {
  total: number;
  colaboradores_envolvidos: number;
  reincidentes: number;
  suspensoes: number;
  justas_causas: number;
}

function acumular(mapa: Map<string, AcumuladoGrupo>, chave: string, colaborador: MedidasAnalyticsColaborador): void {
  const atual = mapa.get(chave) ?? {
    total: 0,
    colaboradores_envolvidos: 0,
    reincidentes: 0,
    suspensoes: 0,
    justas_causas: 0,
  };
  atual.total += colaborador.total;
  atual.colaboradores_envolvidos += 1;
  atual.reincidentes += colaborador.reincidente ? 1 : 0;
  atual.suspensoes += colaborador.suspensao;
  atual.justas_causas += colaborador.justa_causa;
  mapa.set(chave, atual);
}

/**
 * Agrega as medidas APLICADAS da janela nos mesmos cortes da função do banco.
 * Linhas com qualquer outro `status_workflow` são descartadas aqui também (e não
 * só no filtro da consulta): é a regra de negócio, não um detalhe da query.
 */
export function agregarMedidasAplicadas(
  linhas: MedidaAplicadaLinha[],
  nomesGestores: Record<string, string> = {}
): MedidasAnalyticsAplicado {
  const aplicadas = linhas.filter((l) => l.status_workflow === STATUS_MEDIDA_APLICADA);

  const porColaborador = new Map<string, MedidasAnalyticsColaborador>();
  const heatmap = new Map<string, MedidasAnalyticsHeatmapCelula>();

  for (const linha of aplicadas) {
    const setor = linha.colaborador?.departamento?.trim() || SETOR_SEM;
    const gestorId = linha.colaborador?.gestor_ferias_id ?? null;
    const gestorNome = gestorId ? (nomesGestores[gestorId] ?? null) : null;

    const atual: MedidasAnalyticsColaborador = porColaborador.get(linha.colaborador_id) ?? {
      colaborador_id: linha.colaborador_id,
      nome_completo: linha.colaborador?.nome_completo ?? null,
      setor,
      gestor_nome: gestorNome,
      total: 0,
      advertencia_verbal: 0,
      advertencia_escrita: 0,
      suspensao: 0,
      justa_causa: 0,
      graves: 0,
      ultima_ocorrencia: null,
      reincidente: false,
    };

    atual.total += 1;
    if (linha.tipo === 'advertencia_verbal') atual.advertencia_verbal += 1;
    if (linha.tipo === 'advertencia_escrita') atual.advertencia_escrita += 1;
    if (linha.tipo === 'suspensao') atual.suspensao += 1;
    if (linha.tipo === 'justa_causa') atual.justa_causa += 1;
    if (linha.gravidade === 'grave') atual.graves += 1;
    if (!atual.ultima_ocorrencia || linha.data_ocorrencia > atual.ultima_ocorrencia) {
      atual.ultima_ocorrencia = linha.data_ocorrencia;
    }
    atual.reincidente = atual.total > 1;
    porColaborador.set(linha.colaborador_id, atual);

    const mes = linha.data_ocorrencia.slice(0, 7);
    const chaveHeatmap = `${mes}|${linha.tipo}`;
    const celula = heatmap.get(chaveHeatmap) ?? { mes, tipo: linha.tipo, total: 0 };
    celula.total += 1;
    heatmap.set(chaveHeatmap, celula);
  }

  const colaboradores = Array.from(porColaborador.values());

  const setores = new Map<string, AcumuladoGrupo>();
  const gestores = new Map<string, AcumuladoGrupo>();

  for (const c of colaboradores) {
    acumular(setores, c.setor, c);
    acumular(gestores, c.gestor_nome ?? GESTOR_SEM, c);
  }

  const resumo: MedidasAnalyticsResumo = {
    total_medidas: aplicadas.length,
    colaboradores_envolvidos: colaboradores.length,
    colaboradores_reincidentes: colaboradores.filter((c) => c.reincidente).length,
    total_suspensoes: colaboradores.reduce((soma, c) => soma + c.suspensao, 0),
    total_justas_causas: colaboradores.reduce((soma, c) => soma + c.justa_causa, 0),
  };

  return {
    resumo,
    // Mesma ordenação da função: total desc, empate pelo nome (nulo por último).
    porColaborador: [...colaboradores].sort(
      (a, b) => b.total - a.total || (a.nome_completo ?? '￿').localeCompare(b.nome_completo ?? '￿')
    ),
    porSetor: Array.from(setores.entries())
      .map(([setor, grupo]) => ({ setor, ...grupo }))
      .sort((a, b) => b.total - a.total || a.setor.localeCompare(b.setor)),
    porGestor: Array.from(gestores.entries())
      .map(([gestor_nome, grupo]) => ({ gestor_nome, ...grupo }))
      .sort((a, b) => b.total - a.total || a.gestor_nome.localeCompare(b.gestor_nome)),
    heatmap: Array.from(heatmap.values()).sort((a, b) => a.mes.localeCompare(b.mes) || a.tipo.localeCompare(b.tipo)),
    casosAtencao: colaboradores.filter((c) => c.total >= CASO_ATENCAO_MIN_MEDIDAS).length,
  };
}

export interface UseMedidasAnalyticsParams {
  empresaId?: string | null;
  inicio: string;
  fim: string;
  /**
   * Papel do usuário permite ver nome de colaborador. Quando `false` o nome nem
   * é pedido ao banco — a tela mostra só o agregado.
   */
  verNomes: boolean;
}

/** Nome do gestor sai de `colaboradores.gestor_ferias_id`, resolvido em lote. */
async function buscarNomesGestores(ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase.from('colaboradores_publicos').select('id, nome_completo').in('id', ids);
  if (error) throw error;
  const mapa: Record<string, string> = {};
  for (const gestor of data ?? []) mapa[gestor.id] = gestor.nome_completo;
  return mapa;
}

export function useMedidasAnalytics({ empresaId, inicio, fim, verNomes }: UseMedidasAnalyticsParams) {
  const periodoInvalido = !periodoValido(inicio, fim);
  const habilitado = !!empresaId && !periodoInvalido;

  /** Panorama registrado (todos os status) — exige admin/rh no banco. */
  const registrado = useQuery({
    queryKey: ['medidas-analytics-registrado', empresaId, inicio, fim],
    enabled: habilitado,
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async (): Promise<MedidasAnalyticsReincidencia> => {
      const { data, error } = await supabase.rpc('medidas_analytics_reincidencia', {
        p_empresa_id: empresaId as string,
        p_data_inicio: inicio,
        p_data_fim: fim,
      });
      if (error) throw error;
      return data as unknown as MedidasAnalyticsReincidencia;
    },
  });

  /** Reincidência: só medidas aplicadas. */
  const aplicado = useQuery({
    queryKey: ['medidas-analytics-aplicado', empresaId, inicio, fim, verNomes],
    enabled: habilitado,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<MedidasAnalyticsAplicado> => {
      const colunasColaborador = verNomes
        ? 'nome_completo, departamento, gestor_ferias_id'
        : 'departamento, gestor_ferias_id';
      const select =
        `id, tipo, gravidade, data_ocorrencia, status_workflow, colaborador_id, ` +
        `colaborador:colaboradores!medidas_disciplinares_colaborador_id_fkey(${colunasColaborador})`;

      const { data, error } = await supabase
        .from('medidas_disciplinares')
        .select(select)
        .eq('empresa_id', empresaId as string)
        .eq('status_workflow', STATUS_MEDIDA_APLICADA)
        .gte('data_ocorrencia', inicio)
        .lte('data_ocorrencia', fim)
        .order('data_ocorrencia', { ascending: false })
        .returns<MedidaAplicadaLinha[]>();
      if (error) throw error;

      const linhas = data ?? [];
      const idsGestores = Array.from(
        new Set(linhas.map((l) => l.colaborador?.gestor_ferias_id).filter((id): id is string => !!id))
      );
      return agregarMedidasAplicadas(linhas, await buscarNomesGestores(idsGestores));
    },
  });

  const meses = useMemo(() => mesesDoPeriodo(inicio, fim), [inicio, fim]);

  return {
    /** Reincidência apurada sobre as medidas aplicadas. */
    aplicado: aplicado.data,
    /** Retorno da RPC (todos os status); `undefined` se o papel não puder chamá-la. */
    registrado: registrado.data,
    // PostgREST devolve erro como objeto simples (não `Error`): `safeErrorMessage` lê os dois.
    erroRegistrado: registrado.error ? safeErrorMessage(registrado.error, 'motivo não informado pelo banco') : null,
    meses,
    periodoInvalido,
    isLoading: aplicado.isLoading,
    isFetching: aplicado.isFetching || registrado.isFetching,
    isError: aplicado.isError,
    error: aplicado.error,
    recarregar: () => {
      void aplicado.refetch();
      void registrado.refetch();
    },
  };
}
