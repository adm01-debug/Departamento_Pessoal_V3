import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { MedidaDisciplinarComColaborador } from '@/types/medidasDisciplinares';
import { MedidaIntegracoesCard } from './MedidaIntegracoesCard';

interface MedidaIntegracoesDialogProps {
  medida: MedidaDisciplinarComColaborador | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isRHOrAdmin: boolean;
}

/**
 * Integrações da medida: afastamento/desligamento, desconto em folha e evento
 * eSocial, lidos do banco. O bloco inteiro vive em `MedidaIntegracoesCard`;
 * aqui só a moldura, para a lista de medidas poder abri-lo por linha.
 */
export function MedidaIntegracoesDialog({ medida, open, onOpenChange, isRHOrAdmin }: MedidaIntegracoesDialogProps) {
  if (!medida) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Integrações da Medida Disciplinar</DialogTitle>
          <DialogDescription>
            {medida.colaborador?.nome_completo ?? 'Colaborador'} · status{' '}
            <Badge variant="outline" className="ml-1">
              {medida.status_workflow ?? 'rascunho'}
            </Badge>
          </DialogDescription>
        </DialogHeader>
        <MedidaIntegracoesCard medida={medida} isRHOrAdmin={isRHOrAdmin} />
      </DialogContent>
    </Dialog>
  );
}
