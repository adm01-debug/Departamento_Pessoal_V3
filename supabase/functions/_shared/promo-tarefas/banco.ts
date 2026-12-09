/**
 * A porta das edges para o banco. As regras moram nas funções SQL da
 * migration-modelo (`tarefas_processar_evento`, `tarefas_api_listar`,
 * `tarefas_api_atualizar`): as implementações aqui só chamam essas funções.
 */
export interface EventoRecebido {
  evento_id: string;
  tipo: string;
  origem: string | null;
  dados: Record<string, unknown>;
}

export interface ResultadoDoEvento {
  repetido: boolean;
  criadas: string[];
  concluidas: string[];
}

export interface ResultadoAtualizacao {
  ok: boolean;
  erro?: 'nao_encontrada' | 'versao_desatualizada' | 'campo_nao_permitido' | 'campo_travado' | 'conclusao_por_evento' | 'checklist_obrigatorio';
  versao?: number;
  campo?: string;
}

export interface BancoTarefas {
  processarEvento(evento: EventoRecebido): Promise<ResultadoDoEvento>;
  listar(filtro: { responsavel_id: string; desde_seq?: number }): Promise<unknown>;
  atualizar(pedido: {
    tarefa_id: string;
    versao: number;
    patch: Record<string, unknown>;
    autor_id: string;
  }): Promise<ResultadoAtualizacao>;
}

/** Erros de trava levantados pelos gatilhos (hint do `raise`) viram resposta, não 500. */
export function travaDoErro(erro: unknown): ResultadoAtualizacao['erro'] | null {
  const texto = JSON.stringify(erro ?? '') + String((erro as { message?: string })?.message ?? '');
  if (texto.includes('conclusao_por_evento') || texto.includes('só conclui pelo evento')) return 'conclusao_por_evento';
  if (texto.includes('checklist_obrigatorio') || texto.includes('item obrigatório pendente')) return 'checklist_obrigatorio';
  return null;
}
