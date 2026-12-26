import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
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
