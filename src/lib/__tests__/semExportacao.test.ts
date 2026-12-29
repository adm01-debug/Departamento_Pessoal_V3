import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * GUARD: nenhuma informação sai do sistema (regra do dono). Só estes arquivos
 * podem gerar arquivo no navegador, e cada um por obrigação legal ou bancária
 * do RH, um documento ou arquivo oficial por vez. Lista, planilha e relatório
 * são vistos na tela. Entrada nova aqui exige autorização escrita do dono.
 */
const SAIDAS_PERMITIDAS: Record<string, string> = {
  'components/folha/CNABDialog.tsx': 'remessa de salários ao banco (CNAB/PIX)',
  'components/folha/CalculoFolhaWizard.tsx': 'remessa de salários ao banco (CNAB)',
  'components/folha/PagamentoBancarioWizard.tsx': 'remessa de salários ao banco (CNAB/PIX)',
  'components/integracoes/ConfigPanels.tsx': 'segunda via da remessa já gerada para o banco',
  'pages/FinanceiroBancarioPage.tsx': 'remessa de pagamentos ao banco (CNAB/PIX)',
  'components/obrigacoes/DeclaracoesTable.tsx': 'SEFIP/FGTS para a Caixa',
  'pages/ContabilidadePage.tsx': 'SPED contábil para a Receita Federal',
  'pages/ESocialPage.tsx': 'XML do evento eSocial',
  'components/ponto/GerarAFDDialog.tsx': 'AFD, Portaria MTP 671/2021',
  'components/ponto/GerarAEJDialog.tsx': 'AEJ, Portaria MTP 671/2021',
  'services/exportService.ts': 'relatório individual de ajuste de ponto, Portaria MTP 671/2021',
  'utils/holeritePDF.ts': 'recibo de salário do colaborador, CLT art. 464',
  'services/folhaPagamentoService.ts': 'recibos de salário da folha, CLT art. 464',
  'utils/feriasPDF.ts': 'recibo de férias do colaborador, CLT art. 145',
  'utils/rescisaoPDF.ts': 'TRCT do colaborador, CLT art. 477',
  'pages/GeradorDocumentosPage.tsx': 'contrato, declaração e aviso entregues ao colaborador',
  'lib/reciboAssinaturaPdf.ts': 'comprovante de assinatura do próprio signatário',
  'components/portal/PortalDocumentosTab.tsx': 'documento do próprio colaborador, LGPD art. 18',
  'pages/TreinamentosPage.tsx': 'certificado de treinamento do colaborador (NRs)',
  'utils/importacao/excelDownload.ts': 'planilha-modelo vazia da importação, sem dado',
};

/**
 * Código guardado: gera arquivo, mas nenhuma tela chama. Ficou no repositório
 * porque nada se apaga; religar exige ordem escrita do dono. Módulo inteiro
 * (lista vazia) ou só as funções citadas de um arquivo que continua em uso.
 */
const DESLIGADOS: Record<string, string[]> = {
  'components/banco-horas/exportarBancoHoras.ts': [],
  'components/ferias/FeriasRelatorioDialog.tsx': [],
  'components/folha/RelatorioContabilDialog.tsx': [],
  'components/recrutamento/analyticsRelatorio.ts': [],
  'components/relatorios/RelatoriosAgendadosTab.tsx': [],
  'components/relatorios/RelatoriosExportTab.tsx': [],
  'components/relatorios/reportScheduleContract.ts': [],
  'hooks/useExcelExport.ts': [],
  'hooks/useExportacaoDados.ts': [],
  'hooks/usePDFExport.ts': [],
  'pages/BackupPage.tsx': [],
  'services/backupService.ts': [],
  'utils/afastamentoPDF.ts': [],
  'utils/desligamentoExcel.ts': [],
  'utils/evaluationPDF.ts': [],
  'components/banco-horas/bancoHorasComum.ts': ['linhasParaExportacao'],
  'services/afastamentoService.ts': ['afastamentoService.exportarRelatorio'],
  'services/edgeFunctionsService.ts': [
    'edgeFunctionsService.enviarRelatorioEmail',
    'edgeFunctionsService.exportarDados',
  ],
  'services/exportService.ts': ['exportPontoCSV', 'exportPontoPDF'],
  'services/lgpd/trilhaAcessoPiiService.ts': ['trilhaParaCsv'],
  'services/premiacoesService.ts': ['premiacoesService.exportarRelatorio'],
  'services/seguranca/regressoesRlsService.ts': ['gerarCsvRegressoes'],
  'utils/feriasPDF.ts': ['gerarRelatorioKPIs'],
  'utils/importacao/excelDownload.ts': ['buildTabularWorkbook'],
};
const MODULOS = Object.keys(DESLIGADOS).filter((f) => DESLIGADOS[f].length === 0);

const GERA_ARQUIVO =
  /createObjectURL\(|\.download\s*=[^=]|setAttribute\('download'|\.save\(\s*[`'"]|\)\.save\(|window\.print\(/;
const RAIZ = join(__dirname, '..', '..');

function arquivos(pasta: string): string[] {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((item) => {
    const caminho = join(pasta, item.name);
    if (item.isDirectory()) return ['__tests__', 'mocks'].includes(item.name) ? [] : arquivos(caminho);
    return /\.tsx?$/.test(item.name) && !/\.test\.|setupTests/.test(item.name) ? [caminho] : [];
  });
}

const semComentario = (texto: string) => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const codigo = Object.fromEntries(
  arquivos(RAIZ).map((f) => [relative(RAIZ, f).replace(/\\/g, '/'), semComentario(readFileSync(f, 'utf-8'))])
);
/** Tudo que está em uso: o código fora dos módulos guardados. */
const emUso = Object.keys(codigo).filter((f) => !MODULOS.includes(f));

describe('nenhuma informação sai do sistema', () => {
  const geradores = emUso.filter((f) => GERA_ARQUIVO.test(codigo[f])).sort();

  it('só os arquivos de obrigação legal ou bancária geram download', () => {
    expect(geradores.filter((f) => !(f in SAIDAS_PERMITIDAS) && !(f in DESLIGADOS))).toEqual([]);
  });

  it('a lista de exceções não guarda entrada que já não existe', () => {
    expect(Object.keys(SAIDAS_PERMITIDAS).filter((f) => !geradores.includes(f))).toEqual([]);
    expect(Object.keys(DESLIGADOS).filter((f) => !(f in codigo))).toEqual([]);
  });

  it('nenhuma tela em uso importa módulo guardado', () => {
    const nomes = MODULOS.map((f) =>
      f
        .split('/')
        .pop()!
        .replace(/\.tsx?$/, '')
    );
    const importa = new RegExp(`(?:from|import\\()\\s*['"][^'"]*/(?:${nomes.join('|')})['"]`);
    expect(emUso.filter((f) => importa.test(codigo[f]))).toEqual([]);
  });

  it('nenhuma tela em uso chama função guardada', () => {
    const chamadas = Object.entries(DESLIGADOS).flatMap(([arquivo, funcoes]) =>
      funcoes.flatMap((funcao) =>
        emUso
          .filter((f) => f !== arquivo && new RegExp(`\\b${funcao.replace('.', '\\.')}\\b`).test(codigo[f]))
          .map((f) => `${f}: ${funcao}`)
      )
    );
    expect(chamadas).toEqual([]);
  });
});
