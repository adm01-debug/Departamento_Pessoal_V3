import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { supabase } from '@/integrations/supabase/client';
import { validateTablePayload } from '@/schemas/validate';
import { TIPO_DIVISOR_HORA } from '@/services/folha/parametrosFolhaService';
import { formatDate } from '@/utils/format';
import { safeErrorMessage } from '@/utils/safeError';

const CHAVE = ['parametros-fiscais', TIPO_DIVISOR_HORA];

/**
 * Horas do mês que dividem o salário para achar o valor da hora, com a data em
 * que cada valor começa. Tela e servidor leem daqui, então mudar o divisor não
 * pede nova versão do sistema. Só administrador grava (regra no banco).
 *
 * Sem nenhuma linha (banco ainda sem o parâmetro) o cartão não aparece.
 */
export function DivisorHoraCard() {
  const idData = useId();
  const idHoras = useId();
  const qc = useQueryClient();
  const [data, setData] = useState('');
  const [horas, setHoras] = useState('');

  const { data: linhas = [], isError } = useQuery({
    queryKey: CHAVE,
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from('parametros_fiscais')
        .select('id, vigencia_inicio, valor_fixo')
        .eq('tipo', TIPO_DIVISOR_HORA)
        .eq('ativo', true)
        .order('vigencia_inicio', { ascending: false });
      if (error) throw error;
      return rows ?? [];
    },
  });

  const n = Number(horas.replace(',', '.'));
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(n) && n >= 150 && n <= 220;

  const salvar = useMutation({
    mutationFn: async () => {
      const existente = linhas.find((l) => l.vigencia_inicio === data);
      const { error } = existente
        ? await supabase
            .from('parametros_fiscais')
            .update(validateTablePayload('parametros_fiscais', { valor_fixo: n }, 'DivisorHoraCard'))
            .eq('id', existente.id)
        : await supabase
            .from('parametros_fiscais')
            .insert(
              validateTablePayload(
                'parametros_fiscais',
                { tipo: TIPO_DIVISOR_HORA, vigencia_inicio: data, valor_fixo: n },
                'DivisorHoraCard'
              )
            );
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CHAVE });
      setData('');
      setHoras('');
      toast.success('Divisor da hora atualizado.');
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
  if (linhas.length === 0) return null;

  return (
    <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
      <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
      <CardHeader className="pb-4 px-6 pt-6">
        <CardTitle className="font-display flex items-center gap-2 text-xl">
          <Clock className="h-5 w-5 text-primary" /> Divisor da hora
        </CardTitle>
        <CardDescription className="font-body text-sm mt-1">
          Salário dividido por este número dá o valor da hora: hora extra, adicional noturno e faltas. Vale para os dias
          a partir da data. Mude só com a orientação do contador.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-6 space-y-4">
        <ul className="space-y-1 text-sm">
          {linhas.map((l) => (
            <li key={l.id}>
              A partir de {formatDate(l.vigencia_inicio)}: <strong>{Number(l.valor_fixo)} horas</strong>
            </li>
          ))}
        </ul>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-xl">
          <div className="space-y-2 flex-1">
            <Label htmlFor={idData}>A partir de</Label>
            <Input id={idData} type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </div>
          <div className="space-y-2 flex-1">
            <Label htmlFor={idHoras}>Horas do mês</Label>
            <Input
              id={idHoras}
              type="number"
              min={150}
              max={220}
              placeholder="210"
              value={horas}
              onChange={(e) => setHoras(e.target.value)}
            />
          </div>
          <Button
            onClick={() => salvar.mutate()}
            disabled={!valido || salvar.isPending}
            className="rounded-xl h-10 gap-2"
          >
            {salvar.isPending ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
            Salvar
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Folha fechada não muda. Folha aberta usa o valor novo quando for recalculada.
        </p>
      </CardContent>
    </Card>
  );
}
