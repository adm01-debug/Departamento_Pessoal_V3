import { useState, useCallback } from 'react';
import type { TablesInsert } from '@/integrations/supabase/types';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresa } from '@/contexts';
import { toast } from 'sonner';
import { parseWorkbookBuffer, type ParsedImportRow } from '@/utils/importacao/parser';
import { normalizarCPF } from '@/utils/importacao/validators';
import { safeErrorMessage } from '@/utils/safeError';
import { loggerService } from '@/services/loggerService';
import { validateTablePayload } from '@/schemas/validate';
import { resumirImportacao } from '@/utils/importacao/resumo';

export type ImportRow = ParsedImportRow;

export function useImportacaoColaboradores() {
  const { empresaAtual } = useEmpresa();
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [progress, setProgress] = useState(0);
  const [isImporting, setIsImporting] = useState(false);

  const processarArquivo = useCallback(
    async (file: File) => {
      try {
        const buffer = await file.arrayBuffer();
        // Comparar CPF exige o valor real; a RPC recusa quem nao pode gerir RH.
        const { data: existingCols } = await supabase.rpc('rpc_colaboradores_rh', {
          _empresa_id: empresaAtual?.id || '',
        });
        const existingCPFs = new Set((existingCols || []).map((c) => normalizarCPF(c.cpf)));
        const parsed = await parseWorkbookBuffer(buffer, { existingCPFs });
        setRows(parsed);
        return parsed;
      } catch (err) {
        toast.error(safeErrorMessage(err, 'Erro ao processar arquivo de importação.'));
        throw err;
      }
    },
    [empresaAtual]
  );

  const importar = async () => {
    const validos = rows.filter((r) => r.status === 'valido');
    if (!validos.length) return;

    setIsImporting(true);
    let successCount = 0;

    for (let i = 0; i < validos.length; i++) {
      const row = validos[i];
      try {
        // `erros` é metadado do parser — não é coluna da tabela.
        const { erros: _erros, ...dados } = row;
        const { error } = await supabase.from('colaboradores').insert(
          validateTablePayload(
            'colaboradores',
            {
              ...dados,
              empresa_id: empresaAtual?.id,
              status: 'ativo',
            } as unknown as TablesInsert<'colaboradores'>,
            'useImportacaoColaboradores:colaboradores'
          )
        );
        if (error) throw error;
        successCount++;
      } catch (err: unknown) {
        loggerService.error('Erro ao importar colaborador', { rowIndex: i }, err instanceof Error ? err : undefined);
      }
      setProgress(Math.round(((i + 1) / validos.length) * 100));
    }

    setIsImporting(false);
    queryClient.invalidateQueries({ queryKey: ['colaboradores'] });
    // ver ColaboradorFormPage: a chave singular do dossiê é outra família.
    queryClient.invalidateQueries({ queryKey: ['colaborador'] });
    // QA 144 (ER-05): "importados" com falha silenciosa escondia o lote parcial.
    const resumo = resumirImportacao(validos.length, successCount);
    if (resumo.status === 'parcial') toast.warning(resumo.mensagem);
    else toast.success(resumo.mensagem);
  };

  return { rows, progress, isImporting, processarArquivo, importar, setRows };
}
