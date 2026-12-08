import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { csrfHeaders } from '@/lib/csrf';
import { todayLocalISO } from '@/utils/dateLocal';

export type ExportacaoAcao = 'colaboradores' | 'folha';
export type ExportacaoFormato = 'csv' | 'json';

interface ExportacaoFiltros {
  status?: string;
  competencia?: string;
}

interface UseExportacaoDadosReturn {
  exportando: boolean;
  erro: string | null;
  exportar: (params: {
    action: ExportacaoAcao;
    format: ExportacaoFormato;
    empresaId: string;
    filters?: ExportacaoFiltros;
  }) => Promise<void>;
}

/**
 * Dispara a edge `exportacao` (AAL2 + auditoria bloqueante com hash) e entrega
 * o resultado ao usuário. `supabase.functions.invoke` só devolve JSON, então o
 * CSV é lido como texto antes de virar download.
 *
 * seguranca--0007: a edge existia desde a Onda 24 mas nenhuma tela a chamava —
 * a exportação auditada era inalcançável.
 */
export function useExportacaoDados(): UseExportacaoDadosReturn {
  const [exportando, setExportando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const exportar: UseExportacaoDadosReturn['exportar'] = async ({ action, format, empresaId, filters }) => {
    setExportando(true);
    setErro(null);
    try {
      const { data, error, response } = await supabase.functions.invoke('exportacao', {
        headers: csrfHeaders(),
        body: {
          action,
          format,
          empresaId,
          ...(filters && Object.keys(filters).length ? { filters } : {}),
        },
      });

      if (error) {
        let mensagem = error.message;
        if (response) {
          try {
            const payload = (await response.clone().json()) as { error?: { message?: string; code?: string } };
            mensagem = payload?.error?.message || payload?.error?.code || mensagem;
          } catch {
            /* resposta não-JSON: mantém a mensagem do SDK */
          }
        }
        throw new Error(mensagem);
      }

      const carimbo = todayLocalISO();
      const nomeBase = `${action}-${carimbo}`;

      if (format === 'csv') {
        const csv = await (response as Response).text();
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${nomeBase}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } else {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${nomeBase}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : 'Falha ao exportar os dados.');
      throw e;
    } finally {
      setExportando(false);
    }
  };

  return { exportando, erro, exportar };
}
