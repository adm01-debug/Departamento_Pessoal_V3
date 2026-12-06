import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { LockOpen, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { folhaPagamentoService } from '@/services/folhaPagamentoService';

interface Props {
  folhaId: string;
  competencia: string;
  empresaId?: string;
}

/**
 * folha-paga-0003: `reabrirFolha` existia no serviço (edge `reabrir-folha`,
 * locking otimista + auditoria) mas nenhuma tela o chamava — folha fechada
 * ficava travada para sempre. A UI exige o motivo (10..500) que a edge valida
 * e oferece o `override_esocial` para folhas já transmitidas ao eSocial.
 */
export function ReabrirFolhaDialog({ folhaId, competencia, empresaId }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [overrideEsocial, setOverrideEsocial] = useState(false);

  const reabrir = useMutation({
    mutationFn: () => folhaPagamentoService.reabrirFolha(folhaId, motivo.trim(), { override_esocial: overrideEsocial }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['folha-resumo', competencia, empresaId] });
      toast.success(`Folha reaberta (versão ${r.version}).`);
      setOpen(false);
      setMotivo('');
      setOverrideEsocial(false);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao reabrir folha.')),
  });

  const motivoValido = motivo.trim().length >= 10 && motivo.trim().length <= 500;

  return (
    <Dialog open={open} onOpenChange={(v) => !reabrir.isPending && setOpen(v)}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="rounded-xl gap-1.5 font-body">
          <LockOpen className="h-4 w-4" />
          <span className="hidden sm:inline">Reabrir</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reabrir folha de {competencia}</DialogTitle>
          <DialogDescription>
            A reabertura é auditada e exige motivo. Depois dela a folha volta para edição e precisa ser encerrada de
            novo.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="motivo-reabertura">Motivo da reabertura</Label>
            <Textarea
              id="motivo-reabertura"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={500}
              rows={4}
              placeholder="Ex.: rubrica de horas extras lançada em duplicidade na competência."
            />
            <p className="text-caption text-muted-foreground">{motivo.trim().length}/500 (mínimo 10)</p>
          </div>
          <label className="flex items-start gap-2 text-body">
            <Checkbox checked={overrideEsocial} onCheckedChange={(v) => setOverrideEsocial(v === true)} />
            <span>
              A folha já foi transmitida ao eSocial e precisa ser reaberta mesmo assim (exige perfil administrador).
            </span>
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={reabrir.isPending}>
            Cancelar
          </Button>
          <Button onClick={() => reabrir.mutate()} disabled={!motivoValido || reabrir.isPending}>
            {reabrir.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Reabrir folha
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
