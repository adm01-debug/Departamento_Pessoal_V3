import { todayLocalISO } from '@/utils/dateLocal';
import { supabase } from '@/integrations/supabase/client';
import type { Tables, Insertable } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';

export type LancamentoComContas = Tables<'lancamentos_contabeis'> & {
  conta_debito: Tables<'plano_contas'> | null;
  conta_credito: Tables<'plano_contas'> | null;
};

export const contabilidadeService = {
  async listLancamentos(empresaId: string): Promise<LancamentoComContas[]> {
    const { data, error } = await supabase
      .from('lancamentos_contabeis')
      .select(
        '*, conta_debito:plano_contas!lancamentos_contabeis_conta_debito_id_fkey(*), conta_credito:plano_contas!lancamentos_contabeis_conta_credito_id_fkey(*)'
      )
      .eq('empresa_id', empresaId)
      .order('data_lancamento', { ascending: false });

    if (error) throw error;
    return (data as LancamentoComContas[]) || [];
  },

  async listPlanoContas(empresaId: string): Promise<Tables<'plano_contas'>[]> {
    const { data, error } = await supabase.from('plano_contas').select('*').eq('empresa_id', empresaId).order('codigo');

    if (error) throw error;
    return data || [];
  },

  async gerarLancamentosFolha(empresaId: string, folhaId: string): Promise<void> {
    try {
      // Fetch folha summary
      const { data: folha, error: fError } = await supabase
        .from('folhas_pagamento')
        .select('*')
        .eq('id', folhaId)
        .single();

      if (fError) throw fError;

      // Fetch plano de contas
      const { data: plano, error: pError } = await supabase
        .from('plano_contas')
        .select('*')
        .eq('empresa_id', empresaId);

      if (pError) throw pError;

      const contaSalariosPagar = plano?.find((c) => c.codigo === '2.1.01.001');
      const contaDespesaSalarios = plano?.find((c) => c.codigo === '3.1.01.001');

      if (!contaSalariosPagar || !contaDespesaSalarios) {
        throw new Error('Plano de contas incompleto. Certifique-se de que as contas padrões existem.');
      }

      const lancamentos: Insertable<'lancamentos_contabeis'>[] = [
        {
          empresa_id: empresaId,
          folha_id: folhaId,
          data_lancamento: todayLocalISO(),
          descricao: `Provisão de Folha de Pagamento - Competência ${folha.competencia}`,
          valor: folha.total_liquido ?? 0,
          conta_debito_id: contaDespesaSalarios.id,
          conta_credito_id: contaSalariosPagar.id,
          origem: 'folha',
          status: 'pendente',
        },
      ];

      const { error: lError } = await supabase
        .from('lancamentos_contabeis')
        .insert(
          validateTablePayload('lancamentos_contabeis', lancamentos, 'contabilidadeService:lancamentos_contabeis')
        );

      if (lError) throw lError;
      return undefined;
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Falha ao gerar lançamentos contábeis', { cause: e });
    }
  },

  async exportarSPED(empresaId: string): Promise<string> {
    try {
      const [lancamentos, empresa] = await Promise.all([
        this.listLancamentos(empresaId),
        supabase.from('empresas').select('cnpj, razao_social').eq('id', empresaId).single(),
      ]);

      if (empresa.error) throw empresa.error;

      return montarSpedEcd(lancamentos, {
        cnpj: empresa.data?.cnpj ?? '',
        razaoSocial: empresa.data?.razao_social ?? '',
      });
    } catch (e) {
      throw new Error('Falha ao exportar SPED', { cause: e });
    }
  },
};

/** Data SPED (AAAAMMDD) a partir do ISO (AAAA-MM-DD) devolvido pelo banco. */
const dataSped = (iso: string): string => (iso || '').slice(0, 10).replace(/-/g, '');

/** Valor SPED: vírgula decimal, ponto de milhar, sem símbolo. */
const valorSped = (v: number): string => {
  const n = Number.isFinite(v) ? v : 0;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

/** Caracteres que quebrariam a linha do arquivo (o separador é `|`). */
const limparCampo = (s: string): string => (s || '').replace(/[|\r\n]/g, ' ').trim();

/**
 * Gera o arquivo SPED Contábil (ECD) — leiaute 9.
 *
 * Antes disto o arquivo trazia `...` em campos obrigatórios: os registros 0000,
 * I250 e 9999 saíam inválidos e nenhum contador conseguia importá-los, embora a
 * tela anunciasse "exportado com sucesso".
 *
 * Blocos emitidos (o mínimo válido para uma escrituração de folha):
 *   • 0000 — abertura, identificação da empresa e período;
 *   • I050 — plano de contas, uma linha por conta citada nos lançamentos;
 *   • I200/I250 — lançamento e suas partidas (débito e crédito);
 *   • 9990 — encerramento do bloco I com a contagem de linhas;
 *   • 9999 — encerramento do arquivo com a contagem total de linhas.
 *
 * O período é derivado dos lançamentos; com a trilha vazia usa o ano corrente,
 * que ainda produz um arquivo estruturalmente válido (sem movimento).
 */
export function montarSpedEcd(
  lancamentos: LancamentoComContas[],
  empresa: { cnpj: string; razaoSocial: string }
): string {
  const linhas: string[] = [];

  const datas = lancamentos
    .map((l) => l.data_lancamento)
    .filter(Boolean)
    .sort();
  const anoAtual = todayLocalISO().slice(0, 4);
  const inicio = datas.length ? dataSped(datas[0]) : `${anoAtual}0101`;
  const fim = datas.length ? dataSped(datas[datas.length - 1]) : `${anoAtual}1231`;

  linhas.push(
    [
      '0000',
      'LECD',
      inicio,
      fim,
      limparCampo(empresa.razaoSocial),
      (empresa.cnpj || '').replace(/\D/g, ''),
      '', // UF — não faz parte do cadastro de empresas
      '', // Inscrição estadual — não faz parte do cadastro
      '', // Código do município (IBGE)
      '', // Inscrição municipal
      '', // Suframa
      '1', // Indicador de situação especial (1 = normal)
      '0', // Indicador de entidade sujeita ao PIS/COFINS por regime especial
      '0', // Perfil da escrituração (0 = completo)
      '0', // Quantidade de escriturações anteriores no ano
    ].join('|')
  );

  // I050 — uma conta por vez, na ordem de código, para o plano sair determinístico.
  const contas = new Map<string, Tables<'plano_contas'>>();
  for (const l of lancamentos) {
    if (l.conta_debito) contas.set(l.conta_debito.codigo, l.conta_debito);
    if (l.conta_credito) contas.set(l.conta_credito.codigo, l.conta_credito);
  }
  let seqConta = 0;
  for (const conta of [...contas.values()].sort((a, b) => a.codigo.localeCompare(b.codigo))) {
    seqConta += 1;
    linhas.push(['I050', inicio, '01', conta.codigo, limparCampo(conta.nome).slice(0, 60), seqConta].join('|'));
  }

  lancamentos.forEach((l, idx) => {
    const data = dataSped(l.data_lancamento);
    const valor = valorSped(l.valor);
    const historico = limparCampo(l.descricao).slice(0, 60);

    linhas.push(['I200', String(idx + 1).padStart(5, '0'), data, valor, 'N', '', '', '', historico].join('|'));

    const partida = (codigo: string | undefined, indicador: 'D' | 'C', seq: number) =>
      ['I250', (codigo || '').replace(/\./g, ''), '', '', '', '', valor, indicador, seq, limparCampo(historico)].join(
        '|'
      );
    linhas.push(partida(l.conta_debito?.codigo, 'D', 1));
    linhas.push(partida(l.conta_credito?.codigo, 'C', 2));
  });

  // 9990 conta as linhas do bloco I (abertura + contas + lançamentos + partidas).
  const blocoI = linhas.filter((l) => l.startsWith('|I')).length + 1;
  linhas.push(['9990', blocoI].join('|'));
  // 9999 conta todas as linhas do arquivo, inclusive ele mesmo.
  linhas.push(['9999', linhas.length + 1].join('|'));

  // O `|` do começo existe em cada registro; o array já não o traz.
  return linhas.map((l) => `|${l}|\r\n`).join('');
}
