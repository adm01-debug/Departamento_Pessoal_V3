import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { validateTablePayload } from '@/schemas/validate';

export interface ClinicaResumo {
  id: string;
  razao_social: string;
}

interface Servico {
  id: string;
  tipo_exame: string;
  preco: number | null;
  prazo_resultado_dias: number | null;
  ativo: boolean;
}

interface Horario {
  id: string;
  dia_semana: number;
  hora_abertura: string;
  hora_fechamento: string;
  intervalo_slot_min: number;
  capacidade_por_slot: number;
  ativo: boolean;
}

interface ClinicaServicosHorariosDialogProps {
  clinica: ClinicaResumo | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** 0 = domingo, como o CHECK (dia_semana BETWEEN 0 AND 6) da tabela. */
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const SERVICO_VAZIO = { tipo_exame: '', preco: '', prazo: '' };
const HORARIO_VAZIO = { dia: '1', abertura: '', fechamento: '', intervalo: '30', capacidade: '1' };

function formatPreco(v: number | null) {
  if (v == null) return '—';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

/** `07:00:00` do Postgres → `07:00` na tela. */
function hhmm(hora: string) {
  return hora.slice(0, 5);
}

/**
 * Serviços (`clinicas_partners_servicos`) e horários de atendimento
 * (`clinicas_partners_horarios`) de uma clínica credenciada. As duas tabelas
 * existem com RLS pela empresa da clínica desde a migration
 * 20260717185207 e não tinham nenhuma tela: o preço do exame, o prazo do
 * resultado e a agenda da clínica só existiam no banco.
 *
 * A escrita exige papel admin/rh no WITH CHECK da policy, então toda alteração
 * confere as linhas efetivamente afetadas antes de dizer que deu certo.
 */
export function ClinicaServicosHorariosDialog({ clinica, open, onOpenChange }: ClinicaServicosHorariosDialogProps) {
  const qc = useQueryClient();
  const clinicaId = clinica?.id;
  const [novoServico, setNovoServico] = useState(SERVICO_VAZIO);
  const [novoHorario, setNovoHorario] = useState(HORARIO_VAZIO);

  const { data: servicos = [], isLoading: carregandoServicos } = useQuery({
    queryKey: ['clinica-servicos', clinicaId],
    enabled: !!clinicaId && open,
    queryFn: async (): Promise<Servico[]> => {
      const { data, error } = await supabase
        .from('clinicas_partners_servicos')
        .select('id,tipo_exame,preco,prazo_resultado_dias,ativo')
        .eq('clinica_id', clinicaId!)
        .order('tipo_exame', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Servico[];
    },
  });

  const { data: horarios = [], isLoading: carregandoHorarios } = useQuery({
    queryKey: ['clinica-horarios', clinicaId],
    enabled: !!clinicaId && open,
    queryFn: async (): Promise<Horario[]> => {
      const { data, error } = await supabase
        .from('clinicas_partners_horarios')
        .select('id,dia_semana,hora_abertura,hora_fechamento,intervalo_slot_min,capacidade_por_slot,ativo')
        .eq('clinica_id', clinicaId!)
        .order('dia_semana', { ascending: true })
        .order('hora_abertura', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Horario[];
    },
  });

  const invalidarServicos = () => qc.invalidateQueries({ queryKey: ['clinica-servicos', clinicaId] });
  const invalidarHorarios = () => qc.invalidateQueries({ queryKey: ['clinica-horarios', clinicaId] });

  const criarServico = useMutation({
    mutationFn: async () => {
      if (!clinicaId) throw new Error('Nenhuma clínica selecionada.');
      const { error } = await supabase.from('clinicas_partners_servicos').insert(
        validateTablePayload(
          'clinicas_partners_servicos',
          {
            clinica_id: clinicaId,
            tipo_exame: novoServico.tipo_exame.trim(),
            preco: novoServico.preco === '' ? null : Number(novoServico.preco),
            prazo_resultado_dias: novoServico.prazo === '' ? null : Number(novoServico.prazo),
            ativo: true,
          },
          'ClinicaServicosHorariosDialog:servicos'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      setNovoServico(SERVICO_VAZIO);
      invalidarServicos();
      toast.success('Serviço adicionado');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao adicionar serviço.')),
  });

  const alternarServico = useMutation({
    mutationFn: async (servico: Servico) => {
      // `.select('id')` revela o no-op: a policy só aceita escrita de admin/rh,
      // e sem isso um bloqueio de RLS voltaria como sucesso silencioso.
      const { data, error } = await supabase
        .from('clinicas_partners_servicos')
        .update({ ativo: !servico.ativo })
        .eq('id', servico.id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Nada foi alterado: sem permissão de escrita nos serviços desta clínica.');
      }
    },
    onSuccess: () => {
      invalidarServicos();
      toast.success('Serviço atualizado');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao atualizar serviço.')),
  });

  const excluirServico = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('clinicas_partners_servicos').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Nada foi removido: sem permissão de escrita nos serviços desta clínica.');
      }
    },
    onSuccess: () => {
      invalidarServicos();
      toast.success('Serviço removido');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao remover serviço.')),
  });

  const criarHorario = useMutation({
    mutationFn: async () => {
      if (!clinicaId) throw new Error('Nenhuma clínica selecionada.');
      const { error } = await supabase.from('clinicas_partners_horarios').insert(
        validateTablePayload(
          'clinicas_partners_horarios',
          {
            clinica_id: clinicaId,
            dia_semana: Number(novoHorario.dia),
            hora_abertura: novoHorario.abertura,
            hora_fechamento: novoHorario.fechamento,
            intervalo_slot_min: Number(novoHorario.intervalo),
            capacidade_por_slot: Number(novoHorario.capacidade),
            ativo: true,
          },
          'ClinicaServicosHorariosDialog:horarios'
        )
      );
      // A tabela tem UNIQUE (clinica_id, dia_semana, hora_abertura): sem esta
      // tradução o RH recebe o texto cru do Postgres.
      if ((error as { code?: string } | null)?.code === '23505') {
        throw new Error('Já existe uma faixa deste dia começando nesse horário.');
      }
      if (error) throw error;
    },
    onSuccess: () => {
      setNovoHorario(HORARIO_VAZIO);
      invalidarHorarios();
      toast.success('Horário adicionado');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao adicionar horário.')),
  });

  const alternarHorario = useMutation({
    mutationFn: async (horario: Horario) => {
      const { data, error } = await supabase
        .from('clinicas_partners_horarios')
        .update({ ativo: !horario.ativo })
        .eq('id', horario.id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Nada foi alterado: sem permissão de escrita nos horários desta clínica.');
      }
    },
    onSuccess: () => {
      invalidarHorarios();
      toast.success('Horário atualizado');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao atualizar horário.')),
  });

  const excluirHorario = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('clinicas_partners_horarios').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Nada foi removido: sem permissão de escrita nos horários desta clínica.');
      }
    },
    onSuccess: () => {
      invalidarHorarios();
      toast.success('Horário removido');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao remover horário.')),
  });

  const servicoValido = novoServico.tipo_exame.trim().length > 0;
  // O CHECK da tabela exige fechamento > abertura; barrar aqui evita a ida ao
  // banco só para receber uma violação de constraint.
  const horarioValido =
    novoHorario.abertura !== '' && novoHorario.fechamento !== '' && novoHorario.fechamento > novoHorario.abertura;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Serviços e horários{clinica ? ` — ${clinica.razao_social}` : ''}</DialogTitle>
          <DialogDescription>
            Exames que a clínica realiza, com preço e prazo de resultado, e a agenda de atendimento por dia da semana.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="servicos">
          <TabsList className="mb-4">
            <TabsTrigger value="servicos">Serviços</TabsTrigger>
            <TabsTrigger value="horarios">Horários</TabsTrigger>
          </TabsList>

          <TabsContent value="servicos" className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-[1fr_120px_120px_auto] items-end">
              <div className="space-y-1">
                <Label htmlFor="servico-tipo">Tipo de exame</Label>
                <Input
                  id="servico-tipo"
                  value={novoServico.tipo_exame}
                  onChange={(e) => setNovoServico({ ...novoServico, tipo_exame: e.target.value })}
                  placeholder="Admissional"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="servico-preco">Preço (R$)</Label>
                <Input
                  id="servico-preco"
                  type="number"
                  step="0.01"
                  min="0"
                  value={novoServico.preco}
                  onChange={(e) => setNovoServico({ ...novoServico, preco: e.target.value })}
                  placeholder="0,00"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="servico-prazo">Prazo (dias)</Label>
                <Input
                  id="servico-prazo"
                  type="number"
                  min="0"
                  value={novoServico.prazo}
                  onChange={(e) => setNovoServico({ ...novoServico, prazo: e.target.value })}
                  placeholder="3"
                />
              </div>
              <Button
                onClick={() => criarServico.mutate()}
                disabled={!servicoValido || criarServico.isPending || !clinicaId}
              >
                <Plus className="mr-2 h-4 w-4" />
                Adicionar
              </Button>
            </div>

            {carregandoServicos ? (
              <p className="text-muted-foreground text-center py-6">Carregando serviços...</p>
            ) : servicos.length === 0 ? (
              <p className="text-muted-foreground text-center py-6">Nenhum serviço cadastrado para esta clínica</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Exame</TableHead>
                    <TableHead>Preço</TableHead>
                    <TableHead>Prazo</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead className="w-28 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {servicos.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.tipo_exame}</TableCell>
                      <TableCell>{formatPreco(s.preco)}</TableCell>
                      <TableCell>{s.prazo_resultado_dias != null ? `${s.prazo_resultado_dias} dia(s)` : '—'}</TableCell>
                      <TableCell>
                        <Badge variant={s.ativo ? 'default' : 'secondary'}>{s.ativo ? 'ativo' : 'inativo'}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => alternarServico.mutate(s)}
                          disabled={alternarServico.isPending}
                        >
                          {s.ativo ? 'Inativar' : 'Reativar'}
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button size="icon" variant="ghost" aria-label={`Remover serviço ${s.tipo_exame}`}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          }
                          titulo={`Remover ${s.tipo_exame}?`}
                          descricao="O exame sai da lista desta clínica. O RH pode restaurar em Registros excluídos."
                          textoConfirmar="Remover"
                          onConfirm={() => excluirServico.mutate(s.id)}
                          pendente={excluirServico.isPending}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="horarios" className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-[1fr_110px_110px_90px_90px_auto] items-end">
              <div className="space-y-1">
                <Label htmlFor="horario-dia">Dia</Label>
                <Select value={novoHorario.dia} onValueChange={(v) => setNovoHorario({ ...novoHorario, dia: v })}>
                  <SelectTrigger id="horario-dia">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIAS.map((dia, i) => (
                      <SelectItem key={dia} value={String(i)}>
                        {dia}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="horario-abertura">Abre</Label>
                <Input
                  id="horario-abertura"
                  type="time"
                  value={novoHorario.abertura}
                  onChange={(e) => setNovoHorario({ ...novoHorario, abertura: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="horario-fechamento">Fecha</Label>
                <Input
                  id="horario-fechamento"
                  type="time"
                  value={novoHorario.fechamento}
                  onChange={(e) => setNovoHorario({ ...novoHorario, fechamento: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="horario-intervalo">Slot (min)</Label>
                <Input
                  id="horario-intervalo"
                  type="number"
                  min="1"
                  value={novoHorario.intervalo}
                  onChange={(e) => setNovoHorario({ ...novoHorario, intervalo: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="horario-capacidade">Vagas/slot</Label>
                <Input
                  id="horario-capacidade"
                  type="number"
                  min="1"
                  value={novoHorario.capacidade}
                  onChange={(e) => setNovoHorario({ ...novoHorario, capacidade: e.target.value })}
                />
              </div>
              <Button
                onClick={() => criarHorario.mutate()}
                disabled={!horarioValido || criarHorario.isPending || !clinicaId}
              >
                <Plus className="mr-2 h-4 w-4" />
                Adicionar
              </Button>
            </div>
            {novoHorario.abertura !== '' && novoHorario.fechamento !== '' && !horarioValido && (
              <p className="text-sm text-destructive">O fechamento tem de ser depois da abertura.</p>
            )}

            {carregandoHorarios ? (
              <p className="text-muted-foreground text-center py-6">Carregando horários...</p>
            ) : horarios.length === 0 ? (
              <p className="text-muted-foreground text-center py-6">
                Nenhum horário de atendimento cadastrado para esta clínica
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dia</TableHead>
                    <TableHead>Atendimento</TableHead>
                    <TableHead>Slot</TableHead>
                    <TableHead>Vagas/slot</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead className="w-28 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {horarios.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="font-medium">{DIAS[h.dia_semana] ?? h.dia_semana}</TableCell>
                      <TableCell>
                        {hhmm(h.hora_abertura)} às {hhmm(h.hora_fechamento)}
                      </TableCell>
                      <TableCell>{h.intervalo_slot_min} min</TableCell>
                      <TableCell>{h.capacidade_por_slot}</TableCell>
                      <TableCell>
                        <Badge variant={h.ativo ? 'default' : 'secondary'}>{h.ativo ? 'ativo' : 'inativo'}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => alternarHorario.mutate(h)}
                          disabled={alternarHorario.isPending}
                        >
                          {h.ativo ? 'Inativar' : 'Reativar'}
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Remover horário de ${DIAS[h.dia_semana] ?? h.dia_semana}`}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          }
                          titulo={`Remover o horário de ${DIAS[h.dia_semana] ?? h.dia_semana}?`}
                          descricao="A faixa sai da agenda desta clínica. O RH pode restaurar em Registros excluídos."
                          textoConfirmar="Remover"
                          onConfirm={() => excluirHorario.mutate(h.id)}
                          pendente={excluirHorario.isPending}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
