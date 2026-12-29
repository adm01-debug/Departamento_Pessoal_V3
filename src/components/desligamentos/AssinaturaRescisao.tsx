import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { PenLine, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { rescisaoService } from '@/services/rescisaoService';

interface Props {
  desligamentoId: string;
  empresaId: string;
  assinadoEmpresa: boolean;
  assinadoColaborador: boolean;
}

/**
 * rescisao-d-0003: `rescisaoService.assinarDigitalmente` (RPC
 * `assinar_desligamento`, hash SHA-256 no servidor, dupla-assinatura) não tinha
 * chamador. Sem as duas assinaturas, `processarPagamento` bloqueia a rescisão
 * para sempre.
 */
export function AssinaturaRescisao({ desligamentoId, empresaId, assinadoEmpresa, assinadoColaborador }: Props) {
  const queryClient = useQueryClient();
  const [assinando, setAssinando] = useState<'empresa' | 'colaborador' | null>(null);

  const assinar = async (parte: 'empresa' | 'colaborador') => {
    setAssinando(parte);
    try {
      const ok = await rescisaoService.assinarDigitalmente(desligamentoId, parte, empresaId);
      if (!ok) throw new Error('A assinatura não foi registrada pelo servidor.');
      queryClient.invalidateQueries({ queryKey: ['desligamentos'] });
      queryClient.invalidateQueries({ queryKey: ['desligamento', desligamentoId] });
      toast.success(parte === 'empresa' ? 'Rescisão assinada pela empresa' : 'Rescisão assinada pelo colaborador');
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Erro ao assinar a rescisão.'));
    } finally {
      setAssinando(null);
    }
  };

  const botao = (parte: 'empresa' | 'colaborador', assinado: boolean) => (
    <Button
      type="button"
      variant={assinado ? 'secondary' : 'outline'}
      size="sm"
      disabled={assinado || assinando !== null}
      onClick={() => assinar(parte)}
      className="gap-2 font-body text-xs"
    >
      {assinando === parte ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <PenLine className="h-3.5 w-3.5" />}
      {assinado
        ? parte === 'empresa'
          ? 'Empresa assinou'
          : 'Colaborador assinou'
        : parte === 'empresa'
          ? 'Assinar pela empresa'
          : 'Assinar pelo colaborador'}
    </Button>
  );

  return (
    <div className="space-y-2 rounded-md border border-border p-2.5">
      <p className="text-[11px] font-body text-muted-foreground">
    <div className="space-y-2 rounded-md border border-border/60 p-2.5">
      <p className="text-caption font-body text-muted-foreground">
        A rescisão precisa das duas assinaturas digitais antes do pagamento.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {botao('empresa', assinadoEmpresa)}
        {botao('colaborador', assinadoColaborador)}
      </div>
    </div>
  );
}
