import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useGenericCrud } from './useGenericCrud';
import { empresaService } from '@/services/empresaService';
import { safeErrorMessage } from '@/utils/safeError';
import type { Empresa } from '@/types/entities';

export function useTodasEmpresas() {
  const queryClient = useQueryClient();
  const crud = useGenericCrud<Empresa>({
    queryKey: 'todas-empresas-list',
    service: empresaService,
    requireEmpresaId: false,
    initialPageSize: 12,
    successMessages: {
      create: 'Empresa criada',
      update: 'Empresa atualizada',
      delete: 'Empresa excluída',
    },
  });

  // QA-154: encerrar arquiva a empresa (ativa=false + carimbo + revogacao de
  // vinculos + auditoria) numa transacao no banco. Nao apaga nada.
  const encerrarEmpresa = useMutation({
    mutationFn: ({ id, motivo }: { id: string; motivo: string }) => empresaService.encerrar(id, motivo),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['todas-empresas-list'] });
      void queryClient.invalidateQueries({ queryKey: ['todas-empresas'] });
      void queryClient.invalidateQueries({ queryKey: ['user-empresas'] });
      toast.success(`Empresa encerrada. ${r?.vinculos_revogados ?? 0} vínculo(s) de acesso revogado(s).`);
    },
    onError: (error: Error) => {
      toast.error(safeErrorMessage(error, 'Erro ao encerrar empresa.'));
    },
  });

  const reativarEmpresa = useMutation({
    mutationFn: (id: string) => empresaService.reativar(id),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['todas-empresas-list'] });
      void queryClient.invalidateQueries({ queryKey: ['todas-empresas'] });
      void queryClient.invalidateQueries({ queryKey: ['user-empresas'] });
      const retidos = r?.vinculos_no_arquivo ?? 0;
      toast.success(
        `Empresa reativada. ${r?.vinculos_devolvidos ?? 0} acesso(s) devolvido(s).` +
          (retidos > 0 ? ` ${retidos} não voltou(aram): conta bloqueada ou inexistente, ou pessoa desligada.` : '')
      );
    },
    onError: (error: Error) => {
      toast.error(safeErrorMessage(error, 'Erro ao reativar empresa.'));
    },
  });

  return {
    ...crud,
    empresas: crud.items,
    encerrarEmpresa,
    reativarEmpresa,
    isEncerrando: encerrarEmpresa.isPending || reativarEmpresa.isPending,
  };
}
