import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  LIMITE_DIAS_CONTRATO,
  TIPO_CONTRATO_LABELS,
  duracaoDiasContrato,
  motivoProrrogacaoInvalida,
  type TipoContrato,
} from '@/services/contratoTemplateService';
import type { ContratoVencendoRow } from '@/hooks/useContratosVencendo';
import { parseDateLocalISO, dataLocal } from '@/utils/dateLocal';

/**
 * PRORROGAR CONTRATO COM PRAZO — a ação que faltava na tela.
 *
 * `contratos_gerados` tem as colunas `data_fim` e `prorrogado` desde a
 * migration dos templates, mas nenhuma tela escrevia nelas: o RH via o
 * contrato vencendo e não tinha como registrar a prorrogação. Sem registro, o
 * contrato por prazo passa do fim previsto e vira prazo indeterminado
 * (CLT art. 445/451) sem ninguém decidir isso.
 *
 * A validação legal mora no serviço (`motivoProrrogacaoInvalida`); aqui ela só
 * é mostrada antes de deixar gravar.
 */
interface ProrrogarContratoDialogProps {
  contrato: ContratoVencendoRow | null;
  pendente?: boolean;
  onFechar: () => void;
  onConfirmar: (novaDataFim: string) => void;
}

export function ProrrogarContratoDialog({
  contrato,
  pendente = false,
  onFechar,
  onConfirmar,
}: ProrrogarContratoDialogProps) {
  // O painel remonta este diálogo por contrato (`key`), então o campo nasce
  // vazio a cada abertura: a data do contrato anterior não serve de sugestão e,
  // se ficasse, prorrogaria o contrato errado por engano.
  const [novaDataFim, setNovaDataFim] = useState('');

  const limite = contrato ? LIMITE_DIAS_CONTRATO[contrato.tipo_contrato as TipoContrato] : undefined;

  const duracaoAtual = contrato?.data_inicio ? duracaoDiasContrato(contrato.data_inicio, contrato.data_fim) : null;

  const motivo = contrato
    ? motivoProrrogacaoInvalida({
        tipoContrato: contrato.tipo_contrato,
        dataInicio: contrato.data_inicio,
        dataFimAtual: contrato.data_fim,
        novaDataFim,
        prorrogado: contrato.prorrogado,
      })
    : 'Nenhum contrato selecionado.';

  return (
    <Dialog
      open={!!contrato}
      onOpenChange={(aberto) => {
        if (!aberto) onFechar();
      }}
    >
      <DialogContent className="rounded-2xl" data-testid="prorrogar-contrato">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" />
            Prorrogar contrato
          </DialogTitle>
          <DialogDescription>
            {contrato
              ? `${TIPO_CONTRATO_LABELS[contrato.tipo_contrato as TipoContrato] ?? contrato.tipo_contrato} · ${contrato.template_nome}`
              : ''}
          </DialogDescription>
        </DialogHeader>

        {contrato && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted/40 p-3 text-sm" data-testid="prorrogar-contexto">
              <p>
                Fim atual:{' '}
                <strong>
                  {(parseDateLocalISO(contrato.data_fim) ?? dataLocal(contrato.data_fim)).toLocaleDateString('pt-BR')}
                </strong>
                {duracaoAtual !== null ? ` · ${duracaoAtual} dias de contrato` : ''}
              </p>
              {limite ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Limite legal: {limite.dias} dias no total ({limite.base}). Só é permitida uma prorrogação (CLT art.
                  451).
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prorrogar-nova-data">Nova data de fim</Label>
              <Input
                id="prorrogar-nova-data"
                type="date"
                value={novaDataFim}
                onChange={(e) => setNovaDataFim(e.target.value)}
              />
            </div>

            {novaDataFim && motivo ? (
              <p className="text-sm text-destructive" data-testid="prorrogar-erro">
                {motivo}
              </p>
            ) : null}
            {contrato.prorrogado ? (
              <p className="text-sm text-destructive" data-testid="prorrogar-bloqueado">
                {motivo}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={pendente}>
            Cancelar
          </Button>
          <Button onClick={() => onConfirmar(novaDataFim)} disabled={pendente || !!motivo}>
            {pendente ? 'Prorrogando…' : 'Prorrogar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
