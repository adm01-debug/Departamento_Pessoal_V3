/**
 * Catalogo das normas. O texto e a descricao valem para toda empresa; o selo de
 * aplicabilidade NAO vem daqui -- e derivado do dado real da empresa.
 */
export const CATALOGO_NR = [
  { nr: 'NR-6', titulo: 'EPI', descricao: 'Equipamento de Proteção Individual' },
  { nr: 'NR-7', titulo: 'PCMSO', descricao: 'Programa de Controle Médico de Saúde Ocupacional' },
  { nr: 'NR-9', titulo: 'PGR', descricao: 'Programa de Gerenciamento de Riscos' },
  { nr: 'NR-15', titulo: 'Insalubridade', descricao: 'Atividades e Operações Insalubres' },
  { nr: 'NR-16', titulo: 'Periculosidade', descricao: 'Atividades e Operações Perigosas' },
  { nr: 'NR-17', titulo: 'Ergonomia', descricao: 'Condições ergonômicas no ambiente de trabalho' },
  { nr: 'NR-35', titulo: 'Trabalho em Altura', descricao: 'Trabalho acima de 2 metros' },
] as const;

export type SituacaoNr = 'aplicavel' | 'nao_aplicavel' | 'nao_avaliado';

export interface AvaliacaoNr {
  nr: string;
  situacao: SituacaoNr;
  /** Por que a norma entra ou nao entra -- uma linha, lida com o selo. */
  motivo: string;
}

export interface DadosEmpresaNr {
  /** colaboradores com status `ativo`. */
  colaboradoresAtivos: number | null;
  /** itens cadastrados em `epis`. */
  epis: number | null;
  /** categorias presentes em `sst_riscos_ambientais`. */
  categoriasRisco: string[];
}

export const TEXTO_NAO_AVALIADO = 'Não avaliado';

/**
 * Deriva o selo de cada NR do que o sistema sabe da empresa -- nunca chuta
 * "obrigatoria". Sem dado suficiente, a resposta honesta e "nao avaliado".
 *
 * EPI cadastrado apenas levanta a pergunta (a empresa entrega EPI); nao decide
 * que a NR-6 se aplica, porque o criterio real e a exposicao ao risco, que o
 * cadastro de EPI nao registra.
 */
export function avaliarNRs(dados: DadosEmpresaNr): AvaliacaoNr[] {
  const { colaboradoresAtivos, categoriasRisco } = dados;
  const temColaborador = colaboradoresAtivos !== null && colaboradoresAtivos > 0;
  const semColaborador = colaboradoresAtivos === 0;
  const categorias = categoriasRisco.map((c) => c.toLowerCase());

  return CATALOGO_NR.map(({ nr }) => {
    switch (nr) {
      case 'NR-7':
      case 'NR-9':
        if (colaboradoresAtivos === null) {
          return { nr, situacao: 'nao_avaliado', motivo: 'Não foi possível ler os colaboradores ativos da empresa.' };
        }
        return temColaborador
          ? { nr, situacao: 'aplicavel', motivo: `A empresa tem ${colaboradoresAtivos} colaborador(es) ativo(s).` }
          : { nr, situacao: 'nao_aplicavel', motivo: 'A empresa não tem colaborador ativo cadastrado.' };
      case 'NR-15':
      case 'NR-16': {
        const doTipo =
          nr === 'NR-15'
            ? categorias.some(
                (c) =>
                  c.includes('físic') ||
                  c.includes('fisic') ||
                  c.includes('quím') ||
                  c.includes('quim') ||
                  c.includes('biol')
              )
            : categorias.some((c) => c.includes('acidente'));
        if (doTipo) {
          return {
            nr,
            situacao: 'aplicavel',
            motivo:
              nr === 'NR-15'
                ? 'Há risco físico, químico ou biológico no inventário de riscos.'
                : 'Há risco de acidente no inventário de riscos.',
          };
        }
        if (semColaborador) {
          return { nr, situacao: 'nao_aplicavel', motivo: 'A empresa não tem colaborador ativo nem risco cadastrado.' };
        }
        return {
          nr,
          situacao: 'nao_avaliado',
          motivo:
            nr === 'NR-15'
              ? 'Nenhum risco físico, químico ou biológico cadastrado na aba Riscos.'
              : 'Nenhum risco de acidente cadastrado na aba Riscos.',
        };
      }
      default:
        return { nr, situacao: 'nao_avaliado', motivo: 'O sistema não registra o dado que decide esta norma.' };
    }
  });
}
