/**
 * RUNBOOK DE BACKUP/DR (`public.dp_backup_runbook`) — 24 passos em produção,
 * até agora sem nenhuma porta de entrada no front.
 *
 * A tela que usa este hook REGISTRA o ensaio; ela nunca executa comando
 * nenhum. `step_command` é texto exibido — não há exec, shell, fetch ou RPC
 * que receba esse campo.
 *
 * FASES: a tabela não tem coluna de fase, mas a numeração dos passos é o
 * agrupamento real do dado (1-9 restauração, 10-19 segredos, 20-29 DR, 30-39
 * staging). `faseDoPasso` lê a dezena do `step_number`, com fase final
 * "Outros" para que nenhum passo futuro desapareça da tela.
 *
 * REGISTRO DO ENSAIO: quem marcou e quando vai para a trilha de auditoria que
 * o repo já usa — RPC `registrar_auditoria`, que deriva o autor de
 * `auth.uid()` no servidor (cliente não informa autor) e valida o escopo de
 * empresa. A leitura usa `listar_auditoria` (admin/rh), filtrada pela entidade
 * `dp_backup_runbook`.
 */
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json, Tables } from '@/integrations/supabase/types';
import type { Ambiente } from '@/hooks/useEnvironments';

export type PassoRunbook = Tables<'dp_backup_runbook'>;

const COLUNAS_PASSO = 'id,step_number,step_title,step_command,step_notes,is_destructive,created_at';

export const RUNBOOK_STALE_MS = 60_000;

/** Entidade e ação com que o ensaio entra na trilha de auditoria. */
export const ENTIDADE_RUNBOOK = 'dp_backup_runbook';
export const ACAO_ENSAIO = 'SIGN';

export interface FaseRunbook {
  id: string;
  /** Dezena do `step_number`; `-1` é a fase final de captura. */
  dezena: number;
  titulo: string;
  descricao: string;
}

export const FASES_RUNBOOK: readonly FaseRunbook[] = [
  {
    id: 'restauracao',
    dezena: 0,
    titulo: 'Fase 1 — Restauração e validação de backup',
    descricao: 'Teste de restauração em ambiente isolado e validação de integridade.',
  },
  {
    id: 'segredos',
    dezena: 1,
    titulo: 'Fase 2 — Migração de segredos',
    descricao: 'Troca de variáveis em texto claro por segredos e usuário de baixo privilégio.',
  },
  {
    id: 'dr',
    dezena: 2,
    titulo: 'Fase 3 — Recuperação de desastre (DR)',
    descricao: 'Declaração do incidente, restore por PITR e validação pós-restore.',
  },
  {
    id: 'staging',
    dezena: 3,
    titulo: 'Fase 4 — Staging e CI',
    descricao: 'Criação do ambiente de staging e execução dos testes de migração.',
  },
  {
    id: 'outros',
    dezena: -1,
    titulo: 'Fase 5 — Outros passos',
    descricao: 'Passos fora das faixas de numeração conhecidas.',
  },
];

const FASE_CAPTURA = FASES_RUNBOOK[FASES_RUNBOOK.length - 1];

export function faseDoPasso(passo: Pick<PassoRunbook, 'step_number'>): FaseRunbook {
  const dezena = Math.floor(passo.step_number / 10);
  return FASES_RUNBOOK.find((fase) => fase.dezena === dezena) ?? FASE_CAPTURA;
}

export interface GrupoFase {
  fase: FaseRunbook;
  passos: PassoRunbook[];
}

/** Agrupa na ordem de execução (fase, depois `step_number`); fases vazias saem fora. */
export function agruparPorFase(passos: readonly PassoRunbook[]): GrupoFase[] {
  return FASES_RUNBOOK.map((fase) => ({
    fase,
    passos: passos.filter((passo) => faseDoPasso(passo).id === fase.id).sort((a, b) => a.step_number - b.step_number),
  })).filter((grupo) => grupo.passos.length > 0);
}

/**
 * PASSO OBRIGATÓRIO = passo não destrutivo.
 *
 * Em ensaio o passo destrutivo é opcional por definição: ele pode ser
 * inexequível no ambiente escolhido (não se destrói produção para treinar), e
 * a tela registra em vez de executar. Já verificação, validação e comunicação
 * não têm desculpa — são o que a fase precisa entregar para a próxima começar.
 */
export function passoObrigatorio(passo: Pick<PassoRunbook, 'is_destructive'>): boolean {
  return !passo.is_destructive;
}

export function passosObrigatoriosPendentes(grupo: GrupoFase, concluidos: ReadonlySet<string>): PassoRunbook[] {
  return grupo.passos.filter((passo) => passoObrigatorio(passo) && !concluidos.has(passo.id));
}

/** Uma fase só libera a seguinte quando não tem passo obrigatório pendente. */
export function podeAvancarDeFase(grupo: GrupoFase, concluidos: ReadonlySet<string>): boolean {
  return passosObrigatoriosPendentes(grupo, concluidos).length === 0;
}

/**
 * Fases liberadas: a primeira sempre; cada seguinte só quando TODAS as
 * anteriores podem avançar. Devolve o conjunto de ids liberados.
 */
export function fasesLiberadas(grupos: readonly GrupoFase[], concluidos: ReadonlySet<string>): Set<string> {
  const liberadas = new Set<string>();
  let anterioresOk = true;
  for (const grupo of grupos) {
    if (anterioresOk) liberadas.add(grupo.fase.id);
    anterioresOk = anterioresOk && podeAvancarDeFase(grupo, concluidos);
  }
  return liberadas;
}

export function useBackupRunbook() {
  const query = useQuery({
    queryKey: ['dp-backup-runbook'],
    staleTime: RUNBOOK_STALE_MS,
    queryFn: async (): Promise<PassoRunbook[]> => {
      const { data, error } = await supabase
        .from('dp_backup_runbook')
        .select(COLUNAS_PASSO)
        .order('step_number', { ascending: true });
      if (error) throw error;
      return (data ?? []) as PassoRunbook[];
    },
  });

  const passos = useMemo(() => query.data ?? [], [query.data]);
  const grupos = useMemo(() => agruparPorFase(passos), [passos]);

  return {
    passos,
    grupos,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}

// ── Ensaio de DR ────────────────────────────────────────────────────────────

export interface MarcacaoPasso {
  passoId: string;
  /** Nome ou e-mail gravados no evento; `null` quando o payload não os trouxe. */
  quem: string | null;
  /** `user_id` derivado de `auth.uid()` no servidor. */
  userId: string | null;
  quandoEm: string;
  ambiente: string | null;
}

export interface ContextoMarcacao {
  isAdmin: boolean;
  empresaId?: string;
  concluidos: ReadonlySet<string>;
  faseLiberada: boolean;
}

export interface MarcarPassoParams {
  passo: PassoRunbook;
  ambiente: Ambiente;
  /** Nome do ambiente digitado na confirmação em dois tempos (passo destrutivo). */
  confirmacaoAmbiente?: string;
}

export type MotivoRecusa =
  'sem-empresa' | 'fase-bloqueada' | 'ja-concluido' | 'confirmacao-invalida' | 'producao-exige-admin';

export type VeredictoMarcacao = { ok: true } | { ok: false; motivo: MotivoRecusa; mensagem: string };

/**
 * REGRAS DE NEGÓCIO do ensaio, em um único lugar e à prova de UI:
 *  1. sem empresa no escopo não se registra nada (a trilha exige empresa);
 *  2. fase bloqueada por passo obrigatório pendente não aceita marcação;
 *  3. passo já concluído não é remarcado;
 *  4. passo destrutivo exige confirmação em dois tempos — digitar o nome exato
 *     do ambiente;
 *  5. passo destrutivo em ambiente de produção só com papel admin.
 * Falha fechada: qualquer dado faltando vira recusa.
 */
export function validarMarcacao(params: MarcarPassoParams, ctx: ContextoMarcacao): VeredictoMarcacao {
  const { passo, ambiente, confirmacaoAmbiente } = params;

  if (!ctx.empresaId) {
    return { ok: false, motivo: 'sem-empresa', mensagem: 'Selecione uma empresa antes de registrar o ensaio.' };
  }
  if (!ctx.faseLiberada) {
    return {
      ok: false,
      motivo: 'fase-bloqueada',
      mensagem: 'Conclua os passos obrigatórios das fases anteriores antes de avançar.',
    };
  }
  if (ctx.concluidos.has(passo.id)) {
    return { ok: false, motivo: 'ja-concluido', mensagem: 'Este passo já foi registrado como concluído.' };
  }
  if (passo.is_destructive) {
    if (ambiente.is_production && !ctx.isAdmin) {
      return {
        ok: false,
        motivo: 'producao-exige-admin',
        mensagem: 'Passo destrutivo em ambiente de produção só pode ser marcado por administrador.',
      };
    }
    if ((confirmacaoAmbiente ?? '').trim() !== ambiente.env_name) {
      return {
        ok: false,
        motivo: 'confirmacao-invalida',
        mensagem: `Digite exatamente "${ambiente.env_name}" para confirmar o passo destrutivo.`,
      };
    }
  }
  return { ok: true };
}

interface LinhaTrilha {
  id: string;
  registro_id: string;
  acao: string;
  user_id: string | null;
  created_at: string;
  payload: Json;
}

/** Extrai o bloco `novos` que `registrar_auditoria` grava em `payload`. */
function lerNovos(payload: Json): Record<string, unknown> {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const novos = (payload as Record<string, unknown>).novos;
    if (novos && typeof novos === 'object' && !Array.isArray(novos)) return novos as Record<string, unknown>;
  }
  return {};
}

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null;
}

export const ENSAIO_LIMITE_EVENTOS = 500;

export interface AutorEnsaio {
  nome?: string;
  email?: string;
}

/**
 * Marcações do ensaio: uma por passo (a mais recente), lidas da trilha real.
 * Sem empresa no escopo a consulta nem é disparada — e `concluidos` fica vazio,
 * de modo que nenhuma fase avança por omissão.
 */
export function useEnsaioDr(empresaId: string | undefined, autor: AutorEnsaio = {}) {
  const queryClient = useQueryClient();
  const chave = ['dp-backup-runbook', 'ensaio', empresaId];

  const query = useQuery({
    queryKey: chave,
    enabled: !!empresaId,
    staleTime: RUNBOOK_STALE_MS,
    queryFn: async (): Promise<MarcacaoPasso[]> => {
      const { data, error } = await supabase.rpc('listar_auditoria', {
        p_empresa_id: empresaId!,
        p_tabela: ENTIDADE_RUNBOOK,
        p_acao: ACAO_ENSAIO,
        p_limite: ENSAIO_LIMITE_EVENTOS,
      });
      if (error) throw error;
      const linhas = (data ?? []) as unknown as LinhaTrilha[];
      // A RPC devolve do mais recente para o mais antigo: a primeira marcação
      // de cada passo é a que vale.
      const porPasso = new Map<string, MarcacaoPasso>();
      for (const linha of linhas) {
        if (porPasso.has(linha.registro_id)) continue;
        const novos = lerNovos(linha.payload);
        porPasso.set(linha.registro_id, {
          passoId: linha.registro_id,
          quem: texto(novos.marcado_por_nome) ?? texto(novos.marcado_por_email),
          userId: linha.user_id ?? null,
          quandoEm: texto(novos.marcado_em) ?? linha.created_at,
          ambiente: texto(novos.ambiente),
        });
      }
      return [...porPasso.values()];
    },
  });

  const marcacoes = useMemo(() => {
    const mapa = new Map<string, MarcacaoPasso>();
    for (const marcacao of query.data ?? []) mapa.set(marcacao.passoId, marcacao);
    return mapa;
  }, [query.data]);

  const concluidos = useMemo(() => new Set(marcacoes.keys()), [marcacoes]);

  const marcarPasso = useMutation({
    mutationFn: async (params: MarcarPassoParams & { ctx: Omit<ContextoMarcacao, 'concluidos' | 'empresaId'> }) => {
      const veredicto = validarMarcacao(params, {
        ...params.ctx,
        empresaId,
        concluidos,
      });
      if (!veredicto.ok) throw new Error(veredicto.mensagem);

      const { passo, ambiente } = params;
      const { data, error } = await supabase.rpc('registrar_auditoria', {
        p_tabela: ENTIDADE_RUNBOOK,
        p_registro_id: passo.id,
        p_acao: ACAO_ENSAIO,
        p_dados_novos: {
          ensaio: 'dr',
          passo_numero: passo.step_number,
          passo_titulo: passo.step_title,
          passo_destrutivo: passo.is_destructive,
          ambiente: ambiente.env_name,
          ambiente_producao: ambiente.is_production,
          marcado_em: new Date().toISOString(),
          marcado_por_nome: autor.nome ?? null,
          marcado_por_email: autor.email ?? null,
          empresa_id: empresaId ?? null,
          // O sistema não executa comando: o passo é apenas atestado.
          comando_executado: false,
        } as Json,
        p_empresa_id: empresaId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dp-backup-runbook', 'ensaio'] });
    },
  });

  return {
    marcacoes,
    concluidos,
    marcarPasso,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}

// ── Edição do runbook (somente admin) ───────────────────────────────────────

export interface EdicaoPassoRunbook {
  id: string;
  step_title: string;
  step_command: string | null;
  step_notes: string | null;
}

/**
 * Edição do runbook exige papel admin — o mesmo `isAdmin` do `AuthContext` que
 * o `AdminRoute` já usa. A checagem fica na mutation (falha fechada), não só no
 * botão: UI escondida não é autorização.
 */
export function useEditarPassoRunbook(isAdmin: boolean) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (edicao: EdicaoPassoRunbook) => {
      if (!isAdmin) throw new Error('Apenas administradores podem editar o runbook.');
      if (edicao.step_title.trim() === '') throw new Error('O título do passo não pode ficar vazio.');

      const { error } = await supabase
        .from('dp_backup_runbook')
        .update({
          step_title: edicao.step_title.trim(),
          step_command: edicao.step_command?.trim() || null,
          step_notes: edicao.step_notes?.trim() || null,
        })
        .eq('id', edicao.id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dp-backup-runbook'] });
    },
  });
}
