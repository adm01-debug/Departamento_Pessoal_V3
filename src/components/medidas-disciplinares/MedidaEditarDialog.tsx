import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAtualizarMedidaDisciplinar } from '@/hooks/useNovasTabelas';
import type { MedidaDisciplinarComColaborador } from '@/types/medidasDisciplinares';
import { motivoRecusaDiasSuspensao } from '@/schemas/medidasIntegracao';
import { inicializarForm, formParaAtualizacao, podeEditarMedida } from './medidaEdicao';
import { MedidaFormFields } from './MedidaFormFields';

interface MedidaEditarDialogProps {
  medida: MedidaDisciplinarComColaborador | null;
  colaboradores: Array<{ id: string; nome_completo: string }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Corrige uma medida ainda em rascunho (QA 172). Depois de enviada para aprovação
 * ela é peça do processo — a correção é rejeitar e registrar de novo, caminho que já existe.
 */
export function MedidaEditarDialog(props: MedidaEditarDialogProps) {
  const { medida, open, onOpenChange } = props;
  // `key` remonta o formulário a cada medida, sem sincronizar estado por efeito.
  return <MedidaEditarDialogForm {...props} key={medida?.id ?? 'vazio'} />;
}

function MedidaEditarDialogForm({ medida, colaboradores, open, onOpenChange }: MedidaEditarDialogProps) {
  const [form, setForm] = useState(() => inicializarForm(medida));
  const atualizar = useAtualizarMedidaDisciplinar();

  const podeSalvar =
    !!medida &&
    podeEditarMedida(medida) &&
    !!form.colaborador_id &&
    !!form.data_ocorrencia &&
    !!form.descricao &&
    // Art. 474 da CLT: corrigir o rascunho não pode reintroduzir suspensão
    // acima do teto de 30 dias.
    !motivoRecusaDiasSuspensao(form.tipo, form.dias_suspensao);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Corrigir Medida Disciplinar</DialogTitle>
        </DialogHeader>
        <MedidaFormFields
          form={form}
          setForm={setForm}
          colaboradores={colaboradores}
          colaboradorTravado
          mostrarSugestao={false}
        />
        <Button
          className="w-full rounded-xl"
          disabled={!podeSalvar || atualizar.isPending}
          onClick={() => {
            if (!medida) return;
            atualizar.mutate({ id: medida.id, ...formParaAtualizacao(form) }, { onSuccess: () => onOpenChange(false) });
          }}
        >
          {atualizar.isPending ? 'Salvando...' : 'Salvar correção'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
