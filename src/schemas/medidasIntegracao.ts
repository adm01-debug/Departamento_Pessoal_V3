/**
 * REGRAS DE NEGÓCIO da integração MEDIDA DISCIPLINAR → FOLHA/PONTO → eSOCIAL.
 *
 * O banco já faz o trabalho pesado e é a fonte da verdade:
 *   • `aplicar_medida_folha_ponto(uuid)` gera o afastamento (suspensão) ou o
 *     desligamento (justa causa) e enfileira o desconto em folha;
 *   • `enfileirar_esocial_medida_disciplinar(uuid)` cria o evento S-2299 (justa
 *     causa) ou S-2206 (suspensão), idempotente por medida;
 *   • os triggers `trg_medida_aplicada_integrar` e `trg_medida_esocial_on_aplicada`
 *     chamam as duas quando a medida passa a `aplicada`
 *     (supabase/migrations/20261209200000_versiona_funcoes_orfas.sql:496-536).
 *
 * Este módulo repete essas guardas ANTES da chamada, para a tela recusar com o
 * motivo em português em vez de deixar o `RAISE EXCEPTION` chegar como erro de
 * banco — e, no caso do teto do Art. 474, para não deixar a medida ser aplicada
 * com a integração gravada como `erro` pelo `EXCEPTION WHEN OTHERS` do trigger.
 *
 * Tudo aqui é função pura: a UI e os hooks decidem com estes predicados.
 */
import type {
  MedidaDisciplinarRow,
  MedidaESocialEnfileiramento,
  MedidaIntegracaoRow,
} from '@/types/medidasDisciplinares';

/** Teto legal da suspensão disciplinar, em dias corridos (CLT, Art. 474). */
export const DIAS_SUSPENSAO_MAX = 30;

/** Citação usada em toda recusa por excesso de dias de suspensão. */
export const CITACAO_ART_474 =
  'Art. 474 da CLT: a suspensão disciplinar não pode exceder 30 dias consecutivos — ' +
  'passar desse teto importa a rescisão injusta do contrato de trabalho.';

/** Único status de workflow que integra folha/ponto e eSocial. */
export const STATUS_INTEGRAVEL = 'aplicada';

/** Tipos de medida que o banco integra em folha/ponto. */
export const TIPOS_COM_INTEGRACAO_FOLHA: readonly string[] = ['suspensao', 'justa_causa', 'demissao_justa_causa'];

/** O que a tela precisa saber da medida para decidir sobre integração. */
export type MedidaParaIntegracao = Pick<MedidaDisciplinarRow, 'tipo' | 'dias_suspensao' | 'status_workflow'>;

/** Resultado de uma guarda: libera a ação ou explica por que não. */
export interface DecisaoIntegracao {
  permitido: boolean;
  /** Motivo em PT-BR, sempre preenchido (também quando permitido). */
  motivo: string;
}

/** Dias de suspensão informados, já normalizados (`0` quando ausente). */
export function diasSuspensao(m: Pick<MedidaDisciplinarRow, 'dias_suspensao'>): number {
  return m.dias_suspensao ?? 0;
}

/** `true` quando é suspensão acima do teto do Art. 474. */
export function excedeTetoSuspensao(tipo: string, dias: number | null | undefined): boolean {
  return tipo === 'suspensao' && (dias ?? 0) > DIAS_SUSPENSAO_MAX;
}

/**
 * Recusa do formulário de medida (registrar e corrigir): devolve o motivo
 * quando os dias de suspensão são inválidos, `null` quando pode salvar.
 * Aceita o campo como texto porque é o que o input devolve.
 */
export function motivoRecusaDiasSuspensao(tipo: string, dias: string | number | null | undefined): string | null {
  if (tipo !== 'suspensao') return null;
  const valor = typeof dias === 'string' ? (dias.trim() === '' ? NaN : Number(dias)) : (dias ?? NaN);
  if (!Number.isFinite(valor)) return 'Informe os dias de suspensão.';
  if (!Number.isInteger(valor) || valor < 1) return 'Os dias de suspensão devem ser um número inteiro de 1 ou mais.';
  if (valor > DIAS_SUSPENSAO_MAX) return `Suspensão de ${valor} dias é inválida. ${CITACAO_ART_474}`;
  return null;
}

/** Os dois eventos eSocial que uma medida disciplinar pode gerar. */
export const TIPOS_EVENTO_ESOCIAL_MEDIDA: readonly string[] = ['S-2206', 'S-2299'];

/**
 * Evento eSocial que a medida gera, exatamente como o banco decide:
 * `justa_causa` → S-2299, `suspensao` → S-2206, qualquer outro → nenhum.
 * `demissao_justa_causa` integra folha mas NÃO gera evento: a função do banco
 * compara `tipo = 'justa_causa'` e devolve `tipo_nao_gera_esocial` para o resto.
 */
export function tipoEventoESocial(tipo: string): 'S-2206' | 'S-2299' | null {
  if (tipo === 'justa_causa') return 'S-2299';
  if (tipo === 'suspensao') return 'S-2206';
  return null;
}

/** Integrações de uma medida, separadas por papel. */
export interface IntegracoesDaMedida {
  /** Afastamento de suspensão disciplinar gerado em `afastamentos`. */
  afastamento: MedidaIntegracaoRow | null;
  /** Desconto proporcional enfileirado para a competência. */
  folha: MedidaIntegracaoRow | null;
  /** Desligamento por justa causa gerado em `desligamentos`. */
  desligamento: MedidaIntegracaoRow | null;
  /** Linhas gravadas com `status = 'erro'` pelo trigger. */
  erros: MedidaIntegracaoRow[];
}

const PREFIXO_FOLHA = 'lancamento_folha';

/**
 * Separa as linhas de `medidas_disciplinares_integracao` nos três efeitos que a
 * tela mostra. Linha com `status = 'erro'` nunca ocupa o lugar do efeito
 * concretizado: ela entra em `erros`, para a tela oferecer o reprocessamento.
 */
export function derivarIntegracoes(linhas: readonly MedidaIntegracaoRow[]): IntegracoesDaMedida {
  const ok = linhas.filter((l) => l.status !== 'erro');
  return {
    afastamento: ok.find((l) => l.tipo_integracao === 'afastamento') ?? null,
    folha: ok.find((l) => l.tipo_integracao.startsWith(PREFIXO_FOLHA)) ?? null,
    desligamento: ok.find((l) => l.tipo_integracao === 'desligamento') ?? null,
    erros: linhas.filter((l) => l.status === 'erro'),
  };
}

/** Lê uma chave de `detalhes` (jsonb) como texto; `null` quando ausente. */
export function detalheTexto(linha: MedidaIntegracaoRow | null, chave: string): string | null {
  const d = linha?.detalhes;
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const valor = (d as Record<string, unknown>)[chave];
  return valor == null ? null : String(valor);
}

/**
 * O desligamento por justa causa já está registrado? É o que
 * `aplicar_medida_folha_ponto` grava como `tipo_integracao = 'desligamento'`,
 * `status = 'aplicado'`, com o `ref_id` da linha em `desligamentos`.
 */
export function desligamentoRegistrado(i: IntegracoesDaMedida): boolean {
  return i.desligamento?.status === 'aplicado' && !!i.desligamento.ref_id;
}

/** Recusa por falta de papel — a tela mostra um aviso único para os dois casos. */
export const MOTIVO_SEM_PAPEL_ESOCIAL = 'Somente RH ou administrador pode enfileirar o evento eSocial.';
export const MOTIVO_SEM_PAPEL_FOLHA = 'Somente RH ou administrador pode reprocessar a integração.';

/** Guarda comum a toda ação de integração: status, tipo e teto legal. */
function guardaDaMedida(medida: MedidaParaIntegracao): DecisaoIntegracao | null {
  if ((medida.status_workflow ?? 'rascunho') !== STATUS_INTEGRAVEL) {
    return {
      permitido: false,
      motivo: 'Só medida aplicada integra folha, ponto e eSocial. Conclua o fluxo de aprovação antes.',
    };
  }
  if (excedeTetoSuspensao(medida.tipo, medida.dias_suspensao)) {
    return { permitido: false, motivo: `Suspensão de ${diasSuspensao(medida)} dias. ${CITACAO_ART_474}` };
  }
  return null;
}

/**
 * Pode enfileirar/reenfileirar o evento eSocial da medida?
 * Quem não é RH/admin vê o estado, mas não age.
 */
export function podeEnfileirarESocial(entrada: {
  medida: MedidaParaIntegracao;
  isRHOrAdmin: boolean;
  /** `desligamentoRegistrado(integracoes)` — exigido pelo S-2299. */
  temDesligamento: boolean;
}): DecisaoIntegracao {
  const { medida, isRHOrAdmin, temDesligamento } = entrada;
  const evento = tipoEventoESocial(medida.tipo);
  if (!evento) {
    return { permitido: false, motivo: 'Este tipo de medida não gera evento eSocial.' };
  }
  const guarda = guardaDaMedida(medida);
  if (guarda) return guarda;
  if (evento === 'S-2299' && !temDesligamento) {
    return {
      permitido: false,
      motivo:
        'O S-2299 exige o desligamento por justa causa já registrado. ' +
        'Reprocesse a integração de folha/ponto primeiro.',
    };
  }
  if (!isRHOrAdmin) {
    return { permitido: false, motivo: MOTIVO_SEM_PAPEL_ESOCIAL };
  }
  return { permitido: true, motivo: `Enfileirar ${evento} no eSocial.` };
}

/** Pode (re)processar a integração de folha/ponto da medida? */
export function podeIntegrarFolhaPonto(entrada: {
  medida: MedidaParaIntegracao;
  isRHOrAdmin: boolean;
}): DecisaoIntegracao {
  const { medida, isRHOrAdmin } = entrada;
  if (!TIPOS_COM_INTEGRACAO_FOLHA.includes(medida.tipo)) {
    return { permitido: false, motivo: 'Advertência não gera afastamento nem desconto em folha.' };
  }
  const guarda = guardaDaMedida(medida);
  if (guarda) return guarda;
  if (medida.tipo === 'suspensao' && diasSuspensao(medida) < 1) {
    return { permitido: false, motivo: 'Informe os dias de suspensão antes de integrar a folha.' };
  }
  if (!isRHOrAdmin) {
    return { permitido: false, motivo: MOTIVO_SEM_PAPEL_FOLHA };
  }
  return { permitido: true, motivo: 'Reprocessar a integração de folha e ponto.' };
}

const ERROS_ENFILEIRAMENTO: Record<string, string> = {
  medida_nao_encontrada: 'Medida não encontrada no banco.',
  sem_permissao: 'Você não tem permissão sobre a empresa desta medida.',
  tipo_nao_gera_esocial: 'Este tipo de medida não gera evento eSocial.',
};

/** Narrowing do jsonb devolvido por `enfileirar_esocial_medida_disciplinar`. */
export function lerResultadoEnfileiramento(valor: unknown): MedidaESocialEnfileiramento {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) {
    return { ok: false, erro: 'resposta_invalida' };
  }
  const r = valor as Record<string, unknown>;
  return {
    ok: r.ok === true,
    evento_id: typeof r.evento_id === 'string' ? r.evento_id : undefined,
    tipo: typeof r.tipo === 'string' ? r.tipo : undefined,
    reused: r.reused === true,
    erro: typeof r.erro === 'string' ? r.erro : undefined,
  };
}

/**
 * Mensagem de erro de um evento eSocial (`esocial_eventos.erros`, jsonb livre).
 * Mesmas chaves que a tela do eSocial lê (`src/pages/ESocialPage.tsx:171-181`).
 */
export function mensagemErroEvento(erros: unknown): string | null {
  if (!erros || typeof erros !== 'object' || Array.isArray(erros)) return null;
  const o = erros as Record<string, unknown>;
  const validacao = Array.isArray(o.validacao) ? (o.validacao[0] as Record<string, unknown> | undefined) : undefined;
  const bruto = o.mensagem ?? validacao?.mensagem ?? o.detalhes ?? o.erro;
  if (bruto == null) return null;
  const codigo = o.codigo == null ? '' : `[${String(o.codigo)}] `;
  return `${codigo}${String(bruto)}`;
}

/**
 * Mensagem do enfileiramento. A função é idempotente por medida: quando o
 * evento já existia ela devolve `reused: true` e NADA é duplicado — e é isso
 * que o usuário precisa ler, senão ele clica de novo achando que falhou.
 */
export function mensagemEnfileiramento(r: MedidaESocialEnfileiramento): string {
  if (!r.ok) {
    return r.erro
      ? (ERROS_ENFILEIRAMENTO[r.erro] ?? `Falha ao enfileirar o evento eSocial (${r.erro}).`)
      : 'Falha ao enfileirar o evento eSocial.';
  }
  if (r.reused) {
    return 'Esta medida já tinha evento eSocial enfileirado — nenhum evento duplicado foi criado.';
  }
  return `Evento ${r.tipo ?? 'eSocial'} enfileirado como rascunho.`;
}
