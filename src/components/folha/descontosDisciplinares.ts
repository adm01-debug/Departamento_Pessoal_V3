/**
 * REGRAS DO DESCONTO DISCIPLINAR QUE AINDA NÃO ENTROU NO HOLERITE.
 *
 * O banco enfileira o desconto quando a medida passa a `aplicada`
 * (`aplicar_medida_folha_ponto`, já chamado pela tela da medida) gravando uma
 * linha `medidas_disciplinares_integracao` com `tipo_integracao =
 * 'lancamento_folha_pendente'`. Quem transforma a fila em lançamento é
 * `consumir_pendencias_medida_no_holerite(p_holerite_id, p_colaborador_id,
 * p_competencia)` — SECURITY DEFINER, EXECUTE para `authenticated`, com guarda
 * `pode_gerir_rh(empresa_id)` — que não tinha nenhum chamador: o desconto
 * decidido pelo RH nunca chegava ao holerite.
 *
 * Tudo aqui é função pura; a UI decide com estes predicados.
 */

/** Linha da fila lida de `medidas_disciplinares_integracao`. */
export interface PendenciaDescontoRow {
  id: string;
  medida_id: string | null;
  colaborador_id: string | null;
  competencia: string | null;
  valor: number | null;
  dias: number | null;
  status: string | null;
  tipo_integracao: string | null;
}

/** Holerite da competência selecionada (espelho de `folha_itens`). */
export interface HoleriteDaCompetencia {
  id: string;
  colaborador_id: string | null;
  colaborador_nome: string | null;
}

/** Pendência já cruzada com o holerite, pronta para a tabela. */
export interface PendenciaConsolidada {
  id: string;
  colaboradorId: string;
  colaboradorNome: string;
  competencia: string | null;
  valor: number;
  dias: number;
  /** Holerite da competência; `null` quando o holerite ainda não existe. */
  holeriteId: string | null;
  /** Motivo em PT-BR quando a aplicação está bloqueada; `null` quando libera. */
  bloqueio: string | null;
}

export const TIPO_PENDENCIA_FOLHA = 'lancamento_folha_pendente';
export const MOTIVO_SEM_HOLERITE =
  'Holerite desta competência ainda não existe: calcule a folha antes de aplicar o desconto.';
export const MOTIVO_SEM_PAPEL = 'Só RH ou administrador pode aplicar desconto disciplinar no holerite.';

function numero(valor: number | string | null | undefined): number {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

/**
 * Só entra na tela a fila de desconto em folha ainda pendente e cuja
 * competência já venceu — é o mesmo recorte do `WHERE` da RPC, para a tela não
 * oferecer um botão que o banco recusaria.
 */
export function pendenciasDaCompetencia(linhas: PendenciaDescontoRow[], competencia: string): PendenciaDescontoRow[] {
  return linhas.filter(
    (l) =>
      l.tipo_integracao === TIPO_PENDENCIA_FOLHA &&
      l.status === 'pendente' &&
      !!l.colaborador_id &&
      (l.competencia === null || l.competencia <= competencia)
  );
}

export function consolidarPendencias(
  linhas: PendenciaDescontoRow[],
  holerites: HoleriteDaCompetencia[],
  competencia: string,
  podeAplicar: boolean
): PendenciaConsolidada[] {
  const porColaborador = new Map<string, HoleriteDaCompetencia>();
  for (const h of holerites) {
    if (h.colaborador_id && !porColaborador.has(h.colaborador_id)) porColaborador.set(h.colaborador_id, h);
  }

  return pendenciasDaCompetencia(linhas, competencia).map((l) => {
    const colaboradorId = l.colaborador_id as string;
    const holerite = porColaborador.get(colaboradorId) ?? null;
    return {
      id: l.id,
      colaboradorId,
      colaboradorNome: holerite?.colaborador_nome?.trim() || 'Colaborador sem holerite nesta competência',
      competencia: l.competencia,
      valor: numero(l.valor),
      dias: numero(l.dias),
      holeriteId: holerite?.id ?? null,
      bloqueio: !holerite ? MOTIVO_SEM_HOLERITE : !podeAplicar ? MOTIVO_SEM_PAPEL : null,
    };
  });
}

export interface ResumoPendencias {
  total: number;
  aplicaveis: number;
  bloqueadas: number;
  valorTotal: number;
}

export function resumirPendencias(pendencias: PendenciaConsolidada[]): ResumoPendencias {
  return pendencias.reduce<ResumoPendencias>(
    (acc, p) => ({
      total: acc.total + 1,
      aplicaveis: acc.aplicaveis + (p.bloqueio === null ? 1 : 0),
      bloqueadas: acc.bloqueadas + (p.bloqueio === null ? 0 : 1),
      valorTotal: acc.valorTotal + p.valor,
    }),
    { total: 0, aplicaveis: 0, bloqueadas: 0, valorTotal: 0 }
  );
}

/** Mensagem do retorno da RPC, que devolve a quantidade de lançamentos criados. */
export function mensagemConsumo(aplicados: number): string {
  if (aplicados <= 0) {
    return 'Nenhuma pendência foi aplicada: o banco não encontrou desconto pendente para este colaborador nesta competência.';
  }
  return `${aplicados} desconto(s) disciplinar(es) lançado(s) no holerite.`;
}
