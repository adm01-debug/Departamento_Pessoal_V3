import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import Papa from 'papaparse';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { loggerService } from './loggerService';
import { toError } from '@/utils/toError';
import { dataLocal } from '@/utils/dateLocal';

/**
 * jspdf-autotable v5 removeu o método de protótipo `doc.autoTable()` — só
 * existe a função standalone `autoTable(doc, opts)` (que segue populando
 * `doc.lastAutoTable`). Este tipo local cobre o uso real.
 */
type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable: { finalY: number };
  internal: jsPDF['internal'] & { getNumberOfPages: () => number };
};

export const validateExportData = (data: Record<string, unknown>[]) => {
  if (!data || data.length === 0) {
    throw new Error('Nenhum dado disponível para exportação');
  }

  // Verificação de integridade básica: garantir que todos os campos essenciais existem
  const sample = data[0];
  const requiredKeys = ['colaborador', 'data'];
  const missingKeys = requiredKeys.filter((key) => !Object.keys(sample).includes(key));

  if (missingKeys.length > 0) {
    loggerService.warn(`Aviso de integridade: Campos faltando no primeiro registro: ${missingKeys.join(', ')}`);
  }

  return true;
};

export const exportPontoCSV = (data: Record<string, unknown>[], filename = 'registros-ponto.csv') => {
  try {
    validateExportData(data);
    const csv = Papa.unparse(data, { escapeFormulae: true });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch (error) {
    loggerService.error('Erro na exportação CSV', { filename }, toError(error));
    throw error;
  }
};

export interface PontoPdfLabels {
  /** Selo do canto superior direito (ex.: 'SISTEMA DE PONTO ELETRÔNICO v2.0') */
  seloSistema?: string;
  /** Texto do cartão de status geral (ex.: 'CONFORME (MTP 671)') */
  statusGeral?: string;
  /** Nota do rodapé (ex.: conformidade MP 2.200-2/2001) */
  notaRodape?: string;
}

export const exportPontoPDF = (
  data: Record<string, unknown>[],
  title = 'Relatório de Ponto',
  columns: string[],
  labels: PontoPdfLabels = {}
) => {
  try {
    validateExportData(data);
    const doc = new jsPDF() as JsPdfWithAutoTable;
    const now = new Date();
    // ponto-jorn-0454: o PDF não pode afirmar sozinho que o relatório é
    // "CONFORME (MTP 671)" nem que foi "assinado digitalmente" — o sistema não
    // assina o documento nem certifica a conformidade. Só imprime o que o
    // chamador declarar de fato.
    const seloSistema = labels.seloSistema ?? 'SISTEMA DE PONTO ELETRÔNICO v2.0';
    const statusGeral = labels.statusGeral ?? null;
    const notaRodape = labels.notaRodape ?? null;

    // Header Styling
    doc.setFillColor(34, 197, 94); // Primary Green
    doc.rect(0, 0, 210, 40, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text('RECURSOS HUMANOS', 14, 20);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(title.toUpperCase(), 14, 30);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text(`EMISSÃO: ${format(now, 'dd/MM/yyyy HH:mm', { locale: ptBR })}`, 160, 20);
    doc.text(seloSistema, 160, 25);

    // Statistics Summary (Cards in PDF)
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 45, 58, 20, 3, 3, 'F');
    doc.roundedRect(76, 45, 58, 20, 3, 3, 'F');
    doc.roundedRect(138, 45, 58, 20, 3, 3, 'F');

    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL REGISTROS', 18, 52);
    doc.text('COLABORADORES', 80, 52);
    doc.text('STATUS GERAL', 142, 52);

    const uniqueColabs = new Set(data.map((d) => d.colaborador)).size;

    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.text(String(data.length), 18, 60);
    doc.text(String(uniqueColabs), 80, 60);
    if (statusGeral) doc.text(statusGeral, 142, 60);

    const body: string[][] = data.map((item) =>
      columns.map((col) => {
        const val = item[col];
        if (val === '00:00' || val === null || val === undefined || val === '') return '-';
        return String(val);
      })
    );

    autoTable(doc, {
      startY: 75,
      head: [columns.map((c) => c.replace('_', ' ').toUpperCase())],
      body,
      theme: 'striped',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        fontSize: 9,
        fontStyle: 'bold',
        halign: 'center',
      },
      styles: {
        fontSize: 8,
        cellPadding: 3,
        valign: 'middle',
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'left', fontStyle: 'bold', fontSize: 9 },
      },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      margin: { top: 75 },
    });

    // Footer
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(150);
      const rodape = notaRodape ? `Página ${i} de ${totalPages} - ${notaRodape}` : `Página ${i} de ${totalPages}`;
      doc.text(rodape, 105, 285, {
        align: 'center',
      });
    }

    doc.save(`${title.toLowerCase().replace(/\s+/g, '-')}-${format(now, 'yyyyMMdd')}.pdf`);
    return true;
  } catch (error) {
    loggerService.error('Erro na exportação PDF', { title }, toError(error));
    throw error;
  }
};

export interface Portaria671Solicitacao {
  id: string;
  data_ponto: string;
  tipo_ponto?: string;
  hora_original?: string | null;
  hora_sugerida?: string | null;
  motivo?: string;
  colaborador?: { nome_completo?: string } | null;
  relatorio_conformidade?: {
    timezone?: string;
    geofencing?: boolean;
    divergencia_minutos?: number;
    sha256_integridade?: string;
    portaria_671_conformidade?: boolean;
  } | null;
}

export const exportPortaria671PDF = (solicitacao: Portaria671Solicitacao) => {
  try {
    const doc = new jsPDF() as JsPdfWithAutoTable;
    const relatorio = solicitacao.relatorio_conformidade || {};

    // Header
    doc.setFontSize(16);
    doc.text('Relatório de Conformidade - Portaria 671', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`ID Solicitação: ${solicitacao.id}`, 14, 28);
    doc.text(`Gerado em: ${format(new Date(), 'dd/MM/yyyy HH:mm:ss')}`, 14, 33);

    // Colaborador Info
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text('Informações do Ajuste', 14, 45);

    const adjustmentData = [
      ['Colaborador', solicitacao.colaborador?.nome_completo || 'N/A'],
      ['Data do Ponto', format(dataLocal(solicitacao.data_ponto), 'dd/MM/yyyy')],
      ['Tipo', solicitacao.tipo_ponto?.toUpperCase() || 'N/A'],
      ['Hora Original', solicitacao.hora_original || 'Original'],
      ['Hora Sugerida', solicitacao.hora_sugerida || 'N/A'],
      ['Motivo', solicitacao.motivo || 'N/A'],
    ];

    autoTable(doc, {
      startY: 48,
      body: adjustmentData,
      theme: 'plain',
      styles: { fontSize: 10 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    });

    // Compliance Info
    const nextY = doc.lastAutoTable.finalY + 15;
    doc.text('Validações de Conformidade', 14, nextY);

    const complianceData = [
      ['Timezone', relatorio.timezone || 'America/Sao_Paulo'],
      ['Geofencing', relatorio.geofencing ? 'VÁLIDO' : 'NÃO VERIFICADO'],
      ['Divergência', `${relatorio.divergencia_minutos || 0} minutos`],
      ['Integridade SHA256', relatorio.sha256_integridade || 'N/A'],
      ['Status Portaria 671', relatorio.portaria_671_conformidade ? 'CONFORME' : 'EM ANÁLISE'],
    ];

    autoTable(doc, {
      startY: nextY + 3,
      body: complianceData,
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185] },
      styles: { fontSize: 10 },
    });

    doc.save(`conformidade-671-${solicitacao.id.slice(0, 8)}.pdf`);
    return true;
  } catch (error: unknown) {
    loggerService.error(
      'Erro exportando conformidade',
      { solicitacaoId: solicitacao.id },
      error instanceof Error ? error : new Error(String(error))
    );
    throw error;
  }
};
