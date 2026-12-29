import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useColaboradores } from '@/hooks/useColaboradores';
import { usePeriodosAquisitivos } from '@/hooks/usePeriodosAquisitivos';
import { useProgramacaoMutations } from '@/hooks/ferias/useProgramacaoFerias';
import { formatDate } from '@/utils/format';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  ano: number;
  mesInicial?: number;
}

export function NovaProgramacaoDialog({ open, onOpenChange, ano, mesInicial }: Props) {
  const { colaboradores } = useColaboradores();
  const [colaboradorId, setColaboradorId] = useState<string>('');
  const [mesSelecionado, setMesSelecionado] = useState<number | null>(null);
  const [dias, setDias] = useState<number>(30);
  const [obs, setObs] = useState('');
  const { periodos } = usePeriodosAquisitivos(colaboradorId || undefined);
  const [periodoIdManual, setPeriodoIdManual] = useState<string>('');

  const { criar } = useProgramacaoMutations(ano);

  const periodoPadraoId = useMemo(() => {
    if (!periodos?.length) return '';
    return (periodos.find((periodo: { status?: string | null }) => periodo.status !== 'gozado') ?? periodos[0]).id;
  }, [periodos]);
  const periodoId = periodoIdManual || periodoPadraoId;
  const mes = mesSelecionado ?? mesInicial ?? new Date().getMonth() + 1;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setMesSelecionado(null);
      setPeriodoIdManual('');
    }
    onOpenChange(nextOpen);
  };

  const handleSalvar = async () => {
    if (!colaboradorId) return;
    await criar.mutateAsync({
      colaborador_id: colaboradorId,
      ano,
      mes_previsto: mes,
      dias_previstos: dias,
      periodo_aquisitivo_id: periodoId || null,
      observacoes: obs || undefined,
    });
    handleOpenChange(false);
    setColaboradorId('');
    setDias(30);
    setObs('');
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Nova programação de férias</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="nova-prog-colaborador">Colaborador</Label>
            <Select
              value={colaboradorId}
              onValueChange={(id) => {
                setColaboradorId(id);
                setPeriodoIdManual('');
              }}
            >
              <SelectTrigger id="nova-prog-colaborador">
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {(colaboradores ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome_completo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="nova-prog-mes">Mês</Label>
              <Select value={String(mes)} onValueChange={(v) => setMesSelecionado(Number(v))}>
                <SelectTrigger id="nova-prog-mes">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MESES.map((n, i) => (
                    <SelectItem key={i} value={String(i + 1)}>
                      {n}/{ano}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="nova-prog-dias">Dias</Label>
              <Input
                id="nova-prog-dias"
                type="number"
                min={5}
                max={30}
                value={dias}
                onChange={(e) => setDias(Math.max(5, Math.min(30, Number(e.target.value) || 0)))}
              />
            </div>
          </div>
          {periodos?.length > 0 && (
            <div>
              <Label htmlFor="nova-prog-periodo-aquisitivo">Período aquisitivo</Label>
              <Select value={periodoId} onValueChange={setPeriodoIdManual}>
                <SelectTrigger id="nova-prog-periodo-aquisitivo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {periodos.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {formatDate(p.data_inicio)} — {formatDate(p.data_fim)} {p.status ? `(${p.status})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="nova-prog-observacoes">Observações</Label>
            <Textarea id="nova-prog-observacoes" value={obs} onChange={(e) => setObs(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSalvar} disabled={!colaboradorId || criar.isPending}>
            {criar.isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
