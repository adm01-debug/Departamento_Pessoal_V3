/**
 * GOVERNANÇA DE DADOS PESSOAIS — regras de negócio do catálogo LGPD
 * (`public.dp_data_catalog`) e da política de auditoria (`public.dp_audit_config`).
 *
 * As duas tabelas existem no canônico com dado real desde o replay das órfãs
 * (`supabase/migrations/20260912141000_versiona_orfas_dp_tabelas_views.sql`) e
 * até agora nenhuma linha do front as alcançava. Os valores de domínio aqui são
 * os do banco, não inventados: o enum `public.dp_pii_sensitivity` e as bases
 * legais já gravadas em `dp_data_catalog.legal_basis`.
 */
import { z } from 'zod';
import { TABLE_COLUMNS } from './tableColumns';

/** Enum real `public.dp_pii_sensitivity` (src/integrations/supabase/types.ts). */
export const SENSIBILIDADES_PII = ['publico', 'interno', 'confidencial', 'sensivel', 'critico'] as const;
export type SensibilidadePii = (typeof SENSIBILIDADES_PII)[number];

/**
 * Sensibilidades que NÃO admitem entrada sem base legal declarada: dado sensível
 * (LGPD Art. 11) e dado crítico só podem ser tratados com hipótese legal explícita.
 */
export const SENSIBILIDADES_COM_BASE_LEGAL_OBRIGATORIA: readonly SensibilidadePii[] = ['sensivel', 'critico'];

/** Hipóteses do Art. 7º/11 da LGPD, nos mesmos slugs que o catálogo já usa. */
export const BASES_LEGAIS_LGPD = [
  'consentimento',
  'cumprimento_obrigacao_legal',
  'execucao_contrato',
  'exercicio_direitos',
  'protecao_vida',
  'tutela_saude',
  'legitimo_interesse',
  'protecao_credito',
] as const;
export type BaseLegalLgpd = (typeof BASES_LEGAIS_LGPD)[number];

/** Titular do dado — espelha o default `'colaborador'` da coluna `data_subject`. */
export const TITULARES_DADOS = ['colaborador', 'candidato', 'dependente', 'terceiro'] as const;
export type TitularDados = (typeof TITULARES_DADOS)[number];

/** Retenção em dias: teto de 100 anos, o bastante para prazo trabalhista/previdenciário. */
const RETENCAO_MAXIMA_DIAS = 36500;

/** Tamanho mínimo da justificativa de redução de retenção — texto curto não é justificativa. */
export const JUSTIFICATIVA_MINIMA_CARACTERES = 20;

export const ERRO_BASE_LEGAL_OBRIGATORIA = 'Dado sensível ou crítico exige base legal da LGPD.';
export const ERRO_RETENCAO_POSITIVA = 'A retenção deve ser maior que zero.';
export const ERRO_MASCARA_SEM_REGRA = 'Informe a regra de máscara aplicada à coluna.';
export const ERRO_JUSTIFICATIVA_REDUCAO =
  'Reduzir a retenção exige justificativa de ao menos 20 caracteres (LGPD Art. 37).';
export const ERRO_POLITICA_AUDITORIA_VAZIA = 'Política ativa precisa auditar ao menos leitura, escrita ou DDL.';

/**
 * A tabela catalogada ainda existe no schema canônico?
 *
 * Fonte: `TABLE_COLUMNS`, o mapa gerado de `types.ts` por
 * `scripts/gen-table-columns.mjs` — é o retrato do schema do banco que o
 * próprio repo mantém, e é o que decide se a entrada do catálogo pode ser
 * apagada ou só desativada.
 */
export function tabelaExisteNoBanco(tableName: string): boolean {
  return Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, tableName.trim());
}

/**
 * Redução de retenção = prazo novo menor que o vigente. Entrada sem prazo
 * (`null` anterior) não tem o que reduzir; tirar o prazo também não é redução.
 */
export function exigeJustificativaDeRetencao(anterior: number | null, novo: number | null): boolean {
  if (anterior === null || novo === null) return false;
  return novo < anterior;
}

const camposCatalogo = {
  table_name: z.string().trim().min(1, 'Tabela obrigatória').max(120, 'Nome de tabela longo demais'),
  column_name: z.string().trim().min(1, 'Coluna obrigatória').max(120, 'Nome de coluna longo demais'),
  sensitivity: z.enum(SENSIBILIDADES_PII),
  lgpd_category: z.string().trim().min(1, 'Finalidade obrigatória').max(120, 'Finalidade longa demais'),
  legal_basis: z.string().trim().max(120, 'Base legal longa demais'),
  data_subject: z.enum(TITULARES_DADOS),
  retention_days: z
    .number()
    .int('A retenção é contada em dias inteiros.')
    .positive(ERRO_RETENCAO_POSITIVA)
    .max(RETENCAO_MAXIMA_DIAS, 'Retenção acima de 100 anos não é prazo, é indefinição.')
    .nullable(),
  encrypted: z.boolean(),
  /** Estado do formulário, não coluna: `masking_rule` preenchida ⇔ coluna mascarada. */
  mascarada: z.boolean(),
  masking_rule: z.string().trim().max(200, 'Regra de máscara longa demais').nullable(),
  notes: z.string().trim().max(1000, 'Observação longa demais').nullable(),
};

type ValoresCatalogo = {
  sensitivity: SensibilidadePii;
  legal_basis: string;
  mascarada: boolean;
  masking_rule: string | null;
};

function aplicarRegrasCatalogo(valores: ValoresCatalogo, ctx: z.RefinementCtx): void {
  const baseLegalDeclarada = (BASES_LEGAIS_LGPD as readonly string[]).includes(valores.legal_basis);
  if (SENSIBILIDADES_COM_BASE_LEGAL_OBRIGATORIA.includes(valores.sensitivity) && !baseLegalDeclarada) {
    ctx.addIssue({ code: 'custom', path: ['legal_basis'], message: ERRO_BASE_LEGAL_OBRIGATORIA });
  }
  if (valores.mascarada && !valores.masking_rule) {
    ctx.addIssue({ code: 'custom', path: ['masking_rule'], message: ERRO_MASCARA_SEM_REGRA });
  }
}

/** Criação de entrada do catálogo. */
export const catalogoEntradaSchema = z.object(camposCatalogo).superRefine(aplicarRegrasCatalogo);
export type CatalogoEntradaValores = z.infer<typeof catalogoEntradaSchema>;

/**
 * Edição: mesmas regras da criação mais a da retenção. `retention_days_anterior`
 * é o prazo vigente lido do banco — sem ele não há como saber se houve redução.
 */
export const catalogoEdicaoSchema = z
  .object({
    ...camposCatalogo,
    retention_days_anterior: z.number().int().nullable(),
    justificativa: z.string().trim().max(1000, 'Justificativa longa demais'),
  })
  .superRefine((valores, ctx) => {
    aplicarRegrasCatalogo(valores, ctx);
    if (
      exigeJustificativaDeRetencao(valores.retention_days_anterior, valores.retention_days) &&
      valores.justificativa.length < JUSTIFICATIVA_MINIMA_CARACTERES
    ) {
      ctx.addIssue({ code: 'custom', path: ['justificativa'], message: ERRO_JUSTIFICATIVA_REDUCAO });
    }
  });
export type CatalogoEdicaoValores = z.infer<typeof catalogoEdicaoSchema>;

/** Política de auditoria por tabela (`public.dp_audit_config`). */
export const auditoriaConfigSchema = z
  .object({
    table_name: z.string().trim().min(1, 'Tabela obrigatória').max(120, 'Nome de tabela longo demais'),
    audit_reads: z.boolean(),
    audit_writes: z.boolean(),
    audit_ddl: z.boolean(),
    enabled: z.boolean(),
    notes: z.string().trim().max(1000, 'Observação longa demais').nullable(),
  })
  .superRefine((valores, ctx) => {
    if (valores.enabled && !valores.audit_reads && !valores.audit_writes && !valores.audit_ddl) {
      ctx.addIssue({ code: 'custom', path: ['enabled'], message: ERRO_POLITICA_AUDITORIA_VAZIA });
    }
  });
export type AuditoriaConfigValores = z.infer<typeof auditoriaConfigSchema>;
