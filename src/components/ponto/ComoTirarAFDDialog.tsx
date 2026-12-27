import { useState } from 'react';
import { Info } from 'lucide-react';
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

/**
 * Pela Portaria MTP 671/2021 quem emite o AFD é o próprio relógio, com numeração
 * e verificação dele. Um arquivo montado aqui não valeria numa fiscalização: por
 * isso o sistema orienta como tirar e só lê o que o relógio emitiu.
 */
export function ComoTirarAFDDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Info className="h-4 w-4" /> Como tirar o AFD
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>AFD: tire do relógio de ponto</DialogTitle>
          <DialogDescription>
            É o arquivo que a fiscalização pede. Só vale o que o próprio relógio emite.
          </DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>Leve um pen drive vazio até o relógio.</li>
          <li>Conecte na entrada USB de coleta do relógio e escolha no visor a opção de gravar o AFD.</li>
          <li>Repita em cada relógio: cada um tem o seu arquivo.</li>
          <li>Guarde o arquivo como saiu. Se alguém abrir e salvar de novo, ele perde a validade.</li>
        </ol>
        <p className="text-sm text-muted-foreground">
          O nome da opção no visor muda conforme o modelo e está no manual do relógio. Para conferir o arquivo com o
          ponto do sistema, use <strong>Importar AFD/AFDT</strong>, aqui no Ponto. A importação só lê: o arquivo
          original continua valendo.
        </p>
        <DialogFooter>
          <Button onClick={() => setOpen(false)}>Entendi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
