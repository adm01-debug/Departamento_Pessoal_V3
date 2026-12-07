import { useState, useId } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAnotacoes, useCriarAnotacao, useExcluirAnotacao } from '@/hooks/useColaboradorDetalhes';

const TIPOS = ['geral', 'advertencia', 'elogio', 'feedback', 'disciplinar', 'outro'];

export function AnotacoesTab({ colaboradorId }: { colaboradorId: string }) {
  const uid = useId().replace(/:/g, ''); // QA 254c (UI-22)
  const { data, isLoading } = useAnotacoes(colaboradorId);
  const criar = useCriarAnotacao();
  const excluir = useExcluirAnotacao(colaboradorId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ titulo: '', conteudo: '', tipo: 'geral' });

  const handleSubmit = async () => {
    if (!form.titulo.trim()) {
      toast.error('Título é obrigatório');
      return;
    }
    try {
      await criar.mutateAsync({ ...form, colaborador_id: colaboradorId });
      toast.success('Anotação adicionada');
      setOpen(false);
      setForm({ titulo: '', conteudo: '', tipo: 'geral' });
    } catch {
      toast.error('Erro ao adicionar anotação');
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Anotações</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1 h-4 w-4" />
              Nova Anotação
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova Anotação</DialogTitle>
            </DialogHeader>
            <div className="grid gap-3">
              <div>
                <Label htmlFor={`t-tulo-label-${uid}`}>Título *</Label>
                <Input
                  value={form.titulo}
                  onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                  id={`t-tulo-label-${uid}`}
                />
              </div>
              <div>
                <Label htmlFor={`tipo-label-${uid}`}>Tipo</Label>
                <Select value={form.tipo} onValueChange={(v) => setForm((f) => ({ ...f, tipo: v }))}>
                  <SelectTrigger id={`tipo-label-${uid}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor={`conte-do-label-${uid}`}>Conteúdo</Label>
                <Textarea
                  rows={4}
                  value={form.conteudo}
                  onChange={(e) => setForm((f) => ({ ...f, conteudo: e.target.value }))}
                  id={`conte-do-label-${uid}`}
                />
              </div>
              <Button onClick={handleSubmit} disabled={criar.isPending}>
                Salvar
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Spinner />
        ) : !data?.length ? (
          <p className="text-sm text-muted-foreground">Nenhuma anotação.</p>
        ) : (
          <div className="space-y-3">
            {data.map((a) => (
              <div key={a.id} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-medium">{a.titulo}</h4>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {a.tipo}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{a.data}</span>
                    <ConfirmDialog
                      trigger={
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Excluir anotação ${a.titulo}`}
                          title={`Excluir anotação ${a.titulo}`}
                        >
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      }
                      titulo={`Excluir a anotação "${a.titulo}"?`}
                      descricao="A anotação some da ficha do colaborador. Não há como desfazer."
                      onConfirm={() => excluir.mutateAsync(a.id).then(() => undefined)}
                      pendente={excluir.isPending}
                    />
                  </div>
                </div>
                {a.conteudo && <p className="text-sm text-muted-foreground">{a.conteudo}</p>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
