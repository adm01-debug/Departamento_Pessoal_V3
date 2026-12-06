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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileText, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { centavos } from '@/lib/money';
import { safeErrorMessage } from '@/utils/safeError';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';

interface DebitoForm {
  codigoReceita: string;
  descricao: string;
  valor: string;
}

interface GerarDctfWebDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Competência no formato MM/AAAA, como o seletor da página. */
  competencia: string;
  empresaId?: string;
  /** Total de FGTS já apurado na competência (R$), para pré-preencher. */
  totalFgtsCompetencia?: number;
  onGerada: () => void;
}

const DEBITO_VAZIO: DebitoForm = { codigoReceita: '', descricao: '', valor: '' };

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

/**
 * Gera a declaração DCTFWeb da competência pela edge `dctfweb`, que valida a
 * competência (AAAA-MM, não futura, até 60 meses atrás), soma os débitos em
 * centavos e bloqueia duplicidade por (empresa, competência) nos status
 * pendente/gerada/transmitida.
 *
 * Este é o lançamento interno de RH: a transmissão à Receita continua sendo
 * feita por quem opera o portal.
 */
export function GerarDctfWebDialog({
  open,
  onOpenChange,
  competencia,
  empresaId,
  totalFgtsCompetencia = 0,
  onGerada,
}: GerarDctfWebDialogProps) {
  const [remuneracao, setRemuneracao] = useState('');
  const [fgts, setFgts] = useState('');
  const [debitos, setDebitos] = useState<DebitoForm[]>([{ ...DEBITO_VAZIO }]);
  const [gerando, setGerando] = useState(false);

  const debitosValidos = debitos.filter(
    (d) => d.codigoReceita.trim().length >= 3 && d.descricao.trim().length > 0 && Number(d.valor) > 0
  );
  const totalDebitos = debitosValidos.reduce((acc, d) => acc + centavos(Number(d.valor)), 0);

  const alterarDebito = (indice: number, campo: keyof DebitoForm, valor: string) => {
    setDebitos((anteriores) => anteriores.map((d, i) => (i === indice ? { ...d, [campo]: valor } : d)));
  };

  const gerar = async () => {
    if (!empresaId) {
      toast.error('Selecione uma empresa');
      return;
    }
    if (debitosValidos.length === 0) {
      toast.error('Informe pelo menos um débito com código de receita, descrição e valor.');
      return;
    }
    const [mes, ano] = competencia.split('/');
    setGerando(true);
    try {
      const resposta = await edgeFunctionsService.gerarDctfWeb({
        empresaId,
        competencia: `${ano}-${mes}`,
        totalRemuneracaoCentavos: centavos(Number(remuneracao) || 0),
        // Sem valor digitado vale o FGTS já apurado da competência.
        totalFgtsCentavos: centavos(Number(fgts) || totalFgtsCompetencia),
        debitos: debitosValidos.map((d) => ({
          codigoReceita: d.codigoReceita.trim(),
          descricao: d.descricao.trim(),
          valorCentavos: centavos(Number(d.valor)),
        })),
      });
      onGerada();
      if (resposta?.duplicada) {
        toast.info(`Já havia uma declaração ${resposta.status ?? 'ativa'} para ${competencia} — nada foi duplicado.`);
      } else {
        toast.success(
          `DCTFWeb de ${competencia} gerada — lançamento interno de RH; a transmissão à Receita continua no portal.`
        );
      }
      setRemuneracao('');
      setFgts('');
      setDebitos([{ ...DEBITO_VAZIO }]);
      onOpenChange(false);
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Erro ao gerar DCTFWeb.'));
    } finally {
      setGerando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">Gerar DCTFWeb</DialogTitle>
          <DialogDescription>
            Declaração da competência {competencia}. Os valores vão em centavos inteiros para a função; a competência
            não pode ser futura nem anterior a 60 meses.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="dctf-remuneracao" className="font-body">
                Total de remuneração (R$)
              </Label>
              <Input
                id="dctf-remuneracao"
                type="number"
                step="0.01"
                min="0"
                value={remuneracao}
                onChange={(e) => setRemuneracao(e.target.value)}
                placeholder="0,00"
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dctf-fgts" className="font-body">
                Total de FGTS (R$)
              </Label>
              <Input
                id="dctf-fgts"
                type="number"
                step="0.01"
                min="0"
                value={fgts}
                onChange={(e) => setFgts(e.target.value)}
                placeholder={totalFgtsCompetencia > 0 ? totalFgtsCompetencia.toFixed(2) : '0,00'}
                className="rounded-xl"
              />
              {totalFgtsCompetencia > 0 && (
                <p className="text-xs text-muted-foreground">
                  Apurado nas guias desta competência: {formatCurrency(totalFgtsCompetencia)}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="font-body">Débitos</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl gap-1"
                data-testid="dctf-add-debito"
                onClick={() => setDebitos((anteriores) => [...anteriores, { ...DEBITO_VAZIO }])}
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar débito
              </Button>
            </div>
            {debitos.map((d, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[110px_1fr_120px_auto] items-end">
                <div className="space-y-1">
                  <Label htmlFor={`dctf-codigo-${i}`} className="text-xs font-body">
                    Código
                  </Label>
                  <Input
                    id={`dctf-codigo-${i}`}
                    value={d.codigoReceita}
                    onChange={(e) => alterarDebito(i, 'codigoReceita', e.target.value)}
                    placeholder="1162"
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`dctf-descricao-${i}`} className="text-xs font-body">
                    Descrição
                  </Label>
                  <Input
                    id={`dctf-descricao-${i}`}
                    value={d.descricao}
                    onChange={(e) => alterarDebito(i, 'descricao', e.target.value)}
                    placeholder="Contribuição previdenciária patronal"
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`dctf-valor-${i}`} className="text-xs font-body">
                    Valor (R$)
                  </Label>
                  <Input
                    id={`dctf-valor-${i}`}
                    type="number"
                    step="0.01"
                    min="0"
                    value={d.valor}
                    onChange={(e) => alterarDebito(i, 'valor', e.target.value)}
                    placeholder="0,00"
                    className="rounded-xl"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-xl"
                  aria-label={`Remover débito ${i + 1}`}
                  disabled={debitos.length === 1}
                  onClick={() => setDebitos((anteriores) => anteriores.filter((_, idx) => idx !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <p className="text-sm text-muted-foreground" data-testid="dctf-total-debitos">
              Total dos débitos: {formatCurrency(totalDebitos / 100)}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={() => onOpenChange(false)} disabled={gerando}>
            Cancelar
          </Button>
          <Button
            className="rounded-xl bg-gradient-to-r from-primary to-primary-glow gap-2"
            onClick={gerar}
            disabled={gerando || debitosValidos.length === 0}
          >
            {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            {gerando ? 'Gerando...' : 'Gerar DCTFWeb'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
