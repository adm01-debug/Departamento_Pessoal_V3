import { useEffect, useRef, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface MfaStepUpDialogProps {
  open: boolean;
  loading?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (codigo: string) => void | Promise<void>;
}

/** Etapa 310: desafio TOTP para elevar a sessão a aal2 antes de ação sensível. */
export function MfaStepUpDialog({ open, loading, error, onCancel, onConfirm }: MfaStepUpDialogProps) {
  const [codigo, setCodigo] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [open]);

  const handleOpenChange = (v: boolean) => {
    if (v) return;
    setCodigo('');
    onCancel();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Confirmação em dois fatores
          </DialogTitle>
          <DialogDescription>
            Esta ação altera os valores da folha de pagamento e exige verificação adicional. Informe o código de 6
            dígitos do seu aplicativo autenticador.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void onConfirm(codigo);
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="step-up-mfa-code">Código do autenticador</Label>
            <Input
              id="step-up-mfa-code"
              ref={inputRef}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              placeholder="000 000"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              disabled={loading}
              className="text-center text-xl tracking-widest"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || codigo.replace(/\s/g, '').length < 6}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Verificar e calcular
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
