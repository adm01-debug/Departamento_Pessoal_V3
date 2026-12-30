/**
 * ATIVIDADE POR USUÁRIO — regras puras da trilha de `get_audit_trail_by_user`.
 *
 * A RPC lê `public.v_audit_events_unified`, que UNE `audit_log` e
 * `auditoria_logs`. Os dois guardam o MESMO evento gravado pelo trigger, então
 * a view devolve o mesmo fato mais de uma vez (medido no banco canônico em
 * 2026-12-17: 1.322 linhas para 625 eventos distintos de um único usuário).
 * Mostrar a contagem crua seria dizer que a pessoa mexeu no dobro das coisas.
 * Por isso `dedupEventosAtividade` agrupa por (data, entidade, registro, ação)
 * e guarda de QUANTAS fontes aquele fato veio — a repetição vira informação de
 * procedência, não volume.
 *
 * Os campos `dados_anteriores` / `dados_novos` NÃO são tratados aqui nem
 * exibidos no painel: são PII do colaborador e já têm superfície própria (o
 * drawer da página de Auditoria, com máscara na exportação).
 */

/** Linha crua devolvida por `get_audit_trail_by_user`. */
export interface EventoAtividadeUsuario {
  source_table: string | null;
  entidade: string | null;
  entidade_id: string | null;
  acao: string | null;
  created_at: string | null;
}

/** Evento já consolidado: um fato, com a lista de fontes que o registraram. */
export interface EventoConsolidado {
  chave: string;
  entidade: string;
  entidade_id: string;
  acao: string;
  created_at: string;
  fontes: string[];
}

/** Usuário selecionável, derivado da trilha já carregada pela página. */
export interface UsuarioDaTrilha {
  id: string;
  email: string;
  eventos: number;
}

export interface ResumoAtividadeUsuario {
  total: number;
  inseridos: number;
  alterados: number;
  excluidos: number;
  entidades: number;
}

/** Teto de linhas pedidas à RPC (a RPC aplica LIMIT antes da deduplicação). */
export const LIMITE_ATIVIDADE_USUARIO = 300;

function chaveDoEvento(evento: EventoAtividadeUsuario): string {
  return [evento.created_at ?? '', evento.entidade ?? '', evento.entidade_id ?? '', evento.acao ?? ''].join('|');
}

/**
 * Colapsa o mesmo fato vindo de fontes diferentes. Mantém a ordem de entrada
 * (a RPC já devolve do mais recente para o mais antigo).
 */
export function dedupEventosAtividade(eventos: EventoAtividadeUsuario[]): EventoConsolidado[] {
  const porChave = new Map<string, EventoConsolidado>();

  for (const evento of eventos) {
    const chave = chaveDoEvento(evento);
    const existente = porChave.get(chave);
    const fonte = evento.source_table ?? 'desconhecida';

    if (existente) {
      if (!existente.fontes.includes(fonte)) existente.fontes.push(fonte);
      continue;
    }

    porChave.set(chave, {
      chave,
      entidade: evento.entidade ?? '—',
      entidade_id: evento.entidade_id ?? '—',
      acao: evento.acao ?? '—',
      created_at: evento.created_at ?? '',
      fontes: [fonte],
    });
  }

  return Array.from(porChave.values());
}

export function resumirAtividadeUsuario(eventos: EventoConsolidado[]): ResumoAtividadeUsuario {
  const entidades = new Set<string>();
  let inseridos = 0;
  let alterados = 0;
  let excluidos = 0;

  for (const evento of eventos) {
    entidades.add(evento.entidade);
    const acao = evento.acao.toUpperCase();
    if (acao === 'INSERT') inseridos += 1;
    else if (acao === 'UPDATE') alterados += 1;
    else if (acao === 'DELETE') excluidos += 1;
  }

  return { total: eventos.length, inseridos, alterados, excluidos, entidades: entidades.size };
}

export function rotuloAcao(acao: string): string {
  switch (acao.toUpperCase()) {
    case 'INSERT':
      return 'Inclusão';
    case 'UPDATE':
      return 'Alteração';
    case 'DELETE':
      return 'Exclusão';
    default:
      return acao;
  }
}

/**
 * Lista de usuários para o seletor, montada a partir da trilha que a página já
 * carregou — evita uma segunda consulta só para descobrir quem aparece no log.
 * Registros sem `user_id` (ação do sistema) ficam de fora: a RPC exige um id.
 */
export function usuariosDaTrilha(
  linhas: Array<{ user_id?: string | null; user_email?: string | null }>
): UsuarioDaTrilha[] {
  const porId = new Map<string, UsuarioDaTrilha>();

  for (const linha of linhas) {
    const id = linha.user_id;
    if (!id) continue;

    const existente = porId.get(id);
    if (existente) {
      existente.eventos += 1;
      if (existente.email === id && linha.user_email) existente.email = linha.user_email;
      continue;
    }

    porId.set(id, { id, email: linha.user_email || id, eventos: 1 });
  }

  return Array.from(porId.values()).sort((a, b) => b.eventos - a.eventos || a.email.localeCompare(b.email, 'pt-BR'));
}
