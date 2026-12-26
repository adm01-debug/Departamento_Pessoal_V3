import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { colaboradorService } from '@/services/colaboradorService';
import { validateTablePayload } from '@/schemas/validate';
import { todayLocalISO } from '@/utils/dateLocal';
import { safeErrorMessage } from '@/utils/safeError';

export interface BeneficioResumo {
  id: string;
  nome: string;
  valor: number | null;
}

interface AdesaoRow {
  id: string;
  colaborador_id: string;
  data_inicio: string;
  data_fim: string | null;
  valor_customizado: number | null;
  ativo: boolean | null;
  colaborador: { nome_completo: string | null } | null;
}

interface AdesoesBeneficioDialogProps {
  beneficio: BeneficioResumo | null;
  empresaId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Atualiza o contador de adesões da lista de planos. */
  onMudou: () => void;
}

function formatCurrency(v: number | null) {
  return v === null || v === undefined
    ? '—'
    : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

function formatData(d: string | null) {
  if (!d) return '—';
  const [ano, mes, dia] = d.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

/**
 * Quem recebe o plano (`beneficios_colaboradores`). A tabela já guardava as
 * adesões e a lista de planos só mostrava a contagem: não havia tela para ver,
 * incluir ou encerrar uma adesão.
 *
 * A policy "Empresa vê benefícios dos colaboradores" é FOR ALL e exige que o
 * colaborador pertença a uma empresa do usuário, então insert/update/delete
 * passam pelo RLS sem função nova.
 */
export function AdesoesBeneficioDialog({
  beneficio,
  empresaId,
  open,
  onOpenChange,
  onMudou,
}: AdesoesBeneficioDialogProps) {
  const qc = useQueryClient();
  const beneficioId = beneficio?.id;
  const [novoColaborador, setNovoColaborador] = useState('');
  const [inicio, setInicio] = useState('');
  const [valor, setValor] = useState('');
  /** Adesão escolhida para encerrar: o diálogo só abre com clique explícito. */
  const [adesaoParaEncerrar, setAdesaoParaEncerrar] = useState<AdesaoRow | null>(null);

  const { data: adesoes = [], isLoading } = useQuery({
    queryKey: ['beneficio-adesoes', beneficioId],
    enabled: !!beneficioId && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('beneficios_colaboradores')
        .select(
          'id, colaborador_id, data_inicio, data_fim, valor_customizado, ativo, colaborador:colaboradores(nome_completo)'
        )
        .eq('beneficio_id', beneficioId!)
        .order('data_inicio', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as AdesaoRow[];
    },
  });

  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', 'adesoes-beneficio', empresaId],
    enabled: !!empresaId && open,
    queryFn: () => colaboradorService.list(empresaId!),
  });

  // Quem já tem adesão ativa não aparece no seletor: a tabela não tem UNIQUE
  // (beneficio, colaborador), logo o banco aceitaria duplicar o mesmo plano.
  const disponiveis = useMemo(() => {
    const comAdesao = new Set(adesoes.filter((a) => a.ativo !== false).map((a) => a.colaborador_id));
    return (colaboradores as { id: string; nome_completo?: string | null }[]).filter((c) => !comAdesao.has(c.id));
  }, [adesoes, colaboradores]);

  const limpar = () => {
    setNovoColaborador('');
    setInicio('');
    setValor('');
  };

  const atualizarTudo = () => {
    qc.invalidateQueries({ queryKey: ['beneficio-adesoes', beneficioId] });
    onMudou();
  };

  const incluir = useMutation({
    mutationFn: async () => {
      if (!beneficioId) throw new Error('Nenhum benefício selecionado.');
      const { error } = await supabase.from('beneficios_colaboradores').insert(
        validateTablePayload(
          'beneficios_colaboradores',
          {
            beneficio_id: beneficioId,
            colaborador_id: novoColaborador,
            data_inicio: inicio,
            valor_customizado: valor === '' ? null : Number(valor),
            ativo: true,
          },
          'AdesoesBeneficioDialog:incluir'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      limpar();
      atualizarTudo();
      toast.success('Colaborador incluído no plano.');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao incluir a adesão.')),
  });

  const encerrar = useMutation({
    mutationFn: async (adesao: AdesaoRow) => {
      const hoje = todayLocalISO();
      // `.select('id')` revela o no-op: sem isto um bloqueio de RLS voltaria
      // como sucesso silencioso e a linha continuaria ativa.
      const { data, error } = await supabase
        .from('beneficios_colaboradores')
        .update({ ativo: false, data_fim: adesao.data_fim ?? hoje })
        .eq('id', adesao.id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Nada foi alterado: sem permissão de escrita nesta adesão.');
    },
    onSuccess: () => {
      atualizarTudo();
      toast.success('Adesão encerrada.');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao encerrar a adesão.')),
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('beneficios_colaboradores').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Nada foi apagado: sem permissão de escrita nesta adesão.');
    },
    onSuccess: () => {
      atualizarTudo();
      toast.success('Adesão apagada.');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao apagar a adesão.')),
  });

  const podeIncluir = !!novoColaborador && inicio !== '' && !incluir.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(aberto) => {
        if (!aberto) limpar();
        onOpenChange(aberto);
      }}
    >
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Adesões — {beneficio?.nome ?? ''}</DialogTitle>
          <DialogDescription className="font-body">
            Quem recebe este plano. Valor do plano: {formatCurrency(beneficio?.valor ?? null)} — a adesão pode ter valor
            próprio.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="adesao-colaborador" className="font-body text-xs">
              Colaborador
            </Label>
            <Select value={novoColaborador} onValueChange={setNovoColaborador}>
              <SelectTrigger id="adesao-colaborador" className="rounded-xl font-body">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {disponiveis.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome_completo || c.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adesao-inicio" className="font-body text-xs">
              Início
            </Label>
            <Input
              id="adesao-inicio"
              type="date"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className="rounded-xl font-body"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adesao-valor" className="font-body text-xs">
              Valor (R$)
            </Label>
            <Input
              id="adesao-valor"
              type="number"
              min="0"
              step="0.01"
              placeholder="do plano"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="rounded-xl font-body w-28"
            />
          </div>
          <Button
            className="rounded-xl font-body gap-1.5"
            data-testid="adesao-incluir"
            disabled={!podeIncluir}
            onClick={() => incluir.mutate()}
          >
            {incluir.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Incluir
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : !adesoes.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground font-body">
            Nenhum colaborador neste plano ainda.
          </p>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-display">Colaborador</TableHead>
                  <TableHead className="font-display">Início</TableHead>
                  <TableHead className="font-display">Fim</TableHead>
                  <TableHead className="font-display text-right">Valor</TableHead>
                  <TableHead className="font-display">Status</TableHead>
                  <TableHead className="w-24 font-display text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adesoes.map((a) => {
                  const nome = a.colaborador?.nome_completo || a.colaborador_id;
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="font-body font-medium">{nome}</TableCell>
                      <TableCell className="font-body text-xs">{formatData(a.data_inicio)}</TableCell>
                      <TableCell className="font-body text-xs">{formatData(a.data_fim)}</TableCell>
                      <TableCell className="font-body text-xs text-right">
                        {formatCurrency(a.valor_customizado)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            a.ativo !== false
                              ? 'bg-success/15 text-success border-0 text-[10px] rounded-full'
                              : 'bg-muted text-muted-foreground border-0 text-[10px] rounded-full'
                          }
                        >
                          {a.ativo !== false ? 'Ativa' : 'Encerrada'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {a.ativo !== false && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="rounded-xl font-body h-8 text-xs"
                              aria-label={`Encerrar adesão de ${nome}`}
                              onClick={() => setAdesaoParaEncerrar(a)}
                            >
                              Encerrar
                            </Button>
                          )}
                          <ConfirmDialog
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-xl"
                                aria-label={`Apagar adesão de ${nome}`}
                              >
                                <Trash2 className="h-4 w-4 text-muted-foreground" />
                              </Button>
                            }
                            titulo={`Apagar a adesão de ${nome}?`}
                            descricao="O histórico desta adesão é perdido. Para manter o registro, use Encerrar."
                            pendente={remover.isPending}
                            onConfirm={() => remover.mutate(a.id)}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>

      <ConfirmDialog
        abertoExterno={!!adesaoParaEncerrar}
        onAbertoExternoChange={(aberto) => {
          if (!aberto) setAdesaoParaEncerrar(null);
        }}
        titulo={`Encerrar a adesão de ${adesaoParaEncerrar?.colaborador?.nome_completo ?? adesaoParaEncerrar?.colaborador_id ?? ''}?`}
        descricao={
          adesaoParaEncerrar?.data_fim
            ? `O histórico fica guardado, com ${formatData(adesaoParaEncerrar.data_fim)} como fim.`
            : 'O histórico fica guardado, com a data de hoje como fim.'
        }
        textoConfirmar="Encerrar"
        pendente={!!adesaoParaEncerrar && encerrar.isPending}
        onConfirm={async () => {
          if (!adesaoParaEncerrar) return;
          try {
            await encerrar.mutateAsync(adesaoParaEncerrar);
          } catch {
            /* toast no onError da mutation */
          } finally {
            setAdesaoParaEncerrar(null);
          }
        }}
      />
    </Dialog>
  );
}
