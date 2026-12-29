import { supabase, type QueryBuilderType } from '@/integrations/supabase/client';
import type { Json, TablesInsert } from '@/integrations/supabase/types';
import { folhaCalc } from '@/utils/folhaCalc';
import { conferirTabelas, divisorDaHora, divisoresDoMes, pesoDaHora } from '@/calculators/tabelas';
import { calcularInsalubridade, calcularPericulosidade } from '@/calculators/beneficios';
import type { GrauInsalubridade } from '@/calculators/beneficios';
// Etapa 116: mesma pol?tica de arredondamento do motor da folha.
import { roundCents, somaCents } from '@/lib/money';
import { toast } from 'sonner';
import { ajustarHeAprovadaNoPonto } from '@/services/horasExtrasFolha';
import type { AjusteHeFolha, SolicitacaoHeAprovada } from '@/services/horasExtrasFolha';
import { pontoIntegracaoUtils } from '@/utils/folha/pontoIntegracaoUtils';
import { safeErrorMessage } from '@/utils/safeError';
import { formatDateLocalISO } from '@/utils/dateLocal';
import { loggerService } from '../loggerService';
import { folhaSchema } from '@/schemas/folha';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import { feriadoService } from '@/services/feriadoService';
import { descansoDoMes } from '../../../supabase/functions/_shared/descansoRemunerado';
import { lugarPorDepartamento } from '../../../supabase/functions/_shared/feriadoDoLocal';
import { parametrosFolhaService } from '@/services/folha/parametrosFolhaService';
import { comMarcaProvisoria } from '@/utils/folha/folhaProvisoria';
import { CONTRATOS_NA_FOLHA } from '../../../supabase/functions/_shared/contratosNaFolha';
import {
  FERIAS_FOLHA_SELECT,
  feriasDoMes,
  marcaFerias,
  salarioSemFerias,
  type FeriasRegistro,
} from '../../../supabase/functions/_shared/feriasNaFolha';

export interface BatchProgress {
  total: number;
  current: number;
  success: number;
  errors: number;
}

interface EventoFolha {
  codigo: string;
  descricao: string;
  tipo: 'provento' | 'desconto';
  valor: number;
  incideInss?: boolean;
  incideIrrf?: boolean;
  incideFgts?: boolean;
}

interface RegistroPontoFolha {
  colaborador_id: string;
  data: string;
  horas_extras: string | null;
  horas_extras_50: string | null;
  horas_extras_100: string | null;
  horas_noturnas: string | null;
  he_banco_horas: string | null;
  horas_falta: string | null;
}

interface ColaboradorFolha {
  id: string;
  nome_completo: string;
  salario_base: number | null;
  jornada_horas_mensais?: string | null;
  tipo_contrato?: string | null;
  /** Diz a cidade em que a pessoa trabalha: os feriados dela. */
  departamento?: string | null;
  /** NR-15: '10' | '20' | '40' (colaboradores_insalubridade_grau_check). */
  insalubridade_grau?: string | null;
  /** CLT art. 193. */
  periculosidade?: boolean | null;
  dependentes?: Array<{ id: string; para_irrf?: boolean | null; para_salario_familia?: boolean | null }> | null;
}

export const COLABORADOR_FOLHA_SELECT = `
  *,
  dependentes (id, para_irrf, para_salario_familia)
`;

/**
 * Grau de insalubridade gravado em `colaboradores.insalubridade_grau`: o check
 * `colaboradores_insalubridade_grau_check` aceita só '10', '20' ou '40'.
 */
const GRAU_INSALUBRIDADE: Record<string, GrauInsalubridade> = {
  '10': 'minimo',
  '20': 'medio',
  '40': 'maximo',
};

// Código, descrição e natureza do evento vêm da rubrica, não do lançamento.
export const EVENTO_VARIAVEL_SELECT =
  'colaborador_id, valor, origem_ferias_id, rubrica:rubricas_folha(codigo, descricao, tipo, incide_inss, incide_irrf, incide_fgts)';
// O banco ao vivo não tem `pensoes.empresa_id` (42703): filtra pela empresa do
// colaborador via inner join, como em PensoesPage.
export const PENSAO_FOLHA_SELECT =
  'colaborador_id, percentual, valor_fixo, beneficiario, colaboradores!pensoes_colaborador_id_fkey!inner(empresa_id)';

interface EventoVariavelRow {
  colaborador_id: string;
  origem_ferias_id?: string | null;
  valor: number | string;
  rubrica: {
    codigo: string;
    descricao: string;
    tipo: string;
    incide_inss: boolean | null;
    incide_irrf: boolean | null;
    incide_fgts: boolean | null;
  } | null;
}

interface BeneficioVinculo {
  valor: number;
  desconto: number | null;
  beneficio: { codigo?: string; nome: string } | null;
}

interface PensaoRow {
  colaborador_id: string;
  percentual: number | string | null;
  valor_fixo: number | string | null;
  beneficiario: string | null;
}

interface ConsignadoRow {
  colaborador_id: string;
  valor_parcela: number | string | null;
  numero_parcelas: number | null;
  parcelas_pagas: number | null;
  instituicao_financeira: string | null;
}

interface AdiantamentoRow {
  colaborador_id: string;
  valor_solicitado: number | string | null;
}

export const calculoLoteService = {
  /**
   * Processa a folha de pagamento de todos os colaboradores ativos de uma empresa
   */
  processarLote: async (empresaId: string, competencia: string, onProgress?: (progress: BatchProgress) => void) => {
    try {
      // Antes de gravar qualquer coisa: competência sem tabela oficial não é
      // calculada (ou sai marcada como provisória, conforme a chave da fonte única).
      const tabelasProvisorias = conferirTabelas(competencia);

      const [ano, mes] = competencia.split('-');
      const dataInicio = `${ano}-${mes}-01`;
      const dataFim = formatDateLocalISO(new Date(Number(ano), Number(mes), 0));

      // Percentual do adicional noturno negociado na CCT (piso legal: 20%).
      const percentualNoturno = await parametrosFolhaService.percentualNoturno();
      const divisores = await parametrosFolhaService.divisores();

      // Férias que tocam o mês. Lidas antes de gravar: férias sem recibo calculado param a folha.
      const { data: feriasRows, error: feriasError } = await (supabase.from('ferias') as unknown as QueryBuilderType)
        .select(FERIAS_FOLHA_SELECT)
        .eq('empresa_id', empresaId)
        .gte('data_fim', dataInicio)
        .lte('data_inicio', dataFim);
      if (feriasError) throw feriasError;
      const feriasPorColaborador = feriasDoMes((feriasRows ?? []) as unknown as FeriasRegistro[], competencia);

      // 1. Buscar colaboradores ativos da empresa (quem está de férias continua na folha)
      const { data: colaboradoresData, error: colabError } = await (
        supabase.from('v_colaboradores_pii_projetada') as unknown as QueryBuilderType
      )
        .select(COLABORADOR_FOLHA_SELECT)
        .eq('empresa_id', empresaId)
        .in('status', ['ativo', 'ferias'])
        .in('tipo_contrato', CONTRATOS_NA_FOLHA);

      if (colabError) throw colabError;
      const colaboradores = (colaboradoresData ?? []) as unknown as ColaboradorFolha[];
      if (colaboradores.length === 0) {
        throw new Error('Nenhum colaborador ativo encontrado para esta empresa.');
      }

      // 2. Garantir cabeçalho da folha
      const { data: header, error: headerError } = await supabase
        .from('folhas_pagamento')
        .select('id, status')
        .eq('empresa_id', empresaId)
        .eq('competencia', competencia)
        .eq('tipo', 'mensal')
        .maybeSingle();

      if (headerError) throw headerError;

      // Só 'aberta' (primeiro cálculo) e 'calculada' (recálculo) aceitam lote.
      // Antes só 'fechada' era barrada: uma folha 'paga' passava aqui, gravava
      // item por item e só abortava no fim, deixando cabeçalho e itens
      // inconsistentes (etapa 119).
      if (header && header.status !== 'aberta' && header.status !== 'calculada') {
        throw new Error(
          `A folha desta competência não está aberta para recálculo (status: ${header.status ?? 'inexistente'}).`
        );
      }

      // Competência com pagamento efetivado: recalcular sobrescreveria o valor
      // que já foi pago. O caminho é reabrir pelo fluxo de reabertura.
      if (header?.id) {
        // Ler linhas (não `count`) mantém a trava verificável por mock e não
        // depende do cabeçalho `Prefer: count=exact` do PostgREST.
        const { data: itensPagos, error: itensPagosError } = await supabase
          .from('folha_itens')
          .select('id, status_pagamento')
          .eq('folha_id', header.id)
          .eq('status_pagamento', 'pago');
        if (itensPagosError) throw itensPagosError;
        // O filtro é do banco; reconferir aqui devolve falsos positivos a
        // qualquer leitura de folha_itens que não aplique o WHERE (mock,
        // bridge, RLS), então a lista vazia ou só com pendentes segue normal.
        if (Array.isArray(itensPagos) && itensPagos.some((i) => i.status_pagamento === 'pago')) {
          throw new Error(
            'Competência com pagamento efetivado: não pode ser recalculada em lote. Reabra a folha pelo fluxo de reabertura e trate os itens pagos.'
          );
        }
      }

      let folhaId = header?.id;
      if (!folhaId) {
        validateInput(
          folhaSchema,
          { empresa_id: empresaId, competencia, status: 'aberta', tipo: 'mensal' },
          'folhaPagamento.criar'
        );
        const { data: newHeader, error: createError } = await supabase
          .from('folhas_pagamento')
          .insert(
            validateTablePayload(
              'folhas_pagamento',
              {
                empresa_id: empresaId,
                competencia,
                status: 'aberta',
                tipo: 'mensal',
              },
              'calculoLoteService:folhas_pagamento'
            )
          )
          .select('id')
          .single();

        if (createError) throw createError;
        folhaId = newHeader.id;
      }

      // 2.1 Eventos variáveis da competência. A geração automática de férias
      // grava a competência como data (YYYY-MM-01); o lançamento manual, YYYY-MM.
      const { data: eventosData, error: eventosError } = await (
        supabase.from('eventos_variaveis') as unknown as QueryBuilderType
      )
        .select(EVENTO_VARIAVEL_SELECT)
        .eq('empresa_id', empresaId)
        .in('competencia', [competencia, dataInicio]);

      if (eventosError) throw eventosError;
      const eventosPorColaborador = new Map<string, EventoFolha[]>();

      // Descanso remunerado: domingos + feriados de onde cada pessoa trabalha.
      // Mesma conta da edge `calcular-folha` (_shared/descansoRemunerado).
      const [feriadosMes, departamentosRes, empresaRes] = await Promise.all([
        feriadoService.listarNoPeriodo(empresaId, dataInicio, dataFim),
        supabase.from('departamentos').select('nome, uf, cidade').eq('empresa_id', empresaId).eq('ativo', true),
        supabase.from('empresas').select('uf, cidade').eq('id', empresaId).maybeSingle(),
      ]);
      if (departamentosRes.error) throw departamentosRes.error;
      if (empresaRes.error) throw empresaRes.error;
      const lugarDe = lugarPorDepartamento(departamentosRes.data ?? [], empresaRes.data);
      for (const ev of (eventosData ?? []) as unknown as EventoVariavelRow[]) {
        const tipo = ev.rubrica?.tipo;
        if (!ev.rubrica || (tipo !== 'provento' && tipo !== 'desconto')) continue;
        // As férias entram pelo recibo (feriasDoMes), não pelas linhas geradas para a contabilidade.
        if (ev.origem_ferias_id) continue;
        const lista = eventosPorColaborador.get(ev.colaborador_id) ?? [];
        lista.push({
          codigo: ev.rubrica.codigo,
          descricao: ev.rubrica.descricao,
          tipo,
          valor: Number(ev.valor),
          incideInss: ev.rubrica.incide_inss !== false,
          incideIrrf: ev.rubrica.incide_irrf !== false,
          incideFgts: ev.rubrica.incide_fgts !== false,
        });
        eventosPorColaborador.set(ev.colaborador_id, lista);
      }

      // Cadastros que alimentam o cálculo (pensão, consignado e adiantamento
      // aprovado na competência) — mesma ponte da edge calcular-folha.
      const { data: pensoesRows, error: pensoesError } = await (supabase.from('pensoes') as unknown as QueryBuilderType)
        .select(PENSAO_FOLHA_SELECT)
        .eq('colaboradores.empresa_id', empresaId)
        .eq('ativo', true);
      if (pensoesError) throw pensoesError;
      const pensoesPorColaborador = new Map<string, PensaoRow[]>();
      for (const p of (pensoesRows ?? []) as unknown as PensaoRow[]) {
        const lista = pensoesPorColaborador.get(p.colaborador_id) ?? [];
        lista.push(p);
        pensoesPorColaborador.set(p.colaborador_id, lista);
      }
      const { data: consignadosRows, error: consignadosError } = await (
        supabase.from('emprestimos_consignados') as unknown as QueryBuilderType
      )
        .select('colaborador_id, valor_parcela, numero_parcelas, parcelas_pagas, instituicao_financeira')
        .eq('empresa_id', empresaId)
        .eq('status', 'ativo');
      if (consignadosError) throw consignadosError;
      const consignadosPorColaborador = new Map<string, ConsignadoRow[]>();
      for (const e of (consignadosRows ?? []) as unknown as ConsignadoRow[]) {
        if ((e.parcelas_pagas ?? 0) >= (e.numero_parcelas ?? 0)) continue;
        const lista = consignadosPorColaborador.get(e.colaborador_id) ?? [];
        lista.push(e);
        consignadosPorColaborador.set(e.colaborador_id, lista);
      }
      const { data: adiantamentosRows, error: adiantamentosError } = await (
        supabase.from('adiantamentos_salariais') as unknown as QueryBuilderType
      )
        .select('colaborador_id, valor_solicitado')
        .eq('empresa_id', empresaId)
        .eq('status', 'aprovado')
        .eq('competencia_desconto', competencia);
      if (adiantamentosError) throw adiantamentosError;
      const adiantamentosPorColaborador = new Map<string, AdiantamentoRow[]>();
      for (const a of (adiantamentosRows ?? []) as unknown as AdiantamentoRow[]) {
        const lista = adiantamentosPorColaborador.get(a.colaborador_id) ?? [];
        lista.push(a);
        adiantamentosPorColaborador.set(a.colaborador_id, lista);
      }

      const idsColaboradores = colaboradores.map((c) => c.id);
      // folha-paga-0328: uma única query de ponto para a competência inteira.
      // Antes era uma query por colaborador dentro do laço (N+1).
      const { data: pontoRows, error: pontoError } = await supabase
        .from('registros_ponto')
        .select(
          'colaborador_id, data, horas_extras, horas_extras_50, horas_extras_100, horas_noturnas, he_banco_horas, horas_falta'
        )
        .in('colaborador_id', idsColaboradores)
        .eq('aprovado', true)
        .gte('data', dataInicio)
        .lte('data', dataFim);
      if (pontoError) throw pontoError;

      // ponto-jorn-0021: HE aprovada pelo gestor que o espelho do dia nao
      // registrava. Mesma competencia, uma query para o lote inteiro.
      const { data: heAprovadaRows, error: heAprovadaError } = await supabase
        .from('solicitacoes_hora_extra')
        .select('colaborador_id, data, horas_solicitadas')
        .in('colaborador_id', idsColaboradores)
        .eq('status', 'aprovada')
        .gte('data', dataInicio)
        .lte('data', dataFim);
      if (heAprovadaError) throw heAprovadaError;

      const pontoPorColaborador = new Map<string, RegistroPontoFolha[]>();
      for (const r of (pontoRows ?? []) as unknown as RegistroPontoFolha[]) {
        const lista = pontoPorColaborador.get(r.colaborador_id) ?? [];
        lista.push(r);
        pontoPorColaborador.set(r.colaborador_id, lista);
      }

      const progress: BatchProgress = {
        total: colaboradores.length,
        current: 0,
        success: 0,
        errors: 0,
      };

      // 3. Reler o status imediatamente antes de gravar: entre a checagem
      // inicial e aqui rodaram dezenas de consultas, e outro operador (ou o
      // `calcular-folha`) pode ter fechado a folha nesse intervalo. Sem isso,
      // o lote sobrescreve item por item e só aborta no fim (etapa 119).
      if (folhaId) {
        const { data: statusAntesDoLaco, error: statusAntesError } = await supabase
          .from('folhas_pagamento')
          .select('status')
          .eq('id', folhaId)
          .maybeSingle();
        if (statusAntesError) throw statusAntesError;
        const statusAgora = (statusAntesDoLaco as { status?: string } | null)?.status;
        if (statusAgora !== 'aberta' && statusAgora !== 'calculada') {
          throw new Error(
            `A folha foi alterada durante o cálculo (status: ${statusAgora ?? 'inexistente'}) — reexecute o cálculo em lote.`
          );
        }
      }

      // 4. Processar cada colaborador
      const naoCalculados: string[] = [];
      for (const colab of colaboradores) {
        const { diasUteis, domingosFeriados } = descansoDoMes(competencia, feriadosMes, lugarDe(colab.departamento));
        try {
          const dependentesCount = colab.dependentes?.filter((d) => d.para_irrf === true).length || 0;
          const eventosVariaveis = eventosPorColaborador.get(colab.id) ?? [];
          const ferias = feriasPorColaborador.get(colab.id);
          const salarioDoMes = salarioSemFerias(Number(colab.salario_base || 0), competencia, ferias?.dias ?? 0);
          const jornada = divisorDaHora(competencia, colab.jornada_horas_mensais, divisores);
          // Divisor que muda no meio do mês (ex.: dia 16): a hora de cada dia entra com o peso dele.
          const peso = (dia: string) => pesoDaHora(dia, colab.jornada_horas_mensais, divisores);

          // 3.1 Integrar dados de PONTO ELETRÔNICO (Horas Extras e Faltas Aprovadas)
          const registrosPonto = pontoPorColaborador.get(colab.id) ?? [];

          let totalHE = 0;
          let totalHE100 = 0;
          let totalNoturno = 0;
          let totalFaltas = 0;

          {
            const porDia = new Map<string, AjusteHeFolha>();
            registrosPonto.forEach((r) => {
              // Legado = colunas novas NULL (escritas antes da onda 5): o total
              // vira HE 50% como antes. Registro novo sempre grava '00:00' nas
              // parcelas — zero explícito NÃO é legado; se fosse, horas já
              // enviadas ao banco seriam pagas de novo via horas_extras.
              const legado = r.horas_extras_50 === null && r.horas_extras_100 === null && r.he_banco_horas === null;
              const extra50 = legado
                ? pontoIntegracaoUtils.intervalToDecimal(r.horas_extras)
                : pontoIntegracaoUtils.intervalToDecimal(r.horas_extras_50);
              if (!legado) {
                totalHE100 += pontoIntegracaoUtils.intervalToDecimal(r.horas_extras_100) * peso(r.data);
              }
              const falta = pontoIntegracaoUtils.intervalToDecimal(r.horas_falta);
              porDia.set(r.data, {
                extra50: (porDia.get(r.data)?.extra50 ?? 0) + extra50,
                falta: (porDia.get(r.data)?.falta ?? 0) + falta,
              });
              totalNoturno += pontoIntegracaoUtils.intervalToDecimal(r.horas_noturnas) * peso(r.data);
            });

            const ajustado = ajustarHeAprovadaNoPonto(
              ((heAprovadaRows ?? []) as unknown as SolicitacaoHeAprovada[]).filter(
                (h) => h.colaborador_id === colab.id
              ),
              porDia
            );
            for (const [chaveDia, valores] of ajustado) {
              if (chaveDia.startsWith(`${colab.id}|`)) {
                const p = peso(chaveDia.slice(colab.id.length + 1));
                totalHE += valores.extra50 * p;
                totalFaltas += valores.falta * p;
              }
            }
            for (const [dia, valores] of porDia) {
              if (!ajustado.has(`${colab.id}|${dia}`)) {
                totalHE += valores.extra50 * peso(dia);
                totalFaltas += valores.falta * peso(dia);
              }
            }
          }

          // 3.2 Buscar Benefícios Ativos (Vale Transporte / Vale Alimentação / Refeição)
          // Tenta na tabela unificada 'beneficios_colaborador'
          const { data: beneficiosVinculosData, error: beneficiosError } = await supabase
            .from('beneficios_colaborador')
            .select(
              `
              *,
              beneficio:tipos_beneficio(*)
            `
            )
            .eq('colaborador_id', colab.id)
            .eq('ativo', true);

          if (beneficiosError) throw beneficiosError;
          const beneficiosVinculos = (beneficiosVinculosData ?? []) as unknown as BeneficioVinculo[];
          const beneficiosEventos: EventoFolha[] = [];
          if (beneficiosVinculos && beneficiosVinculos.length > 0) {
            beneficiosVinculos.forEach((v) => {
              if (v.beneficio) {
                if (v.beneficio.codigo === 'VT') {
                  const custoVT = Number(v.valor || 0);
                  const descontoMaximoVT = salarioDoMes * 0.06;
                  const valorDescontoVT = Math.min(custoVT, descontoMaximoVT);
                  if (valorDescontoVT > 0) {
                    beneficiosEventos.push({
                      codigo: '5010',
                      descricao: 'Desconto Vale Transporte (Portaria 671)',
                      tipo: 'desconto',
                      valor: roundCents(valorDescontoVT),
                    });
                  }
                }
                if (v.desconto && v.beneficio.codigo !== 'VT') {
                  beneficiosEventos.push({
                    codigo: '5020',
                    descricao: `Coparticipação ${v.beneficio.nome}`,
                    tipo: 'desconto',
                    valor: Number(v.desconto),
                  });
                }
              }
            });
          } else {
            // Fallback para tabelas individuais legacy
            const { data: vtLegacy, error: vtError } = await supabase
              .from('vales_transporte')
              .select('*')
              .eq('colaborador_id', colab.id)
              .eq('optante', true)
              .maybeSingle();
            if (vtError) throw vtError;

            if (vtLegacy) {
              const custoVT = Number(vtLegacy.valor_mensal || 0);
              const descontoMaximoVT = salarioDoMes * 0.06;
              const valorDescontoVT = Math.min(custoVT, descontoMaximoVT);
              if (valorDescontoVT > 0) {
                beneficiosEventos.push({
                  codigo: '5010',
                  descricao: 'Desconto Vale Transporte (Legacy)',
                  tipo: 'desconto',
                  valor: roundCents(valorDescontoVT),
                });
              }
            }

            const { data: vaLegacy, error: vaError } = await supabase
              .from('vales_alimentacao')
              .select('*')
              .eq('colaborador_id', colab.id)
              .eq('ativo', true);
            if (vaError) throw vaError;

            if (vaLegacy) {
              vaLegacy.forEach((v) => {
                const desc = v.valor_mensal ? v.valor_mensal * 0.2 : 0;
                if (desc > 0) {
                  beneficiosEventos.push({
                    codigo: '5020',
                    descricao: `Coparticipação ${v.tipo || 'Ticket'} (Legacy)`,
                    tipo: 'desconto',
                    valor: roundCents(desc),
                  });
                }
              });
            }
          }

          // Cadastros → eventos (mesma regra da edge calcular-folha):
          // pensão (também deduz a base do IRRF), consignado e adiantamento
          // aprovado; salário-família por dependente marcado.
          const salarioBase = Number(colab.salario_base || 0);
          const cadastroEventos: EventoFolha[] = [];
          let pensaoValor = 0;
          for (const p of pensoesPorColaborador.get(colab.id) ?? []) {
            const valor = p.percentual ? salarioBase * (Number(p.percentual) / 100) : Number(p.valor_fixo ?? 0);
            if (valor > 0) {
              pensaoValor = somaCents([pensaoValor, valor]);
              cadastroEventos.push({
                codigo: '5015',
                descricao: `Pensão Alimentícia${p.beneficiario ? ` — ${p.beneficiario}` : ''}`,
                tipo: 'desconto',
                valor: roundCents(valor),
              });
            }
          }
          for (const e of consignadosPorColaborador.get(colab.id) ?? []) {
            const valor = Number(e.valor_parcela ?? 0);
            if (valor > 0) {
              cadastroEventos.push({
                codigo: '5016',
                descricao: `Consignado${e.instituicao_financeira ? ` — ${e.instituicao_financeira}` : ''}`,
                tipo: 'desconto',
                valor,
              });
            }
          }
          for (const a of adiantamentosPorColaborador.get(colab.id) ?? []) {
            const valor = Number(a.valor_solicitado ?? 0);
            if (valor > 0) {
              cadastroEventos.push({ codigo: '5017', descricao: 'Adiantamento Salarial', tipo: 'desconto', valor });
            }
          }
          const salFamiliaDeps = colab.dependentes?.filter((d) => d.para_salario_familia === true).length || 0;

          // Adicionais de risco (NR-15 / CLT art. 193): o cadastro do
          // colaborador já guardava `insalubridade_grau` e `periculosidade`, e a
          // tela do cadastro anunciava que entravam na folha — mas nenhum motor
          // lia os campos, então quem trabalha em área insalubre ou perigosa
          // recebia sem o adicional. Os cálculos vêm de calculators/beneficios.
          const eventosRisco: EventoFolha[] = [];
          if (colab.periculosidade === true) {
            const valor = calcularPericulosidade(salarioBase);
            if (valor > 0) {
              eventosRisco.push({
                codigo: '1012',
                descricao: 'Adicional de Periculosidade 30%',
                tipo: 'provento',
                valor,
              });
            }
          }
          const grauInsalubridade = GRAU_INSALUBRIDADE[String(colab.insalubridade_grau ?? '')];
          if (grauInsalubridade) {
            const valor = calcularInsalubridade(grauInsalubridade, competencia);
            if (valor > 0) {
              eventosRisco.push({
                codigo: '1013',
                descricao: `Adicional de Insalubridade ${String(colab.insalubridade_grau).trim()}%`,
                tipo: 'provento',
                valor,
              });
            }
          }

          const res = folhaCalc.processar(salarioBase, {
            dependentes: dependentesCount,
            eventos: [...eventosRisco, ...eventosVariaveis, ...beneficiosEventos, ...cadastroEventos],
            horasExtras50: totalHE,
            horasExtras100: totalHE100,
            horasNoturnas: totalNoturno,
            percentualNoturno,
            diasUteis,
            domingosFeriados,
            horasFalta: totalFaltas,
            jornada,
            descontosExtras: 0,
            deducoesIrrf: pensaoValor,
            competencia,
            ferias,
            dependentesSalarioFamilia: salFamiliaDeps,
          });

          // Salva o item da folha
          const itemData: TablesInsert<'folha_itens'> = {
            folha_id: folhaId,
            colaborador_id: colab.id,
            salario_base: colab.salario_base,
            total_proventos: res.proventos,
            total_descontos: res.descontos,
            total_liquido: res.liquido,
            inss_mes: res.inss,
            irrf_mes: res.irrf,
            fgts_mes: res.fgts,
            detalhes: {
              ...comMarcaProvisoria(res, tabelasProvisorias),
              divisor_hora: divisoresDoMes(competencia, colab.jornada_horas_mensais, divisores),
              ...(ferias && { ferias: marcaFerias(ferias) }),
            } as unknown as Json,
          };

          const { error: itemUpsertError } = await supabase
            .from('folha_itens')
            .upsert(validateTablePayload('folha_itens', itemData, 'calculoLoteService:folha_itens'), {
              onConflict: 'folha_id,colaborador_id',
            });
          if (itemUpsertError) throw itemUpsertError;

          // Auditoria analítica
          await supabase.from('folha_auditoria').insert(
            validateTablePayload(
              'folha_auditoria',
              {
                folha_id: folhaId,
                colaborador_id: colab.id,
                tipo_evento: 'CALCULO',
                mensagem: `Cálculo analítico processado para ${colab.nome_completo}. Eventos: ${res.detalheEventos?.length || 0}. Integração Ponto: ${res.horasExtras?.toFixed(1)}h extras.`,
                severidade: 'INFO',
                detalhes: {
                  timestamp: new Date().toISOString(),
                  liquido: res.liquido,
                  compliance: 'Portaria 671 MTP',
                },
              },
              'calculoLoteService:folha_auditoria'
            )
          );

          progress.success++;
          onProgress?.({ ...progress });
        } catch (err) {
          void loggerService.error(
            'Erro no processamento de colaborador',
            { colaboradorId: colab.id },
            err instanceof Error ? err : new Error(String(err))
          );
          progress.errors++;
          naoCalculados.push(colab.nome_completo);
          onProgress?.({ ...progress });
        }

        progress.current++;
      }

      // Sem alguém, a folha fecharia e a pessoa ficaria sem receber: os totais não são
      // gravados. Os nomes vão só para a tela, fora do erro que segue para o registro.
      if (naoCalculados.length > 0) {
        toast.error(`Não calculados: ${naoCalculados.join(', ')}.`, { duration: 20000 });
        throw new Error(
          `O cálculo falhou para ${naoCalculados.length} pessoa(s) e a folha não foi atualizada. Tente calcular de novo.`
        );
      }

      // 4. Totais do cabeçalho = soma dos itens (o fechamento exige que batam)
      const { data: itensFolha, error: itensError } = await supabase
        .from('folha_itens')
        .select('total_proventos, total_descontos, total_liquido, fgts_mes')
        .eq('folha_id', folhaId);

      if (itensError) throw itensError;
      const somar = (campo: 'total_proventos' | 'total_descontos' | 'total_liquido' | 'fgts_mes') =>
        Math.round((itensFolha ?? []).reduce((acc, i) => acc + Number(i[campo] ?? 0), 0) * 100) / 100;

      // 'aberta' (primeiro cálculo) e 'calculada' (recálculo de competência
      // aberta) — o bridge só aceita eq em UPDATE, então lê o status atual e
      // casa exatamente ele (in() era rejeitado e o cabeçalho ficava velho).
      const { data: folhaAtual, error: folhaAtualError } = await supabase
        .from('folhas_pagamento')
        .select('status')
        .eq('id', folhaId)
        .maybeSingle();
      if (folhaAtualError) throw folhaAtualError;
      const statusFolha = (folhaAtual as { status?: string } | null)?.status;
      if (statusFolha !== 'aberta' && statusFolha !== 'calculada') {
        throw new Error(`Folha não está aberta para atualização de totais (status: ${statusFolha ?? 'inexistente'}).`);
      }
      // O bridge retorna data=[] SEM erro quando o filtro de status não casa
      // nenhuma linha. Um status diferente indica outro cálculo em andamento
      // (o calcular-folha grava o header antes dos itens) — retentar com o
      // snapshot de itens lido antes sobrescreveria os totais dele. 0 linhas =
      // conflito: aborta e o operador reexecuta o lote, que relê tudo.
      const { data: atualizados, error: totaisError } = await supabase
        .from('folhas_pagamento')
        .update({
          total_proventos: somar('total_proventos'),
          total_descontos: somar('total_descontos'),
          total_liquido: somar('total_liquido'),
          total_fgts: somar('fgts_mes'),
          total_colaboradores: itensFolha?.length ?? 0,
          data_calculo: new Date().toISOString(),
        })
        .eq('id', folhaId)
        .eq('status', statusFolha)
        .select('id');
      if (totaisError) throw totaisError;
      if (!atualizados || (atualizados as unknown[]).length === 0) {
        throw new Error(
          'Conflito: outra execução alterou o status da folha durante o lote — reexecute o cálculo em lote.'
        );
      }

      return progress;
    } catch (error) {
      toast.error(safeErrorMessage(error, 'Falha no processamento em lote.'));
      throw error;
    }
  },
};
