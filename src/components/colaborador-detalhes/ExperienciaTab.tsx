import { useId, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Edit2 } from 'lucide-react';
import { toast } from 'sonner';
import { usePeriodoExperiencia, useSalvarPeriodoExperiencia } from '@/hooks/useColaboradorDetalhes';
import type { Tables } from '@/integrations/supabase/database.types';
import { safeErrorMessage } from '@/utils/safeError';
import { formatDate } from '@/utils/format';

export function ExperienciaTab({
  colaboradorId,
  /** Ver FormacaoTab: embutido em diálogo com título próprio. */
  hideHeader = false,
}: {
  colaboradorId: string;
  hideHeader?: boolean;
}) {
  const uid = useId().replace(/:/g, ''); // QA 254c (UI-22)
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();

  const { data, isLoading } = usePeriodoExperiencia(colaboradorId);
  const salvar = useSalvarPeriodoExperiencia();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    data_inicio: '',
    primeira_etapa_fim: '',
    segunda_etapa_fim: '',
    tipo: '45+45',
    dias_total: 90,
  });

  const handleSave = async () => {
    if (!form.data_inicio) {
      toast.error('Data de início é obrigatória');
      return;
    }
    // admissao-o-0002: a mesma regra do schema (art. 445 da CLT), avisada aqui
    // para o RH não receber um "Erro ao salvar" genérico.
    if (Number(form.dias_total) > 90) {
      toast.error('Contrato de experiência não pode passar de 90 dias (art. 445 da CLT).');
      return;
    }
    try {
      await salvar.mutateAsync({ colaboradorId, dados: form });
      toast.success('Período de experiência salvo');
      setEditing(false);
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Erro ao salvar'));
    }
  };

  const startEdit = (d: Tables<'periodos_experiencia'>) => {
    setForm({
      data_inicio: d.data_inicio || '',
      primeira_etapa_fim: d.primeira_etapa_fim || '',
      segunda_etapa_fim: d.segunda_etapa_fim || '',
      tipo: d.tipo || '45+45',
      dias_total: d.dias_total || 90,
    });
    setEditing(true);
  };

  if (isLoading) return <Spinner />;

  const showForm = !data || editing;

  return (
    <Card className={hideHeader ? 'border-0 bg-transparent shadow-none' : undefined}>
      <CardHeader className={`flex flex-row items-center ${hideHeader ? 'justify-end px-0 pt-0' : 'justify-between'}`}>
        {!hideHeader && <CardTitle className="text-heading">Período de Experiência</CardTitle>}
        {data && !editing && (
          <Button variant="outline" size="sm" onClick={() => startEdit(data)}>
            <Edit2 className="mr-1 h-4 w-4" />
            Editar
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!showForm && data ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <Label className="text-muted-foreground text-xs" htmlFor={`in-cio-label-${uid}`}>
                Início
              </Label>
              <p className="font-medium" id={`in-cio-label-${uid}`}>
                {formatDate(data.data_inicio)}
              </p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs" htmlFor={`1-etapa-fim-label-${uid}`}>
                1ª Etapa (fim)
              </Label>
              <p className="font-medium" id={`1-etapa-fim-label-${uid}`}>
                {data.primeira_etapa_fim || '-'}
              </p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs" htmlFor={`2-etapa-fim-label-${uid}`}>
                2ª Etapa (fim)
              </Label>
              <p className="font-medium" id={`2-etapa-fim-label-${uid}`}>
                {data.segunda_etapa_fim || '-'}
              </p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs" htmlFor={`tipo-label-${uid}`}>
                Tipo
              </Label>
              <p className="font-medium" id={`tipo-label-${uid}`}>
                {data.tipo}
              </p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs" htmlFor={`status-label-${uid}`}>
                Status
              </Label>
              <Badge id={`status-label-${uid}`}>{data.status}</Badge>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 max-w-md">
            {!data && <p className="text-sm text-muted-foreground mb-2">Nenhum período cadastrado. Preencha abaixo:</p>}
            <div>
              <Label htmlFor={idCampo1}>Data Início *</Label>
              <Input
                type="date"
                value={form.data_inicio}
                onChange={(e) => setForm((f) => ({ ...f, data_inicio: e.target.value }))}
                id={idCampo1}
              />
            </div>
            <div>
              <Label htmlFor={idCampo2}>Tipo</Label>
              <Select value={form.tipo} onValueChange={(v) => setForm((f) => ({ ...f, tipo: v }))}>
                <SelectTrigger id={idCampo2}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="45+45">45 + 45 dias</SelectItem>
                  <SelectItem value="30+60">30 + 60 dias</SelectItem>
                  <SelectItem value="90">90 dias corridos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={idCampo3}>1ª Etapa Fim</Label>
              <Input
                type="date"
                value={form.primeira_etapa_fim}
                onChange={(e) => setForm((f) => ({ ...f, primeira_etapa_fim: e.target.value }))}
                id={idCampo3}
              />
            </div>
            <div>
              <Label htmlFor={idCampo4}>2ª Etapa Fim</Label>
              <Input
                type="date"
                value={form.segunda_etapa_fim}
                onChange={(e) => setForm((f) => ({ ...f, segunda_etapa_fim: e.target.value }))}
                id={idCampo4}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSave} disabled={salvar.isPending}>
                Salvar
              </Button>
              {editing && (
                <Button variant="outline" onClick={() => setEditing(false)}>
                  Cancelar
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
