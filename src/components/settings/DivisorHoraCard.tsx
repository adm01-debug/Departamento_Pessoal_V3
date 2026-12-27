import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { divisoresDoMes, type DivisorPorData } from '@/calculators/tabelas';
import { useAuth } from '@/hooks/useAuth';
import { parametrosFolhaService, TIPO_DIVISOR_HORA } from '@/services/folha/parametrosFolhaService';
import { descreverDivisor } from '@/utils/folha/divisorHora';
import { safeErrorMessage } from '@/utils/safeError';

const CHAVE = ['parametros-fiscais', TIPO_DIVISOR_HORA];
const MOTIVO_MINIMO = 10;

/**
 * Divisor da hora na tela da folha: o que o cálculo usou (ou vai usar) e desde
 * quando. Administrador e RH mudam por data, com motivo; quem decide se pode é o
 * banco (`definir_divisor_hora`).
 */
export function DivisorHoraCard({ competencia, usados }: { competencia: string; usados?: DivisorPorData[] }) {
  const ids = { data: useId(), horas: useId(), motivo: useId() };
  const qc = useQueryClient();
  const { user, isAdmin } = useAuth();
  const podeMudar = isAdmin || (user?.roles ?? []).includes('rh');
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState('');
  const [horas, setHoras] = useState('');
  const [motivo, setMotivo] = useState('');

  const { data: parametros, isError } = useQuery({
    queryKey: CHAVE,
    queryFn: () => parametrosFolhaService.divisores(),
  });

  const n = Number(horas.replace(',', '.'));
  const valido =
    /^\d{4}-\d{2}-\d{2}$/.test(data) &&
    Number.isFinite(n) &&
    n >= 150 &&
    n <= 220 &&
    motivo.trim().length >= MOTIVO_MINIMO;

  const salvar = useMutation({
    mutationFn: () => parametrosFolhaService.definirDivisor(data, n, motivo.trim()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CHAVE });
      setAberto(false);
      setData('');
      setHoras('');
      setMotivo('');
      toast.success('Divisor da hora atualizado. Recalcule a folha aberta para usar o valor novo.');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao salvar o divisor da hora.')),
  });

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar o divisor da hora.
      </p>
    );
  }
  if (!parametros) return null;

  const calculada = (usados?.length ?? 0) > 0;
  const lista = calculada ? usados! : divisoresDoMes(competencia, null, parametros);

  return (
    <Card className="border rounded-2xl">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Clock className="h-4 w-4 text-primary" /> Divisor da hora
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-3 text-xs">
        <p className="text-muted-foreground">
          {calculada ? 'Usado no cálculo desta folha:' : 'Será usado no cálculo desta folha:'}
        </p>
        <ul className="space-y-1 text-sm">
          {lista.map((d) => (
            <li key={`${d.de}-${d.horas}`}>{descreverDivisor(d)}</li>
          ))}
        </ul>
        <p className="text-muted-foreground">Vale para hora extra, adicional noturno, faltas e descanso semanal.</p>

        {podeMudar && !aberto && (
          <Button variant="outline" size="sm" onClick={() => setAberto(true)}>
            Mudar
          </Button>
        )}
        {podeMudar && aberto && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (valido) salvar.mutate();
            }}
          >
            <div className="space-y-1">
              <Label htmlFor={ids.data}>A partir de</Label>
              <Input id={ids.data} type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={ids.horas}>Horas do mês</Label>
              <Input
                id={ids.horas}
                type="number"
                min={150}
                max={220}
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={ids.motivo}>Motivo</Label>
              <Textarea
                id={ids.motivo}
                rows={2}
                maxLength={500}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={!valido || salvar.isPending} className="gap-2">
                {salvar.isPending ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
                Salvar
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
            </div>
            <p className="text-muted-foreground">
              Vale para todas as empresas. Fica registrado quem mudou e por quê. Folha fechada não muda.
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
