import { useId, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Edit2 } from 'lucide-react';
import { toast } from 'sonner';
import { useDadosEstrangeiro, useSalvarDadosEstrangeiro } from '@/hooks/useColaboradorDetalhes';
import { useSyncedState } from '@/hooks/useSyncedState';
import { formatDate } from '@/utils/format';

interface EstrangeiroData {
  pais_origem?: string;
  tipo_visto?: string;
  data_chegada?: string;
  reside_brasil?: boolean;
}

export function EstrangeiroTab({ colaboradorId }: { colaboradorId: string }) {
  const uid = useId().replace(/:/g, ''); // QA 254c (UI-22)
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo4 = useId();
  const idCampo3 = useId();

  const { data, isLoading } = useDadosEstrangeiro(colaboradorId);
  const salvar = useSalvarDadosEstrangeiro();
  const [editing, setEditing] = useState(false);
  // Formulário derivado do dado remoto; a sincronização pausa durante a edição.
  const [form, setForm] = useSyncedState(
    data as EstrangeiroData | undefined,
    (d) => ({
      pais_origem: d?.pais_origem || '',
      tipo_visto: d?.tipo_visto || '',
      data_chegada: d?.data_chegada || '',
      reside_brasil: d?.reside_brasil ?? true,
    }),
    !editing
  );

  const handleSave = async () => {
    if (!form.pais_origem.trim()) {
      toast.error('País de origem é obrigatório');
      return;
    }
    try {
      await salvar.mutateAsync({ colaboradorId, dados: form });
      toast.success('Dados salvos');
      setEditing(false);
    } catch {
      toast.error('Erro ao salvar');
    }
  };

  if (isLoading) return <Spinner />;

  const showForm = !data || editing;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-heading">Dados de Estrangeiro</CardTitle>
        {data && !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Edit2 className="mr-1 h-4 w-4" />
            Editar
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!showForm && data ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs text-muted-foreground" htmlFor={`pa-s-de-origem-label-${uid}`}>
                País de Origem
              </Label>
              <p className="font-medium" id={`pa-s-de-origem-label-${uid}`}>
                {data.pais_origem || '-'}
              </p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground" htmlFor={`tipo-de-visto-label-${uid}`}>
                Tipo de Visto
              </Label>
              <p className="font-medium" id={`tipo-de-visto-label-${uid}`}>
                {data.tipo_visto || '-'}
              </p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground" htmlFor={`data-chegada-label-${uid}`}>
                Data Chegada
              </Label>
              <p className="font-medium" id={`data-chegada-label-${uid}`}>
                {formatDate(data.data_chegada)}
              </p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground" htmlFor={`reside-no-brasil-label-${uid}`}>
                Reside no Brasil
              </Label>
              <Badge id={`reside-no-brasil-label-${uid}`}>{data.reside_brasil ? 'Sim' : 'Não'}</Badge>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 max-w-md">
            {!data && <p className="text-sm text-muted-foreground mb-2">Nenhum dado cadastrado.</p>}
            <div>
              <Label htmlFor={idCampo1}>País de Origem *</Label>
              <Input
                value={form.pais_origem}
                onChange={(e) => setForm((f) => ({ ...f, pais_origem: e.target.value }))}
                id={idCampo1}
              />
            </div>
            <div>
              <Label htmlFor={idCampo2}>Tipo de Visto</Label>
              <Input
                value={form.tipo_visto}
                onChange={(e) => setForm((f) => ({ ...f, tipo_visto: e.target.value }))}
                id={idCampo2}
              />
            </div>
            <div>
              <Label htmlFor={idCampo3}>Data Chegada</Label>
              <Input
                type="date"
                value={form.data_chegada}
                onChange={(e) => setForm((f) => ({ ...f, data_chegada: e.target.value }))}
                id={idCampo3}
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id={`reside-no-brasil-${uid}`}
                checked={form.reside_brasil}
                onChange={(e) => setForm((f) => ({ ...f, reside_brasil: e.target.checked }))}
              />
              <Label htmlFor={`reside-no-brasil-${uid}`}>Reside no Brasil</Label>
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
