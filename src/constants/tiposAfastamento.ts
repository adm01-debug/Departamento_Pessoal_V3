/**
 * Fonte unica dos motivos de afastamento (`tipo_afastamento` no banco).
 *
 * Antes conviviam cinco copias divergentes desta lista: o formulario gravava
 * "Acidente de Trabalho" e a tabela exibia "Acidente Trabalho" para o mesmo
 * registro. `rotulo` e o texto humano padrao; `rotuloCompacto` existe apenas
 * para colunas estreitas de tabela, nunca para formulario ou ficha.
 *
 * O tipo vem do enum do banco (`@/types/afastamentos`). A paridade entre esta
 * lista e o enum e garantida em teste, nao por cast.
 */
import type { TipoAfastamento } from '@/types/afastamentos';

export interface TipoAfastamentoDef {
  valor: TipoAfastamento;
  rotulo: string;
  rotuloCompacto: string;
}

export const TIPOS_AFASTAMENTO: readonly TipoAfastamentoDef[] = [
  { valor: 'doenca', rotulo: 'Doença', rotuloCompacto: 'Doença' },
  { valor: 'acidente_trabalho', rotulo: 'Acidente de trabalho', rotuloCompacto: 'Acidente trab.' },
  { valor: 'acidente_trajeto', rotulo: 'Acidente de trajeto', rotuloCompacto: 'Acidente traj.' },
  { valor: 'licenca_maternidade', rotulo: 'Licença maternidade', rotuloCompacto: 'Lic. maternidade' },
  { valor: 'licenca_paternidade', rotulo: 'Licença paternidade', rotuloCompacto: 'Lic. paternidade' },
  { valor: 'licenca_casamento', rotulo: 'Licença casamento', rotuloCompacto: 'Lic. casamento' },
  { valor: 'licenca_obito', rotulo: 'Licença óbito', rotuloCompacto: 'Lic. óbito' },
  { valor: 'licenca_nao_remunerada', rotulo: 'Licença não remunerada', rotuloCompacto: 'Lic. não rem.' },
  { valor: 'servico_militar', rotulo: 'Serviço militar', rotuloCompacto: 'Serviço militar' },
  { valor: 'mandato_sindical', rotulo: 'Mandato sindical', rotuloCompacto: 'Mandato sindical' },
  { valor: 'suspensao_disciplinar', rotulo: 'Suspensão disciplinar', rotuloCompacto: 'Suspensão' },
  { valor: 'outros', rotulo: 'Outros', rotuloCompacto: 'Outros' },
];

export const TIPOS_AFASTAMENTO_VALORES: readonly TipoAfastamento[] = TIPOS_AFASTAMENTO.map((t) => t.valor);

export const TIPOS_AFASTAMENTO_OPCOES = TIPOS_AFASTAMENTO.map((t) => ({
  value: t.valor,
  label: t.rotulo,
}));

const MAPA_ROTULO = new Map<string, string>(TIPOS_AFASTAMENTO.map((t) => [t.valor, t.rotulo]));
const MAPA_COMPACTO = new Map<string, string>(TIPOS_AFASTAMENTO.map((t) => [t.valor, t.rotuloCompacto]));

/**
 * Rotulo humano do motivo. Devolve o valor cru quando nao reconhece, para nao
 * esconder registro legado ou importado de outro sistema.
 */
export function rotuloTipoAfastamento(valor: string | null | undefined): string {
  if (!valor) return '-';
  return MAPA_ROTULO.get(valor) ?? valor;
}

/** Versao curta para colunas estreitas de tabela. */
export function rotuloCompactoTipoAfastamento(valor: string | null | undefined): string {
  if (!valor) return '-';
  return MAPA_COMPACTO.get(valor) ?? valor;
}
