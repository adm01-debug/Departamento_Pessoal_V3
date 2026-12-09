/**
 * ============================================================================
 * DIÁLOGO "NOVO LANÇAMENTO" — crédito ou débito de horas no banco.
 *
 * ponto-jorn-0036: `bancoHorasService.registrar` (com validação de data,
 * tipo e faixa 0 < horas < 24h) existia sem nenhuma tela chamando. O RH só
 * conseguia lançar horas por SQL.
 *
 * A tela não valida regra de negócio: ela só monta o payload e deixa o
 * serviço (esquema Zod + isolamento de empresa + validateTablePayload)
 * decidir. Erro volta pelo toast da mutação.
 * ============================================================================
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { colaboradorService } from '@/services/colaboradorService';
import { useEmpresas } from '@/hooks/useEmpresas';
import { todayLocalISO } from '@/utils/dateLocal';

export interface LancamentoBancoHorasDialogProps {
  /** Mutação do `useBancoHoras` — a página é dona do estado do lançamento. */
  registrar: (d: { colaborador_id: string; data: string; tipo: 'credito' | 'debito'; horas: string }) => void;
  pendente?: boolean;
}

export function LancamentoBancoHorasDialog({ registrar, pendente }: LancamentoBancoHorasDialogProps) {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  const [open, setOpen] = useState(false);
  const [colaboradorId, setColaboradorId] = useState('');
  const [data, setData] = useState(() => todayLocalISO());
  const [tipo, setTipo] = useState<'credito' | 'debito'>('credito');
  const [horas, setHoras] = useState('01:00');

  const { data: colaboradores = [], isLoading } = useQuery({
    queryKey: ['colaboradores', 'lancamento-banco-horas', empresaId],
    enabled: !!empresaId && open,
    queryFn: async () => {
      const { data: lista } = await colaboradorService.listar({
        pageSize: 1000,
        filters: { empresaId, status: 'ativo' },
      });
      return lista;
    },
  });

  const podeSalvar = useMemo(
    () => !!colaboradorId && !!data && /^\d{1,2}:\d{2}$/.test(horas) && !pendente,
    [colaboradorId, data, horas, pendente]
  );

  const salvar = () => {
    registrar({ colaborador_id: colaboradorId, data, tipo, horas });
    setOpen(false);
    setColaboradorId('');
    setData(todayLocalISO());
    setTipo('credito');
    setHoras('01:00');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="rounded-[10px] text-[12px] font-medium">
          <Plus className="mr-1 h-4 w-4" />
          Lançar horas
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo lançamento</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="banco-horas-colaborador">Colaborador *</Label>
            <Select value={colaboradorId} onValueChange={setColaboradorId}>
              <SelectTrigger id="banco-horas-colaborador">
                <SelectValue placeholder={isLoading ? 'Carregando…' : 'Selecione'} />
              </SelectTrigger>
              <SelectContent>
                {colaboradores.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome_completo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="banco-horas-data">Data *</Label>
              <Input id="banco-horas-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="banco-horas-horas-hh-mm">Horas (HH:MM) *</Label>
              <Input
                id="banco-horas-horas-hh-mm"
                type="time"
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="banco-horas-tipo">Tipo</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as 'credito' | 'debito')}>
              <SelectTrigger id="banco-horas-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="credito">Crédito (hora trabalhada a mais)</SelectItem>
                <SelectItem value="debito">Débito (hora compensada)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button className="w-full rounded-[10px]" onClick={salvar} disabled={!podeSalvar}>
            {pendente ? 'Salvando…' : 'Lançar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
