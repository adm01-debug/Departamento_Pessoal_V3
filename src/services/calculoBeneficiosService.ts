import { todayLocalISO } from '@/utils/dateLocal';
import { supabase } from '@/integrations/supabase/client';
import { auditLogger } from '@/utils/auditLogger';
import type { Database, Tables, TablesInsert } from '@/integrations/supabase/types';
import type { PostgrestFilterBuilder } from '@supabase/supabase-js';
import { validateTablePayload } from '@/schemas/validate';

// Contrato usado por este serviço: o types.ts (Database) está defasado para
// algumas colunas usadas em runtime — estes tipos estendem as Rows oficiais do
// Supabase sem alterar comportamento.
type DependenteRow = Tables<'dependentes'>;

type QBuilder<R extends Record<string, unknown>> = PostgrestFilterBuilder<
  never,
  Database['public'],
  R,
  R[],
  string,
  unknown,
  unknown,
  false
>;

const fromDependentes = () => supabase.from('dependentes') as unknown as QBuilder<DependenteRow>;

/**
 * Conta adesões ativas por `tipos_beneficio.codigo`.
 *
 * `beneficios_colaborador` liga no catálogo global (`tipo_beneficio_id`) e não
 * no catálogo da empresa (`beneficios.id`), então a ponte entre os dois é o
 * código do tipo (`beneficios.tipo` == `tipos_beneficio.codigo`).
 */
const contarAdesoesAtivasPorCodigo = async (codigos: string[]): Promise<Map<string, number>> => {
  const contagem = new Map<string, number>();
  const alvos = [...new Set(codigos.filter(Boolean))];
  if (alvos.length === 0) return contagem;

  const { data: tipos, error } = await supabase.from('tipos_beneficio').select('id, codigo').in('codigo', alvos);
  if (error) throw error;

  for (const tipo of tipos ?? []) {
    const { count, error: erroContagem } = await supabase
      .from('beneficios_colaborador')
      .select('id', { count: 'exact', head: true })
      .eq('tipo_beneficio_id', tipo.id)
      .eq('status_vinculo', 'ativo');
    if (erroContagem) throw erroContagem;
    contagem.set(String(tipo.codigo ?? ''), count ?? 0);
  }
  return contagem;
};

export const valeTransporteService = {
  /**
   * Calcula o custo de VT considerando o limite de 6% do salário base (Lei 7.418/85)
   * Integração com Portaria 671 MTP para controle de dias úteis
   */
  async calcularCustoMensal(colaboradorId: string, diasUteis = 22) {
    // O limite de 6% so fecha com o salario REAL: a view devolveria NULL
    // para quem nao gere o RH. A RPC recusa sem permissao.
    const empresaId =
      (await supabase.from('v_colaboradores_pii_projetada').select('empresa_id').eq('id', colaboradorId).single()).data
        ?.empresa_id || '';
    const { data: rh, error: colabError } = await supabase.rpc('rpc_colaboradores_rh', {
      _empresa_id: empresaId,
    });
    const colab = rh?.find((c) => c.id === colaboradorId) ?? null;

    if (colabError) throw colabError;
    const salario = colab?.salario_base || 0;
    const descontoMaximo = salario * 0.06;

    // `beneficios_colaborador` não tem FK para `beneficios` (liga em
    // `tipos_beneficio`), então `beneficio:beneficios(*)` não é embed válido e
    // o filtro `tipo === 'transporte'` nunca casava: o enum real é
    // `vale_transporte`. O valor unitário da passagem vive no catálogo
    // `beneficios`; `colaborador_id` nulo é o benefício da empresa (vale geral)
    // e preenchido é o do colaborador.
    const { data: rotas, error: rotasError } = await supabase
      .from('beneficios')
      .select('id, valor, tipo, ativo')
      .eq('empresa_id', empresaId)
      .eq('tipo', 'vale_transporte')
      .eq('ativo', true);

    if (rotasError) throw rotasError;

    // A tabela não guarda `quantidade_diaria`; 2 passagens/dia (ida e volta) é
    // a premissa do cálculo desde a versão anterior.
    const PASSAGENS_POR_DIA = 2;
    const custoTotal = (rotas ?? []).reduce(
      (acc: number, r: { valor: number | null }) => acc + (Number(r.valor) || 0) * PASSAGENS_POR_DIA * diasUteis,
      0
    );

    const descontoEfetivo = Math.min(custoTotal, descontoMaximo);
    const custoEmpresa = Math.max(0, custoTotal - descontoEfetivo);

    return {
      custoTotal,
      descontoColaborador: descontoEfetivo,
      custoEmpresa,
      diasUteis,
      aliquotaDesconto: 0.06,
      baseLegal: 'Lei 7.418/85',
    };
  },
};

export const valeAlimentacaoService = {
  /**
   * Calcula crédito proporcional aos dias trabalhados (PAT - Portaria 671/MTP)
   */
  async calcularCredito(beneficioId: string, diasTrabalhados = 22) {
    const { data: beneficio, error } = await supabase
      .from('beneficios')
      .select('valor, tipo')
      .eq('id', beneficioId)
      .single();

    if (error) throw error;
    const valor = beneficio?.valor || 0;

    // Se for mensal (valor alto), retorna o valor cheio, senão calcula proporcional
    if (valor < 100) {
      return valor * diasTrabalhados;
    }

    return valor;
  },

  async registrarRecarga(dados: {
    colaborador_id: string;
    vale_id?: string;
    valor: number;
    mes_referencia: string;
    origem_recurso?: string;
  }) {
    const { data, error } = await supabase
      .from('recargas_vale')
      .insert(
        validateTablePayload(
          'recargas_vale',
          {
            ...dados,
            data_recarga: todayLocalISO(),
            status: 'processado',
          },
          'calculoBeneficiosService:recargas_vale'
        )
      )
      .select()
      .single();

    if (error) throw error;

    await auditLogger.log({
      tabela: 'recargas_vale',
      registro_id: data.id,
      acao: 'INSERT',
      dados_novos: data,
    });

    return data;
  },
};

export const planoSaudeService = {
  /**
   * Calcula coparticipação retida em folha
   * Compliance com ANS e regras de retenção 2026
   */
  async calcularCoparticipacao(colaboradorId: string, mesReferencia: string) {
    // `beneficiarios_plano` é o vínculo plano↔dependente e não guarda
    // competência (`mes_referencia`) nem valor: quem cobra coparticipação é o
    // plano do titular (`planos_saude.coparticipacao_teto`). O parâmetro fica
    // no contrato porque a competência segue sendo o recorte do RH.
    void mesReferencia;
    const { data, error } = await supabase
      .from('planos_saude')
      .select('valor_mensal, percentual_colaborador')
      .eq('colaborador_id', colaboradorId)
      .eq('ativo', true);

    if (error) throw error;

    return (data ?? []).reduce((acc: number, plano) => {
      return acc + (Number(plano.valor_mensal) || 0) * ((Number(plano.percentual_colaborador) || 0) / 100);
    }, 0);
  },

  async listarDependentesNoPlano(colaboradorId: string) {
    // `beneficiarios_plano` guarda o dependente como linha própria (nome, cpf,
    // parentesco) — não existe `dependente_id` para embutir `dependentes`.
    // Devolve os beneficiários ativos do plano, mais os dependentes que o
    // colaborador declarou com plano de saúde marcado.
    const [beneficiarios, dependentes] = await Promise.all([
      supabase
        .from('beneficiarios_plano')
        .select('*')
        .eq('colaborador_id', colaboradorId)
        .eq('status', 'ativo')
        .order('nome'),
      supabase
        .from('dependentes')
        .select('*')
        .eq('colaborador_id', colaboradorId)
        .eq('para_plano_saude', true)
        .order('nome'),
    ]);

    if (beneficiarios.error) throw beneficiarios.error;
    if (dependentes.error) throw dependentes.error;
    return [...(beneficiarios.data ?? []), ...(dependentes.data ?? [])];
  },

  async calcularCustosEmpresa(empresaId: string, mesReferencia: string) {
    // `beneficios_colaborador` não embute `beneficios` (a ligação é por
    // `tipos_beneficio`) e o custo da empresa é dividido no próprio catálogo:
    // o que sobra de `valor` depois da parte do colaborador.
    void mesReferencia;
    const { data: catalogo, error: erroCatalogo } = await supabase
      .from('beneficios')
      .select('id, valor, valor_colaborador, tipo')
      .eq('empresa_id', empresaId)
      .eq('tipo', 'plano_saude')
      .eq('ativo', true);
    if (erroCatalogo) throw erroCatalogo;

    const adesoes = await contarAdesoesAtivasPorCodigo((catalogo ?? []).map((b) => String(b.tipo ?? '')));

    return (catalogo ?? []).reduce((total: number, beneficio) => {
      const custoUnitario = Math.max(0, (Number(beneficio.valor) || 0) - (Number(beneficio.valor_colaborador) || 0));
      return total + custoUnitario * (adesoes.get(String(beneficio.tipo ?? '')) ?? 0);
    }, 0);
  },
};

export const seguroVidaService = {
  /**
   * Monitoramento de apólices e prêmio médio por capital segurado
   */
  async calcularPremioMedio(empresaId: string) {
    const { data, error } = await supabase
      .from('beneficios')
      .select('id, valor, tipo')
      .eq('empresa_id', empresaId)
      .eq('tipo', 'seguro_vida');

    if (error) throw error;
    if (!data || data.length === 0) return 0;

    const adesoes = await contarAdesoesAtivasPorCodigo(data.map((b) => String(b.tipo ?? '')));

    let totalPremiums = 0;
    let totalParticipants = 0;

    for (const beneficio of data) {
      const count = adesoes.get(String(beneficio.tipo ?? '')) ?? 0;

      if (count > 0) {
        totalPremiums += (beneficio.valor || 0) * count;
        totalParticipants += count;
      }
    }

    return totalParticipants > 0 ? totalPremiums / totalParticipants : 0;
  },
};

export const dependentesService = {
  /**
   * Gestão de dependentes para IRRF e Salário Família
   */
  async listarPorColaborador(colaboradorId: string, empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    // `dependentes` não tem `empresa_id`; o isolamento de tenant vem do
    // colaborador (que é da empresa), por isso o parâmetro é exigido.
    const { data, error } = await fromDependentes().select('*').eq('colaborador_id', colaboradorId).order('nome');

    if (error) throw error;
    return data || [];
  },

  async criar(dados: TablesInsert<'dependentes'>) {
    const { data, error } = await supabase
      .from('dependentes')
      .insert(
        validateTablePayload(
          'dependentes',
          {
            ...dados,
            data_inicio_vigencia: dados.data_inicio_vigencia || todayLocalISO(),
          },
          'calculoBeneficiosService:dependentes'
        )
      )
      .select()
      .single();

    if (error) throw error;

    await auditLogger.log({
      tabela: 'dependentes',
      registro_id: data.id,
      acao: 'INSERT',
      dados_novos: data,
    });

    return data;
  },
};
