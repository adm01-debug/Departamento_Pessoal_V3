/**
 * Estado civil — fonte única de valores e rótulos.
 *
 * Antes desta constante a mesma lista vivia em quatro lugares e já divergia:
 * `colaboradorFormSchema.ts:27` e `schemas/colaborador.ts:35` repetiam o enum,
 * `ColaboradorFormPage.tsx:299` repetia os rótulos e
 * `colaborador-detalhes/DadosPessoaisTab.tsx:10` mantinha um mapa próprio —
 * este último com "União estável" enquanto o formulário escrevia
 * "União Estável". Mesmo dado, duas grafias na tela.
 *
 * Os valores casam com o enum `estado_civil` do banco. A ordem é a que o
 * formulário exibe.
 */

export const ESTADOS_CIVIS = [
  { value: 'solteiro', label: 'Solteiro(a)' },
  { value: 'casado', label: 'Casado(a)' },
  { value: 'divorciado', label: 'Divorciado(a)' },
  { value: 'viuvo', label: 'Viúvo(a)' },
  { value: 'separado', label: 'Separado(a)' },
  { value: 'uniao_estavel', label: 'União estável' },
] as const;

export type EstadoCivil = (typeof ESTADOS_CIVIS)[number]['value'];

/** Valores na ordem de exibição — para `z.enum(...)` e `TablesInsert`. */
export const ESTADOS_CIVIS_VALORES = ESTADOS_CIVIS.map((e) => e.value) as unknown as readonly [
  EstadoCivil,
  ...EstadoCivil[],
];

/** Opções prontas para `<FormSelect options={...} />`. */
export const ESTADOS_CIVIS_OPCOES: { value: EstadoCivil; label: string }[] = ESTADOS_CIVIS.map((e) => ({
  value: e.value,
  label: e.label,
}));

const ROTULOS: Record<string, string> = Object.fromEntries(ESTADOS_CIVIS.map((e) => [e.value, e.label]));

/**
 * Rótulo para exibição. Valor desconhecido (registro legado, importação)
 * volta como veio, para não esconder o dado do RH.
 */
export function rotuloEstadoCivil(valor: string | null | undefined): string {
  if (!valor) return '';
  return ROTULOS[valor] ?? valor;
}
