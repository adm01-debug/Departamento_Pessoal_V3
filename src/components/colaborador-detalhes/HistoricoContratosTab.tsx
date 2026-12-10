import { useId, useState } from 'react';
import { useHistoricoContratos } from '@/hooks/useHistoricoContratos';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  colaboradorId: string;
}

export function HistoricoContratosTab({ colaboradorId }: Props) {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();

  const { historico, isLoading, criar, excluir, isDeleting } = useHistoricoContratos(colaboradorId);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    data_inicio: '',
    cargo: '',
    departamento: '',
    tipo_contrato: '',
    salario: '',
    carga_horaria_semanal: '',
    motivo_alteracao: '',
  });

  const handleSubmit = async () => {
    if (!form.data_inicio || !form.motivo_alteracao) {
      toast.error('Data e motivo são obrigatórios');
      return;
    }
    await criar({
      ...form,
      salario: form.salario ? Number(form.salario) : null,
      carga_horaria_semanal: form.carga_horaria_semanal ? Number(form.carga_horaria_semanal) : null,
    });
    setForm({
      data_inicio: '',
      cargo: '',
      departamento: '',
      tipo_contrato: '',
      salario: '',
      carga_horaria_semanal: '',
      motivo_alteracao: '',
    });
    setShowForm(false);
  };

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando...</p>;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Histórico de Contratos</CardTitle>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="mr-1 h-4 w-4" />
          Nova Alteração
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {showForm && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 border rounded-lg bg-muted/30">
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
              <Label htmlFor={idCampo2}>Cargo</Label>
              <Input
                value={form.cargo}
                onChange={(e) => setForm((f) => ({ ...f, cargo: e.target.value }))}
                id={idCampo2}
              />
            </div>
            <div>
              <Label htmlFor={idCampo3}>Departamento</Label>
              <Input
                value={form.departamento}
                onChange={(e) => setForm((f) => ({ ...f, departamento: e.target.value }))}
                id={idCampo3}
              />
            </div>
            <div>
              <Label htmlFor={idCampo4}>Tipo Contrato</Label>
              <Input
                value={form.tipo_contrato}
                onChange={(e) => setForm((f) => ({ ...f, tipo_contrato: e.target.value }))}
                id={idCampo4}
              />
            </div>
            <div>
              <Label htmlFor={idCampo5}>Salário</Label>
              <Input
                type="number"
                value={form.salario}
                onChange={(e) => setForm((f) => ({ ...f, salario: e.target.value }))}
                id={idCampo5}
              />
            </div>
            <div>
              <Label htmlFor={idCampo6}>Carga Horária Semanal</Label>
              <Input
                type="number"
                value={form.carga_horaria_semanal}
                onChange={(e) => setForm((f) => ({ ...f, carga_horaria_semanal: e.target.value }))}
                id={idCampo6}
              />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor={idCampo7}>Motivo da Alteração *</Label>
              <Input
                value={form.motivo_alteracao}
                onChange={(e) => setForm((f) => ({ ...f, motivo_alteracao: e.target.value }))}
                id={idCampo7}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={handleSubmit}>Salvar</Button>
            </div>
          </div>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data Início</TableHead>
              <TableHead>Cargo</TableHead>
              <TableHead>Departamento</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Salário</TableHead>
              <TableHead>CH Semanal</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(!historico || historico.length === 0) && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  Nenhuma alteração contratual
                </TableCell>
              </TableRow>
            )}
            {historico?.map((h) => (
              <TableRow key={h.id}>
                <TableCell>{h.data_inicio}</TableCell>
                <TableCell>{h.cargo || '—'}</TableCell>
                <TableCell>{h.departamento || '—'}</TableCell>
                <TableCell>{h.tipo_contrato || '—'}</TableCell>
                <TableCell>
                  {h.salario ? Number(h.salario).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'}
                </TableCell>
                <TableCell>{h.carga_horaria_semanal ? `${h.carga_horaria_semanal}h` : '—'}</TableCell>
                <TableCell>{h.motivo_alteracao || '—'}</TableCell>
                <TableCell>
                  <ConfirmDialog
<<<<<<<<< main
=========
                    titulo="Excluir registro de histórico"
                    descricao="O registro de histórico de contrato será apagado permanentemente. Esta ação não pode ser desfeita."
                    onConfirm={() => excluir(h.id).catch(() => undefined)}
>>>>>>>>> trabalho
                    trigger={
                      <Button variant="ghost" size="icon" aria-label="Excluir">
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    }
<<<<<<<<< main
                    titulo="Excluir este contrato?"
                    descricao="Sai da linha do tempo do colaborador. Sem volta."
                    onConfirm={() => excluir(h.id)}
                    pendente={isDeleting}
=========
>>>>>>>>> trabalho
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
