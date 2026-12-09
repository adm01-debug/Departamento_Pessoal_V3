/**
 * PAINEL DE MANUTENÇÃO E OBSERVABILIDADE — regras puras.
 *
 * Catálogo das rotinas de manutenção que existem no banco e até agora não
 * tinham porta de entrada, mais as traduções e máscaras que o painel aplica.
 * Nada aqui toca rede: tudo é função pura, testável sem Supabase.
 *
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║ POR QUE AS ROTINAS NÃO SÃO CHAMADAS DIRETO DO NAVEGADOR                  ║
 * ║                                                                          ║
 * ║ `purgar_ferias_reconciliacao_logs_antigos()` e                           ║
 * ║ `cleanup_ciencia_rate_limits()` têm EXECUTE só para `service_role`       ║
 * ║ (medido no canônico em 09/12/2026: `has_function_privilege`              ║
 * ║ ('authenticated', …) = false nas duas; a ACL está em                     ║
 * ║ 20261209200000_versiona_funcoes_orfas.sql:647-653). Chamar por           ║
 * ║ `supabase.rpc` com o JWT do usuário devolveria 42501. A porta é a edge   ║
 * ║ `manutencao-observabilidade`, que exige papel admin e só então executa   ║
 * ║ com a chave de serviço — mesmo padrão de `admin-usuarios` para           ║
 * ║ `login_lockouts`.                                                        ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
import { maskGeneric } from '@/utils/piiMask';

/** Rotinas que o painel pode executar. Qualquer outro nome é recusado na edge. */
export type IdRotinaManutencao = 'purgar_ferias_reconciliacao_logs_antigos' | 'cleanup_ciencia_rate_limits';

export interface DefinicaoRotina {
  id: IdRotinaManutencao;
  /** Nome na tela, em português. */
  nome: string;
  /** O que a rotina faz, em uma frase que um não-dev entende. */
  oQueFaz: string;
  /**
   * Texto da confirmação: diz em palavras o que vai acontecer ao clicar.
   * É exigência de negócio, não enfeite — execução sem confirmação explícita
   * não existe neste painel.
   */
  textoConfirmacao: string;
  /** `true` quando a rotina apaga linha (expurgo): confirmação destrutiva. */
  expurgo: boolean;
  /** Job de cron que já roda a rotina — de onde vem a última execução automática. */
  jobCron: string;
  /** Unidade do número devolvido, para a mensagem de resultado. */
  unidade: string;
  /** `false` quando a função é `void` e não há quantas linhas relatar. */
  devolveContagem: boolean;
}

export const ROTINAS_MANUTENCAO: readonly DefinicaoRotina[] = [
  {
    id: 'purgar_ferias_reconciliacao_logs_antigos',
    nome: 'Expurgo de log antigo de reconciliação de férias',
    oQueFaz:
      'Apaga de ferias_reconciliacao_logs os registros com mais de 90 dias. O histórico recente de reconciliação continua intacto.',
    textoConfirmacao:
      'Vou apagar os registros de ferias_reconciliacao_logs com mais de 90 dias. A exclusão é definitiva e não tem desfazer. Nenhum cálculo de férias é refeito e nenhum dado de colaborador é alterado. Ao terminar, mostro quantas linhas foram apagadas.',
    expurgo: true,
    jobCron: 'purgar_ferias_reconciliacao_logs_diario',
    unidade: 'linhas apagadas',
    devolveContagem: true,
  },
  {
    id: 'cleanup_ciencia_rate_limits',
    nome: 'Limpeza do rate limit da ciência de medida',
    oQueFaz:
      'Zera os contadores vencidos do rate limit das consultas públicas de ciência de medida disciplinar (a página que o colaborador abre pelo link do comunicado).',
    textoConfirmacao:
      'Vou limpar os contadores vencidos do rate limit da página pública de ciência de medida. Isso não libera ninguém que esteja dentro da janela ativa de bloqueio e não apaga medida, comunicado nem ciência registrada. A função não devolve contagem: ao terminar, informo apenas que executou.',
    expurgo: false,
    jobCron: 'cleanup-ciencia-rate-limits',
    unidade: 'contadores vencidos',
    devolveContagem: false,
  },
];

export function rotinaPorId(id: string): DefinicaoRotina | undefined {
  return ROTINAS_MANUTENCAO.find((r) => r.id === id);
}

export const ERRO_EXECUTAR_EXIGE_ADMIN = 'Executar rotina de manutenção exige papel de administrador.';

/** Frase de resultado depois da execução — sempre com o número de linhas. */
export function descreverResultado(rotina: DefinicaoRotina, linhasAfetadas: number | null): string {
  if (!rotina.devolveContagem || linhasAfetadas === null) {
    return `${rotina.nome}: executada. A rotina não devolve contagem de linhas.`;
  }
  if (linhasAfetadas === 0) return `${rotina.nome}: executada. Nenhuma linha se encaixava no critério.`;
  const plural = linhasAfetadas === 1 ? '1 linha' : `${linhasAfetadas} linhas`;
  return `${rotina.nome}: executada. ${plural} (${rotina.unidade}).`;
}

// ── Advisors de segurança (public.dp_security_advisors) ──────────────────────

export interface LinhaAdvisor {
  category: string | null;
  object_name: string | null;
  severity: string | null;
  fix_sql: string | null;
}

/** HIGH primeiro: o painel ordena por risco, não por nome. */
export function ordemSeveridade(severity: string | null): number {
  const ordem: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  return ordem[(severity ?? '').toUpperCase()] ?? 3;
}

export function rotuloSeveridade(severity: string | null): string {
  const rotulos: Record<string, string> = { HIGH: 'Alta', MEDIUM: 'Média', LOW: 'Baixa' };
  return rotulos[(severity ?? '').toUpperCase()] ?? 'Indefinida';
}

/** O que fazer com o advisor, em português — a view só devolve o SQL cru. */
export function recomendacaoAdvisor(category: string | null): string {
  switch ((category ?? '').toUpperCase()) {
    case 'RLS_DISABLED':
      return 'Tabela dp_* sem RLS: qualquer usuário autenticado alcança todas as linhas. Ligar RLS e criar policy por empresa, em migration — este painel não aplica DDL.';
    case 'FUNCTION_NO_COMMENT':
      return 'Função dp_* sem comentário: ninguém sabe para que serve nem quem a chama. Documentar com COMMENT ON FUNCTION, em migration.';
    default:
      return 'Corrigir pelo SQL sugerido, em migration revisada — este painel não aplica DDL.';
  }
}

export function ordenarAdvisors(linhas: readonly LinhaAdvisor[]): LinhaAdvisor[] {
  return [...linhas].sort(
    (a, b) =>
      ordemSeveridade(a.severity) - ordemSeveridade(b.severity) ||
      (a.category ?? '').localeCompare(b.category ?? '') ||
      (a.object_name ?? '').localeCompare(b.object_name ?? '')
  );
}

/**
 * Leitura do gatilho de evento `rls_auto_enable` pelo EFEITO.
 *
 * O gatilho não se chama: ele dispara em `ddl_command_end` e liga RLS em
 * tabela nova de `public`. O catálogo (`pg_event_trigger`) não tem caminho de
 * leitura pelo aplicativo — PostgREST só expõe `public` e não existe RPC que
 * devolva gatilhos de evento. O que é verificável é a consequência: advisor
 * `RLS_DISABLED` em zero significa que nenhuma tabela dp_* ficou sem RLS.
 */
export function efeitoRlsAutoEnable(linhas: readonly LinhaAdvisor[]): {
  tabelasSemRls: number;
  coerente: boolean;
  texto: string;
} {
  const tabelasSemRls = linhas.filter((l) => (l.category ?? '').toUpperCase() === 'RLS_DISABLED').length;
  return {
    tabelasSemRls,
    coerente: tabelasSemRls === 0,
    texto:
      tabelasSemRls === 0
        ? 'Nenhuma tabela dp_* sem RLS — compatível com o gatilho ligado e funcionando.'
        : `${tabelasSemRls} tabela(s) dp_* sem RLS: o gatilho não ligou RLS nelas, ou elas nasceram antes dele. Verificar antes de criar tabela nova.`,
  };
}

// ── Trilha de acesso a dado bancário (public.auditoria_acesso_bancario) ─────

export interface LinhaAcessoBancario {
  id: string;
  action: string;
  table_name: string;
  record_id: string | null;
  campos: string[] | null;
  ip_address: string | null;
  user_id: string | null;
  created_at: string | null;
}

export interface LinhaAcessoBancarioMascarada extends LinhaAcessoBancario {
  record_id_mascarado: string;
  ip_mascarado: string;
  autor_mascarado: string;
}

/**
 * Máscara INCONDICIONAL — não passa por `usePiiMask`.
 *
 * `usePiiMask` libera o valor inteiro para admin/rh porque RH precisa operar
 * folha com CPF na tela. Aqui a regra é outra: dado bancário aparece sempre
 * mascarado, para qualquer papel, inclusive admin. Quem precisa do número da
 * conta usa a tela de conta bancária (que registra o acesso), não a trilha.
 */
export function mascararLinhaAcessoBancario(linha: LinhaAcessoBancario): LinhaAcessoBancarioMascarada {
  return {
    ...linha,
    record_id_mascarado: linha.record_id ? maskGeneric(linha.record_id) : '—',
    ip_mascarado: linha.ip_address ? maskGeneric(linha.ip_address) : '—',
    autor_mascarado: linha.user_id ? `${linha.user_id.slice(0, 8)}…` : 'rotina do servidor',
  };
}

/** Texto do estado vazio: aqui vazio é o esperado, e o painel diz por quê. */
export const VAZIO_ACESSO_BANCARIO_TITULO = 'Nenhum acesso a dado bancário registrado';
export const VAZIO_ACESSO_BANCARIO_DESCRICAO =
  'Vazio aqui é o estado esperado, não falha de carregamento: a tabela só recebe linha quando alguém lê conta bancária descriptografada, e hoje nenhuma tela do sistema faz essa leitura. Se aparecer linha, alguém leu — e a trilha é só de leitura, sem editar nem excluir.';

// ── Homologação do Nine Box (public.ninebox_permissoes_homologacao) ─────────

export interface LinhaNineboxHomologacao {
  user_id: string;
  habilitado: boolean;
  criado_em: string;
  expira_em: string;
}

export interface LinhaNineboxComEstado extends LinhaNineboxHomologacao {
  /** `habilitado` e dentro do prazo. */
  vigente: boolean;
  /** `habilitado` mas com `expira_em` no passado. */
  vencida: boolean;
}

export function estadoNinebox(linha: LinhaNineboxHomologacao, agora: Date): LinhaNineboxComEstado {
  const expira = new Date(linha.expira_em).getTime();
  const noPrazo = Number.isFinite(expira) && expira > agora.getTime();
  return { ...linha, vigente: linha.habilitado && noPrazo, vencida: linha.habilitado && !noPrazo };
}

// ── Trilha unificada de auditoria (public.v_audit_events_unified) ────────────

export interface LinhaTrilhaUnificada {
  source_table: string | null;
  entidade: string | null;
  entidade_id: string | null;
  acao: string | null;
  user_id: string | null;
  created_at: string | null;
}

export const FILTRO_TODOS = '__todos__';

/** Tipos de evento disponíveis para filtro, derivados do que voltou. */
export function tiposDeEvento(linhas: readonly LinhaTrilhaUnificada[]): string[] {
  return Array.from(new Set(linhas.map((l) => l.acao).filter((a): a is string => !!a))).sort((a, b) =>
    a.localeCompare(b)
  );
}

/** Atores (user_id) disponíveis para filtro. */
export function atoresDaTrilha(linhas: readonly LinhaTrilhaUnificada[]): string[] {
  return Array.from(new Set(linhas.map((l) => l.user_id).filter((u): u is string => !!u))).sort((a, b) =>
    a.localeCompare(b)
  );
}

/**
 * Filtro de ator e tipo de evento aplicado no cliente — o recorte de PERÍODO
 * é feito no banco (`gte`/`lte` no `created_at`), porque é ele que limita o
 * volume lido. Ator e tipo só existem depois de ler a página.
 */
export function filtrarTrilha(
  linhas: readonly LinhaTrilhaUnificada[],
  filtro: { ator: string; tipoEvento: string }
): LinhaTrilhaUnificada[] {
  return linhas.filter(
    (l) =>
      (filtro.ator === FILTRO_TODOS || l.user_id === filtro.ator) &&
      (filtro.tipoEvento === FILTRO_TODOS || l.acao === filtro.tipoEvento)
  );
}
