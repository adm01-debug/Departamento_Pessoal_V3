import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { CascadeDialogFrame } from '@/components/ui/cascade-dialog';
import { cascadeItemVariants } from '@/components/ui/cascade-motion';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { todayLocalISO } from '@/utils/dateLocal';
import { PEDIDO_VAZIO, erroDoPedido, type PedidoAjuste } from './pedidoAjuste';

interface PedirAjusteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Grava o pedido; rejeita em caso de erro (o hook já avisa). */
  onPedir: (pedido: PedidoAjuste) => Promise<void>;
}

/** A pessoa pede a inclusão de uma batida que faltou. Vira batida só quando o RH ou o gestor aprovar. */
export function PedirAjusteDialog({ open, onOpenChange, onPedir }: PedirAjusteDialogProps) {
  const [pedido, setPedido] = useState(PEDIDO_VAZIO);
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Cada abertura começa do zero; limpar no fechamento apareceria durante a animação de saída.
  const [estavaAberta, setEstavaAberta] = useState(open);
  if (open !== estavaAberta) {
    setEstavaAberta(open);
    if (open) {
      setPedido(PEDIDO_VAZIO);
      setTentou(false);
      setEnviando(false);
    }
  }

  const hoje = todayLocalISO();
  const erro = erroDoPedido(pedido, hoje);

  const enviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setTentou(true);
    if (erro || !pedido.tipo_ponto || enviando) return;
    setEnviando(true);
    try {
      await onPedir({ ...pedido, tipo_ponto: pedido.tipo_ponto, motivo: pedido.motivo.trim() });
      onOpenChange(false);
    } catch {
      /* O aviso de erro é do hook; a janela segue aberta com o que foi escrito. */
    } finally {
      setEnviando(false);
    }
  };

  return (
    <CascadeDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      blocks={2}
      className="border-border sm:max-w-[520px] rounded-none sm:rounded-lg"
      contentClassName="grid gap-3 p-5"
    >
      <motion.div variants={cascadeItemVariants}>
        <DialogHeader>
          <DialogTitle>Pedir ajuste de ponto</DialogTitle>
          <DialogDescription>
            Para uma batida que faltou. Ela só entra no seu ponto depois que o RH ou o seu gestor aprovar.
          </DialogDescription>
        </DialogHeader>
      </motion.div>
      <motion.div variants={cascadeItemVariants}>
        <form onSubmit={enviar} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ajuste-dia">Dia *</Label>
              <Input
                id="ajuste-dia"
                type="date"
                max={hoje}
                value={pedido.data_ponto}
                onChange={(e) => setPedido((p) => ({ ...p, data_ponto: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ajuste-hora">Horário certo *</Label>
              <Input
                id="ajuste-hora"
                type="time"
                value={pedido.hora_sugerida}
                onChange={(e) => setPedido((p) => ({ ...p, hora_sugerida: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ajuste-tipo">Batida *</Label>
              <Select
                value={pedido.tipo_ponto}
                onValueChange={(v) => setPedido((p) => ({ ...p, tipo_ponto: v as 'entrada' | 'saida' }))}
              >
                <SelectTrigger id="ajuste-tipo">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="saida">Saída</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ajuste-motivo">Motivo *</Label>
            <Textarea
              id="ajuste-motivo"
              rows={3}
              maxLength={500}
              placeholder="Ex.: esqueci de registrar a saída para o almoço"
              value={pedido.motivo}
              onChange={(e) => setPedido((p) => ({ ...p, motivo: e.target.value }))}
            />
          </div>
          <p className="min-h-4 text-xs text-destructive" role="alert">
            {tentou ? erro : null}
          </p>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={enviando}>
              Voltar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Enviar pedido'}
            </Button>
          </DialogFooter>
        </form>
      </motion.div>
    </CascadeDialogFrame>
  );
}
