import { toast } from 'sonner';
import type { RescisaoResult } from './rescisaoCalc';
import { fmt } from './rescisaoCalc';
import { formatarCpfDigitacao } from '@/lib/masks';
import { avisoProvisorio } from '@/calculators/tabelas';
import { auditoriaService, type TrilhaAuditoriaRegistro } from '@/services/auditoriaService';
import { dataLocal } from '@/utils/dateLocal';
import { referencia13 } from './rescisaoVerbas';

interface RescisaoPdfForm {
  id?: string;
  empresa_id?: string;
  nome?: string | null;
  nomeColaborador?: string | null;
  cpf?: string | null;
  cargo?: string | null;
  dataAdmissao?: string | null;
  dataDesligamento?: string | null;
  tipo?: string | null;
  checklist_comunicacao?: boolean | null;
  checklist_documentacao?: boolean | null;
  checklist_calculo_rescisao?: boolean | null;
  checklist_devolucao_equipamentos?: boolean | null;
  checklist_homologacao?: boolean | null;
  checklist_pagamento?: boolean | null;
  [key: string]: unknown;
}

export type AuditoriaPdf = TrilhaAuditoriaRegistro & { hash?: string };

/** Motor que fechou o cálculo. Mesmo texto na tela e no TRCT. */
export type OrigemCalculoRescisao = 'local' | 'servidor';

export const LABEL_ORIGEM_CALCULO: Record<OrigemCalculoRescisao, string> = {
  local: 'Local (navegador)',
  servidor: 'Servidor (edge)',
};

/**
 * Momento em que o motor fechou o cálculo. Rescisão lida do histórico pode vir
 * com `timestamp` vazio (gravada antes do campo existir), e aí dizer "não
 * registrado" é melhor que imprimir "Invalid Date" num documento rescisório.
 */
export function formatarMomentoCalculo(timestamp: string | undefined): string {
  if (!timestamp) return 'não registrado';
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return 'não registrado';
  return d.toLocaleString('pt-BR');
}

const TIPO_LABELS: Record<string, string> = {
  sem_justa_causa: 'Sem Justa Causa',
  justa_causa: 'Justa Causa',
  pedido_demissao: 'Pedido de Demissão',
  acordo_mutuo: 'Acordo Mútuo (Art. 484-A)',
  acordo: 'Acordo Mútuo (Art. 484-A)',
  culpa_reciproca: 'Culpa Recíproca',
  termino_contrato: 'Término de Contrato a Prazo',
  fim_contrato: 'Término de Contrato a Prazo',
  falecimento: 'Falecimento',
};

// `desligamentos` persiste as verbas decompostas em colunas snake_case (não o
// JSON do motor). Monta um RescisaoResult aproximado para o PDF — campos não
// persistidos (indenizações 479/480, desconto de aviso, multa 477 e
// informativos) saem zerados, que é o que o PDF já exibia antes.
export function mapearResultadoDeDesligamento(d: {
  saldo_salario?: number | null;
  aviso_previo?: number | null;
  ferias_vencidas?: number | null;
  ferias_proporcionais?: number | null;
  terco_constitucional?: number | null;
  decimo_terceiro?: number | null;
  multa_fgts?: number | null;
  total_proventos?: number | null;
  total_descontos?: number | null;
  valor_liquido?: number | null;
  // Resultado completo do motor salvo pela migration 20261018150000;
  // quando presente, cobre as rubricas que os campos legados não têm.
  detalhes_calculo?: Partial<RescisaoResult> | null;
}): RescisaoResult {
  const n = (v?: number | null) => v ?? 0;
  const dc = d.detalhes_calculo;
  return {
    saldoSalario: n(dc?.saldoSalario ?? d.saldo_salario),
    avisoIndenizado: n(dc?.avisoIndenizado ?? d.aviso_previo),
    descontoAvisoPrevio: n(dc?.descontoAvisoPrevio),
    feriasVencidas: n(dc?.feriasVencidas ?? d.ferias_vencidas),
    feriasProporcionais: n(dc?.feriasProporcionais ?? d.ferias_proporcionais),
    tercoFerias: n(dc?.tercoFerias ?? d.terco_constitucional),
    decimoTerceiro: n(dc?.decimoTerceiro ?? d.decimo_terceiro),
    decimoTerceiroAnoSeguinte: dc?.decimoTerceiroAnoSeguinte,
    adiantamentoDecimoTerceiro: dc?.adiantamentoDecimoTerceiro,
    decimoTerceiroPagoAMais: dc?.decimoTerceiroPagoAMais,
    indenizacaoArt479: n(dc?.indenizacaoArt479),
    indenizacaoArt480: n(dc?.indenizacaoArt480),
    multa477: n(dc?.multa477),
    multaFGTS: n(dc?.multaFGTS ?? d.multa_fgts),
    fgtsRescisao: n(dc?.fgtsRescisao),
    fgtsSaquePercentual: n(dc?.fgtsSaquePercentual),
    seguroDesemprego: dc?.seguroDesemprego ?? { elegivel: false, parcelas: 0, valorParcela: 0, observacao: '' },
    totalProventos: n(dc?.totalProventos ?? d.total_proventos),
    inss: n(dc?.inss),
    irrf: n(dc?.irrf),
    totalDescontos: n(dc?.totalDescontos ?? d.total_descontos),
    totalLiquido: n(dc?.totalLiquido ?? d.valor_liquido),
    saldoDevedor: n(dc?.saldoDevedor),
    diasTrabalhados: n(dc?.diasTrabalhados),
    mesesFerias: n(dc?.mesesFerias),
    meses13: n(dc?.meses13),
    meses13AnoSeguinte: dc?.meses13AnoSeguinte,
    decimoTerceiroPago: dc?.decimoTerceiroPago,
    diasAviso: n(dc?.diasAviso),
    diasAvisoNaoCumpridos: n(dc?.diasAvisoNaoCumpridos),
    tabelasProvisorias: dc?.tabelasProvisorias,
    timestamp: dc?.timestamp ?? '',
    // Preservar a assinatura é obrigatório desde que o TRCT passou a carimbá-la:
    // `calcularRescisao` assina o resultado (rescisaoCalc.ts:476) e
    // `rescisaoService.calcularESalvar` grava o resultado inteiro em
    // `detalhes_calculo`. Sem esta linha o mapeamento descartava a assinatura e
    // o documento declarava "Assinatura: ausente" para um cálculo ASSINADO —
    // falso negativo num documento rescisório. Cálculo antigo, gravado antes do
    // campo existir, segue sem assinatura e aí "ausente" é verdade.
    assinaturaDigital: dc?.assinaturaDigital,
  };
}

export async function gerarPDFRescisao(
  form: RescisaoPdfForm,
  result: RescisaoResult,
  auditoriaParam?: AuditoriaPdf | null,
  origem?: OrigemCalculoRescisao
) {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  // Buscar trilha de auditoria se não fornecida
  let auditoria = auditoriaParam;
  if (!auditoria && form.id && form.empresa_id) {
    try {
      const [registro] = await auditoriaService.listarTrilha({
        empresa_id: form.empresa_id,
        tabela: 'desligamentos',
        registro_id: form.id,
        limite: 1,
      });
      auditoria = registro;
    } catch {
      // Audit metadata enriches the PDF but is not required to generate an
      // unsigned draft. The PDF only displays the audit seal when a verified
      // record was actually returned.
      auditoria = null;
    }
  }

  const doc = new jsPDF();
  const pw = doc.internal.pageSize.getWidth();
  let y = 20;
  if (result.tabelasProvisorias?.length) {
    doc.setFontSize(9);
    doc.setTextColor(133, 77, 14);
    doc.text(doc.splitTextToSize(avisoProvisorio(result.tabelasProvisorias), pw - 30), pw / 2, 10, { align: 'center' });
    doc.setTextColor(0, 0, 0);
  }

  // Header com selo de auditoria se disponível
  if (auditoria) {
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Doc ID: ${auditoria.id || 'N/A'} | Assinado digitalmente pela trilha de auditoria`, 14, 10);
    doc.setTextColor(0);
  }

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('TERMO DE RESCISÃO DO CONTRATO DE TRABALHO', pw / 2, y, { align: 'center' });
  y += 12;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Colaborador: ${form.nomeColaborador || '—'}`, 14, y);
  y += 6;
  doc.text(`CPF: ${form.cpf ? formatarCpfDigitacao(form.cpf) : '—'}`, 14, y);
  y += 6;
  doc.text(`Cargo: ${form.cargo || '—'}`, 14, y);
  y += 6;
  doc.text(`Admissão: ${form.dataAdmissao ? dataLocal(form.dataAdmissao).toLocaleDateString('pt-BR') : '—'}`, 14, y);
  doc.text(
    `Desligamento: ${form.dataDesligamento ? dataLocal(form.dataDesligamento).toLocaleDateString('pt-BR') : '—'}`,
    110,
    y
  );
  y += 6;
  doc.text(`Tipo: ${TIPO_LABELS[form.tipo ?? ''] ?? form.tipo ?? '—'}`, 14, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    head: [['Verba', 'Referência', 'Valor (R$)']],
    body: [
      ['Saldo de Salário', `${result.diasTrabalhados} dias`, fmt(result.saldoSalario)],
      ['Aviso Prévio Indenizado', `${result.diasAviso} dias`, fmt(result.avisoIndenizado)],
      ['Férias Vencidas', result.feriasVencidas > 0 ? '30 dias' : '—', fmt(result.feriasVencidas)],
      ['Férias Proporcionais', `${result.mesesFerias}/12 avos`, fmt(result.feriasProporcionais)],
      ['1/3 Constitucional', '', fmt(result.tercoFerias)],
      [
        (result.decimoTerceiroPago?.segunda ?? 0) > 0 ? '13º (o do ano já foi pago)' : '13º Proporcional',
        referencia13(result),
        fmt(result.decimoTerceiro),
      ],
      ...(result.indenizacaoArt479 > 0
        ? [['Indenização Art. 479 (contrato a prazo)', '', fmt(result.indenizacaoArt479)]]
        : []),
      ...(result.multa477 > 0 ? [['Multa Art. 477 §8º (pagamento em atraso)', '', fmt(result.multa477)]] : []),
      ['', 'TOTAL PROVENTOS', fmt(result.totalProventos)],
      ['INSS', '', `(${fmt(result.inss)})`],
      ['IRRF', '', `(${fmt(result.irrf)})`],
      ...(result.descontoAvisoPrevio > 0
        ? [['Aviso não cumprido (Art. 487 §2º)', '', `(${fmt(result.descontoAvisoPrevio)})`]]
        : []),
      ...((result.adiantamentoDecimoTerceiro ?? 0) > 0
        ? [['1ª parcela do 13º já paga', '', `(${fmt(result.adiantamentoDecimoTerceiro!)})`]]
        : []),
      ...(result.indenizacaoArt480 > 0
        ? [['Indenização Art. 480 (contrato a prazo)', '', `(${fmt(result.indenizacaoArt480)})`]]
        : []),
      ['', 'TOTAL DESCONTOS', `(${fmt(result.totalDescontos)})`],
      ['Multa FGTS (GRRF — fora do líquido)', '', fmt(result.multaFGTS)],
      ['FGTS s/ Rescisão', '', fmt(result.fgtsRescisao)],
      ...(result.fgtsSaquePercentual > 0
        ? [[`Saque FGTS permitido`, '', `${Math.round(result.fgtsSaquePercentual * 100)}%`]]
        : []),
      ...(result.seguroDesemprego?.elegivel
        ? [
            [
              'Seguro-desemprego (informativo)',
              `${result.seguroDesemprego.parcelas} parcelas`,
              result.seguroDesemprego.valorParcela === null ? 'a confirmar' : fmt(result.seguroDesemprego.valorParcela),
            ],
          ]
        : []),
      ...(result.saldoDevedor > 0
        ? [['Saldo devedor do empregado (Art. 480)', '', `(${fmt(result.saldoDevedor)})`]]
        : []),
      ['', 'VALOR LÍQUIDO', fmt(result.totalLiquido)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [59, 130, 246] },
    styles: { fontSize: 9 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;

  // Checklist de Homologação se disponível no form (desligamento object)
  if (form.checklist_homologacao !== undefined) {
    doc.setFont('helvetica', 'bold');
    doc.text('CHECKLIST DE HOMOLOGAÇÃO', 14, y);
    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const items = [
      ['Comunicação', form.checklist_comunicacao ? '✓ OK' : '—'],
      ['Documentação', form.checklist_documentacao ? '✓ OK' : '—'],
      ['Cálculo', form.checklist_calculo_rescisao ? '✓ OK' : '—'],
      ['Equipamentos', form.checklist_devolucao_equipamentos ? '✓ OK' : '—'],
      ['Homologação', form.checklist_homologacao ? '✓ OK' : '—'],
      ['Pagamento', form.checklist_pagamento ? '✓ OK' : '—'],
    ];
    items.forEach(([label, status]) => {
      doc.text(`${label}: ${status}`, 20, y);
      y += 5;
    });
    y += 5;
  }

  const hoje = new Date().toLocaleDateString('pt-BR');
  doc.text(`Data: ${hoje}`, pw / 2, y, { align: 'center' });
  y += 20;
  doc.line(14, y, 90, y);
  doc.line(pw - 90, y, pw - 14, y);
  y += 5;
  doc.setFontSize(9);
  doc.text('EMPREGADOR', 52, y, { align: 'center' });
  doc.text('EMPREGADO(A)', pw - 52, y, { align: 'center' });

  // Procedência: o motor já produz `timestamp` e `assinaturaDigital`, e o TRCT
  // não carimbava nenhum dos dois — uma homologação feita com um cálculo antigo
  // ou com o outro motor não deixava rastro no documento.
  y += 10;
  doc.setFontSize(7);
  doc.setTextColor(120);
  doc.text(
    `Cálculo: ${formatarMomentoCalculo(result.timestamp)} | Motor: ${
      origem ? LABEL_ORIGEM_CALCULO[origem] : 'não registrado'
    } | Assinatura: ${result.assinaturaDigital || 'ausente'}`,
    14,
    y
  );
  doc.setTextColor(0);

  if (auditoria) {
    y += 5;
    doc.setFontSize(7);
    doc.setTextColor(180);
    doc.text(`Hash de Integridade: ${auditoria.hash || 'N/A'}`, 14, y);
  }

  doc.save(`TRCT_${(form.nomeColaborador || form.nome || 'rescisao').replace(/\s/g, '_')}.pdf`);
  toast.success('TRCT gerado com sucesso!');
}
