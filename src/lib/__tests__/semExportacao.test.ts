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

describe('nenhuma informação sai do sistema', () => {
  const geradores = arquivos(RAIZ)
    .filter((f) => GERA_ARQUIVO.test(readFileSync(f, 'utf-8')))
    .map((f) => relative(RAIZ, f).replace(/\\/g, '/'))
    .sort();

  it('só os arquivos de obrigação legal ou bancária geram download', () => {
    expect(geradores.filter((f) => !(f in SAIDAS_PERMITIDAS))).toEqual([]);
  });

  it('a lista de exceções não guarda entrada que já não existe', () => {
    expect(Object.keys(SAIDAS_PERMITIDAS).filter((f) => !geradores.includes(f))).toEqual([]);
  });
});
