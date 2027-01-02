import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Activity, AlertTriangle, Flame, Users, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Stethoscope } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresa } from '@/contexts';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { CATEGORIAS_RISCO, useSstRiscos, type CategoriaRisco } from '@/hooks/useSstRiscos';
import { useLocaisTrabalho } from '@/hooks/useLocaisTrabalho';
import { toast } from 'sonner';

interface FormRisco {
  categoria: CategoriaRisco;
  agente: string;
  local_id: string;
  intensidade_concentracao: string;
  limite_tolerancia: string;
  tecnica_utilizada: string;
}

const FORM_VAZIO: FormRisco = {
  categoria: 'Físico',
  agente: '',
  local_id: '',
  intensidade_concentracao: '',
  limite_tolerancia: '',
  tecnica_utilizada: '',
};

export function SSTRiscosTab() {
  const { empresaAtual } = useEmpresa();
  const { riscos, isLoading, error, refetch, criar, atualizar, excluir, isCreating, isUpdating, isDeleting } =
    useSstRiscos();

  const { locais } = useLocaisTrabalho({ pageSize: 100 });

  // Nome do local vem do join: o BaseService devolve a linha crua, com local_id.
  const { data: nomeLocais = {} } = useQuery({
    queryKey: ['sst_locais_nomes', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const { data, error: err } = await supabase
        .from('locais_trabalho')
        .select('id, nome')
        .eq('empresa_id', empresaAtual!.id);
      if (err) throw err;
      return Object.fromEntries((data || []).map((l) => [l.id, l.nome])) as Record<string, string>;
    },
  });

  const [open, setOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormRisco>(FORM_VAZIO);

  const getCor = (categoria: string) => {
    switch (categoria) {
      case 'Físico':
        return 'from-info to-info/70';
      case 'Químico':
        return 'from-warning to-warning/70';
      case 'Biológico':
        return 'from-success to-success/70';
      case 'Ergonômico':
        return 'from-primary to-primary-glow';
      default:
        return 'from-destructive to-destructive/70';
    }
  };

  const getIcon = (categoria: string) => {
    switch (categoria) {
      case 'Físico':
        return Activity;
      case 'Químico':
        return Flame;
      case 'Biológico':
        return Stethoscope;
      case 'Ergonômico':
        return Users;
      default:
        return AlertTriangle;
    }
  };

  const abrirNovo = () => {
    setEditandoId(null);
    setForm(FORM_VAZIO);
    setOpen(true);
  };

  const abrirEdicao = (r: (typeof riscos)[number]) => {
    setEditandoId(r.id);
    setForm({
      categoria: (CATEGORIAS_RISCO as readonly string[]).includes(r.categoria)
        ? (r.categoria as CategoriaRisco)
        : 'Físico',
      agente: r.agente,
      local_id: r.local_id ?? '',
      intensidade_concentracao: r.intensidade_concentracao ?? '',
      limite_tolerancia: r.limite_tolerancia ?? '',
      tecnica_utilizada: r.tecnica_utilizada ?? '',
    });
    setOpen(true);
  };

  const salvar = async () => {
    if (!form.agente.trim()) {
      toast.error('Informe o agente de risco');
      return;
    }
    const payload = {
      categoria: form.categoria,
      agente: form.agente.trim(),
      local_id: form.local_id || null,
      intensidade_concentracao: form.intensidade_concentracao || null,
      limite_tolerancia: form.limite_tolerancia || null,
      tecnica_utilizada: form.tecnica_utilizada || null,
    };
    try {
      if (editandoId) {
        await atualizar({ id: editandoId, data: payload });
      } else {
        await criar(payload);
      }
      setOpen(false);
    } catch {
      // O hook já exibe o toast de erro; o diálogo fica aberto para não perder o formulário.
    }
  };

  const confirmarExclusao = async () => {
    if (!excluindoId) return;
    try {
      await excluir(excluindoId);
    } finally {
      setExcluindoId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display font-semibold text-sm">Inventário de riscos ambientais</p>
          <p className="text-[11px] text-muted-foreground font-body">
            Estes agentes alimentam o PGR gerado pelo sistema.
          </p>
        </div>
        <Button size="sm" onClick={abrirNovo} data-testid="sst-risco-novo">
          <Plus className="h-4 w-4 mr-1.5" />
          Novo risco
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="col-span-full">
            <EstadoErroConsulta
              data-testid="sst-riscos-erro"
              titulo="Não foi possível carregar os riscos ambientais"
              descricao="Os riscos mapeados não chegaram. Isto não significa que o ambiente não tenha agentes de risco."
              onTentarNovamente={() => void refetch()}
            />
          </div>
        ) : (
          CATEGORIAS_RISCO.map((categoria, i) => {
            const Icon = getIcon(categoria);
            const cor = getCor(categoria);
            const agentes = riscos.filter((r) => r.categoria === categoria);

            return (
              <motion.div
                key={categoria}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <Card className="rounded-2xl overflow-hidden">
                  <div className={cn('h-[2px] bg-gradient-to-r', cor)} />
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className={cn('p-2 rounded-xl bg-gradient-to-br text-primary-foreground', cor)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-display font-semibold text-sm">Risco {categoria}</p>
                        <p className="text-[10px] text-muted-foreground font-body">
                          {agentes.length} agentes identificados
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {agentes.length > 0 ? (
                        agentes.map((r) => (
                          <Badge
                            key={r.id}
                            variant="outline"
                            className="text-[10px] font-body gap-1 pr-1"
                            data-testid={`sst-risco-${r.id}`}
                          >
                            <span>
                              {r.agente}
                              {r.local_id && nomeLocais[r.local_id] ? ` (${nomeLocais[r.local_id]})` : ''}
                            </span>
                            <button
                              type="button"
                              aria-label={`Editar ${r.agente}`}
                              title="Editar"
                              className="p-0.5 rounded hover:bg-muted"
                              onClick={() => abrirEdicao(r)}
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Excluir ${r.agente}`}
                              title="Excluir"
                              className="p-0.5 rounded hover:bg-destructive/10 text-destructive"
                              onClick={() => setExcluindoId(r.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))
                      ) : (
                        <p className="text-[10px] text-muted-foreground italic">
                          Nenhum agente mapeado para esta categoria.
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editandoId ? 'Editar risco ambiental' : 'Novo risco ambiental'}</DialogTitle>
            <DialogDescription>
              Descreva o agente como aparece no laudo (LTCAT / avaliação quantitativa).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="risco-categoria">Categoria</Label>
              <Select
                value={form.categoria}
                onValueChange={(v) => setForm((f) => ({ ...f, categoria: v as CategoriaRisco }))}
              >
                <SelectTrigger id="risco-categoria">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_RISCO.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="risco-agente">Agente</Label>
              <Input
                id="risco-agente"
                value={form.agente}
                maxLength={200}
                onChange={(e) => setForm((f) => ({ ...f, agente: e.target.value }))}
                placeholder="Ex.: Ruído contínuo 89 dB(A)"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="risco-local">Local de trabalho</Label>
              <Select
                value={form.local_id || 'nenhum'}
                onValueChange={(v) => setForm((f) => ({ ...f, local_id: v === 'nenhum' ? '' : v }))}
              >
                <SelectTrigger id="risco-local">
                  <SelectValue placeholder="Nenhum" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nenhum</SelectItem>
                  {locais.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="risco-intensidade">Intensidade / concentração</Label>
                <Input
                  id="risco-intensidade"
                  value={form.intensidade_concentracao}
                  maxLength={100}
                  onChange={(e) => setForm((f) => ({ ...f, intensidade_concentracao: e.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="risco-limite">Limite de tolerância</Label>
                <Input
                  id="risco-limite"
                  value={form.limite_tolerancia}
                  maxLength={100}
                  onChange={(e) => setForm((f) => ({ ...f, limite_tolerancia: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="risco-tecnica">Técnica utilizada</Label>
              <Textarea
                id="risco-tecnica"
                value={form.tecnica_utilizada}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, tecnica_utilizada: e.target.value }))}
                placeholder="Ex.: medição com dosímetro, NHO-01"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void salvar()} disabled={isCreating || isUpdating}>
              {(isCreating || isUpdating) && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!excluindoId} onOpenChange={(v) => !v && setExcluindoId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir risco ambiental</DialogTitle>
            <DialogDescription>
              O agente sai do inventário e deixa de aparecer no PGR gerado pelo sistema. O RH pode restaurar em
              Registros excluídos.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExcluindoId(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmarExclusao()}
              disabled={isDeleting}
              data-testid="sst-risco-excluir-confirmar"
            >
              {isDeleting ? 'Excluindo...' : 'Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
