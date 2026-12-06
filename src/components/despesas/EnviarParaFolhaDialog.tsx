import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { STATUS_FOLHA_ACEITA_DESPESA, type StatusFolhaAceita } from '@/services/despesaService';
import { formatCurrency } from '@/utils/format';

/**
 * ENVIAR DESPESA APROVADA PARA A FOLHA — a ação que faltava na tela.
 *
 * `despesas` tem `folha_id`, `integrado_folha_em` e o status
 * `integrado_folha` desde a migration 20260717173733, e o gatilho
 * `trg_despesas_log` registra a troca de status no histórico de aprovações.
 * Nenhuma tela escrevia essas colunas: o reembolso aprovado só podia ser
 * "marcado como pago", sem ficar registrado em qual folha ele seria pago.
 *
 * Só folha `aberta` ou `calculada` aparece aqui — folha fechada receberia
 * valor em período já encerrado (o serviço recusa também, no banco).
 */
export interface FolhaOpcao {
  id: string;
  competencia: string;
  status: string;
}

export interface DespesaParaFolha {
  id: string;
  descricao: string;
  valor: number;
  colaborador?: { nome_completo: string } | null;
}

interface EnviarParaFolhaDialogProps {
  despesa: DespesaParaFolha | null;
  folhas: FolhaOpcao[];
  carregandoFolhas?: boolean;
  pendente?: boolean;
  onFechar: () => void;
  onConfirmar: (folhaId: string) => void;
}

const ROTULO_STATUS: Record<StatusFolhaAceita, string> = {
  aberta: 'aberta',
  calculada: 'calculada',
};

export function EnviarParaFolhaDialog({
  despesa,
  folhas,
  carregandoFolhas = false,
  pendente = false,
  onFechar,
  onConfirmar,
}: EnviarParaFolhaDialogProps) {
  // A página remonta este diálogo por despesa (`key`), então a escolha nasce
  // vazia a cada abertura: a folha da despesa anterior não serve de sugestão.
  const [folhaId, setFolhaId] = useState('');

  const elegiveis = folhas.filter((f) => STATUS_FOLHA_ACEITA_DESPESA.includes(f.status as StatusFolhaAceita));

  return (
    <Dialog
      open={!!despesa}
      onOpenChange={(aberto) => {
        if (!aberto) onFechar();
      }}
    >
      <DialogContent className="rounded-2xl" data-testid="enviar-folha">
        <DialogHeader>
          <DialogTitle>Enviar para a folha</DialogTitle>
          <DialogDescription>
            {despesa
              ? `${despesa.descricao} · ${formatCurrency(Number(despesa.valor))}${
                  despesa.colaborador?.nome_completo ? ` · ${despesa.colaborador.nome_completo}` : ''
                }`
              : ''}
          </DialogDescription>
        </DialogHeader>

        {despesa && (
          <div className="space-y-2">
            <Label htmlFor="enviar-folha-competencia">Folha de pagamento</Label>
            {carregandoFolhas ? (
              <Spinner />
            ) : elegiveis.length === 0 ? (
              <p className="text-sm text-destructive" data-testid="enviar-folha-sem-folha">
                Nenhuma folha aberta ou calculada nesta empresa. Abra a folha da competência antes de lançar o
                reembolso.
              </p>
            ) : (
              <Select value={folhaId} onValueChange={setFolhaId}>
                <SelectTrigger id="enviar-folha-competencia" aria-label="Folha de pagamento">
                  <SelectValue placeholder="Escolha a competência" />
                </SelectTrigger>
                <SelectContent>
                  {elegiveis.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.competencia} · {ROTULO_STATUS[f.status as StatusFolhaAceita]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={pendente}>
            Cancelar
          </Button>
          <Button onClick={() => onConfirmar(folhaId)} disabled={pendente || !folhaId}>
            {pendente ? 'Enviando…' : 'Enviar para a folha'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
