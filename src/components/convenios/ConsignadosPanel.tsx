import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Banknote, Plus, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import {
  MARGEM_CONSIGNAVEL_PCT,
  ROTULO_STATUS,
  alterarStatusConsignado,
  listarColaboradoresParaConsignado,
  listarConsignados,
  listarConveniosAtivos,
  margemComprometida,
  margemMaxima,
  progressoParcelas,
  registrarParcelaPaga,
  type ConsignadoComColaborador,
  type StatusConsignado,
} from '@/services/consignadoService';
import { formatCurrency, formatDate } from '@/utils/format';
import { parseMoedaBR } from '@/utils/format';
import { safeErrorMessage } from '@/utils/safeError';

const VARIANTE_STATUS: Record<StatusConsignado, 'success' | 'secondary' | 'warning' | 'destructive'> = {
  ativo: 'success',
  quitado: 'secondary',
  suspenso: 'warning',
  cancelado: 'destructive',
};

const SEM_CONVENIO = '__sem_convenio__';

const formVazio = {
  colaboradorId: '',
  convenioId: SEM_CONVENIO,
  instituicao: '',
  valor: '',
  taxa: '',
  prazo: '',
  observacoes: '',
};

interface ConsignadosPanelProps {
  empresaId: string;
  /** RH ou admin: sem isso a tela é só leitura (a policy da tabela já barraria a escrita). */
  podeGerir: boolean;
}

export function ConsignadosPanel({ empresaId, podeGerir }: ConsignadosPanelProps) {
  const qc = useQueryClient();
  const [aberto, setAberto] = useState(false);
  /** Consignado escolhido para cancelar: o diálogo só abre com clique explícito. */
  const [consignadoParaCancelar, setConsignadoParaCancelar] = useState<ConsignadoComColaborador | null>(null);
  const [form, setForm] = useState(formVazio);

  const consignados = useQuery({
    queryKey: ['consignados', empresaId],
    queryFn: () => listarConsignados(empresaId),
  });

  const colaboradores = useQuery({
    queryKey: ['consignados-colaboradores', empresaId],
    queryFn: () => listarColaboradoresParaConsignado(empresaId),
    enabled: aberto,
  });

  const convenios = useQuery({
    queryKey: ['consignados-convenios', empresaId],
    queryFn: () => listarConveniosAtivos(empresaId),
    enabled: aberto,
  });

  const colaboradorEscolhido = colaboradores.data?.find((c) => c.id === form.colaboradorId);
  const margem = useMemo(() => {
    if (!colaboradorEscolhido) return null;
    const maxima = margemMaxima(colaboradorEscolhido.salario_base);
    const comprometida = margemComprometida(consignados.data ?? [], colaboradorEscolhido.id);
    return { maxima, comprometida, livre: Math.max(maxima - comprometida, 0) };
  }, [colaboradorEscolhido, consignados.data]);

  const fechar = (v: boolean) => {
    setAberto(v);
    if (!v) setForm(formVazio);
  };

  // Chave estável enquanto o formulário não muda: dois cliques em "Contratar"
  // mandam a MESMA chave e a edge reapresenta a resposta em vez de contratar
  // um segundo empréstimo. Mudar qualquer campo gera uma intenção nova — e,
  // portanto, uma chave nova — então o usuário nunca fica preso.
  const { key: chaveIdem, reset: resetIdem } = useIdempotencyKey();

  // Uma única derivação da intenção, usada no envio e no reset. Duas
  // derivações separadas podiam divergir e o reset deixaria de liberar a chave.
  const intentoContratacao = useMemo(
    () =>
      [
        'consignado',
        empresaId,
        form.colaboradorId,
        Math.round(parseMoedaBR(form.valor) * 100),
        form.taxa,
        form.prazo,
      ].join(':'),
    [empresaId, form.colaboradorId, form.valor, form.taxa, form.prazo]
  );

  const contratar = useMutation({
    mutationFn: async () => {
      const valor = parseMoedaBR(form.valor);
      const taxa = Number(form.taxa.replace(',', '.'));
      const prazo = Number(form.prazo);
      if (!form.colaboradorId) throw new Error('Escolha o colaborador.');
      if (!form.instituicao.trim()) throw new Error('Informe a instituição financeira.');
      if (!Number.isFinite(valor) || valor <= 0) throw new Error('Informe o valor emprestado.');
      if (!Number.isFinite(taxa) || taxa < 0 || taxa > 15) throw new Error('A taxa mensal deve ficar entre 0% e 15%.');
      if (!Number.isInteger(prazo) || prazo < 1 || prazo > 84) throw new Error('O prazo deve ser de 1 a 84 meses.');

      return edgeFunctionsService.contratarConsignado({
        empresaId,
        colaboradorId: form.colaboradorId,
        convenioId: form.convenioId === SEM_CONVENIO ? null : form.convenioId,
        instituicaoFinanceira: form.instituicao.trim(),
        // O servidor trabalha em centavos inteiros; o arredondamento aqui é só
        // a conversão do que foi digitado, nunca o cálculo da parcela.
        valorPrincipalCentavos: Math.round(valor * 100),
        taxaJurosMensal: taxa,
        prazoMeses: prazo,
        observacoes: form.observacoes.trim() || undefined,
        idempotencyKey: chaveIdem(intentoContratacao),
      });
    },
    onSuccess: (r) => {
      toast.success(`Consignado registrado — parcela de ${formatCurrency(r.parcela_centavos / 100)}`);
      // Libera a intenção: um segundo empréstimo igual, depois, é legítimo e
      // precisa de chave nova (o registro de idempotência vive 24h).
      resetIdem(intentoContratacao);
      fechar(false);
      qc.invalidateQueries({ queryKey: ['consignados', empresaId] });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Não foi possível registrar o empréstimo')),
  });

  const pagarParcela = useMutation({
    mutationFn: (c: ConsignadoComColaborador) => registrarParcelaPaga(c),
    onSuccess: () => {
      toast.success('Parcela registrada.');
      qc.invalidateQueries({ queryKey: ['consignados', empresaId] });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Não foi possível registrar a parcela')),
  });

  const mudarStatus = useMutation({
    mutationFn: (p: { id: string; status: StatusConsignado }) => alterarStatusConsignado(p.id, p.status),
    onSuccess: () => {
      toast.success('Situação atualizada.');
      qc.invalidateQueries({ queryKey: ['consignados', empresaId] });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Não foi possível atualizar a situação')),
  });

  if (consignados.isError) {
    return (
      <EstadoErroConsulta
        data-testid="erro-consignados"
        variante="compacto"
        titulo="Não foi possível carregar os empréstimos consignados"
        descricao="Sem os contratos não é possível dizer quanta margem está comprometida."
        onTentarNovamente={() => consignados.refetch()}
      />
    );
  }

  const lista = consignados.data ?? [];
  const totalAtivos = lista.filter((c) => c.status === 'ativo');
  const parcelaMensal = totalAtivos.reduce((acc, c) => acc + Number(c.valor_parcela ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-muted-foreground">
          {totalAtivos.length} ativo(s) · {formatCurrency(parcelaMensal)} em parcelas por mês · margem de{' '}
          {MARGEM_CONSIGNAVEL_PCT}% conferida pelo servidor
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            data-testid="recarregar-consignados"
            onClick={() => consignados.refetch()}
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Atualizar
          </Button>
          {podeGerir && (
            <Dialog open={aberto} onOpenChange={fechar}>
              <DialogTrigger asChild>
                <Button size="sm" data-testid="novo-consignado">
                  <Plus className="mr-2 h-4 w-4" /> Novo consignado
                </Button>
              </DialogTrigger>
              <DialogContent size="md">
                <DialogHeader>
                  <DialogTitle>Contratar consignado</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="consignado-colaborador">Colaborador</Label>
                    <Select
                      value={form.colaboradorId}
                      onValueChange={(v) => setForm((f) => ({ ...f, colaboradorId: v }))}
                    >
                      <SelectTrigger id="consignado-colaborador" aria-label="Colaborador">
                        <SelectValue placeholder="Escolha o colaborador" />
                      </SelectTrigger>
                      <SelectContent>
                        {colaboradores.data?.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nome_completo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {colaboradores.isError && (
                      <p className="mt-1 text-xs text-destructive" data-testid="erro-colaboradores-consignado">
                        A lista de colaboradores não carregou.
                      </p>
                    )}
                  </div>

                  {margem && (
                    <p className="rounded-md bg-muted p-2 text-xs" data-testid="margem-consignado">
                      Margem de {MARGEM_CONSIGNAVEL_PCT}%: {formatCurrency(margem.maxima)} · comprometida{' '}
                      {formatCurrency(margem.comprometida)} · livre {formatCurrency(margem.livre)}
                    </p>
                  )}

                  <div>
                    <Label htmlFor="consignado-convenio">Convênio (opcional)</Label>
                    <Select value={form.convenioId} onValueChange={(v) => setForm((f) => ({ ...f, convenioId: v }))}>
                      <SelectTrigger id="consignado-convenio" aria-label="Convênio">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={SEM_CONVENIO}>Sem convênio</SelectItem>
                        {convenios.data?.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="consignado-instituicao">Instituição financeira</Label>
                    <Input
                      id="consignado-instituicao"
                      value={form.instituicao}
                      onChange={(e) => setForm((f) => ({ ...f, instituicao: e.target.value }))}
                      placeholder="Banco X"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label htmlFor="consignado-valor">Valor (R$)</Label>
                      <Input
                        id="consignado-valor"
                        value={form.valor}
                        onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))}
                        placeholder="5.000,00"
                      />
                    </div>
                    <div>
                      <Label htmlFor="consignado-taxa">Taxa % / mês</Label>
                      <Input
                        id="consignado-taxa"
                        value={form.taxa}
                        onChange={(e) => setForm((f) => ({ ...f, taxa: e.target.value }))}
                        placeholder="1,8"
                      />
                    </div>
                    <div>
                      <Label htmlFor="consignado-prazo">Prazo (meses)</Label>
                      <Input
                        id="consignado-prazo"
                        value={form.prazo}
                        onChange={(e) => setForm((f) => ({ ...f, prazo: e.target.value }))}
                        placeholder="24"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="consignado-observacoes">Observações</Label>
                    <Textarea
                      id="consignado-observacoes"
                      value={form.observacoes}
                      onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))}
                      rows={2}
                    />
                  </div>

                  <p className="text-xs text-muted-foreground">
                    A parcela e o valor total são calculados pelo servidor (Tabela Price em centavos). Contratação acima
                    da margem de {MARGEM_CONSIGNAVEL_PCT}% do salário é recusada.
                  </p>

                  <Button
                    className="w-full"
                    data-testid="confirmar-consignado"
                    disabled={contratar.isPending}
                    onClick={() => contratar.mutate()}
                  >
                    {contratar.isPending ? 'Registrando…' : 'Contratar'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {consignados.isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : lista.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <Banknote className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Nenhum empréstimo consignado registrado nesta empresa.</p>
          </CardContent>
        </Card>
      ) : (
        <Table data-testid="tabela-consignados">
          <TableHeader>
            <TableRow>
              <TableHead>Colaborador</TableHead>
              <TableHead>Instituição</TableHead>
              <TableHead>Parcela</TableHead>
              <TableHead>Parcelas</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Início</TableHead>
              <TableHead>Situação</TableHead>
              {podeGerir && <TableHead className="text-right">Ações</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lista.map((c) => {
              const status = (c.status ?? 'ativo') as StatusConsignado;
              return (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.colaborador_nome}</TableCell>
                  <TableCell>{c.instituicao_financeira ?? '—'}</TableCell>
                  <TableCell>{formatCurrency(c.valor_parcela)}</TableCell>
                  <TableCell data-testid={`parcelas-${c.id}`}>
                    {c.parcelas_pagas ?? 0}/{c.numero_parcelas} ({progressoParcelas(c)}%)
                  </TableCell>
                  <TableCell>{formatCurrency(c.valor_total)}</TableCell>
                  <TableCell>{formatDate(c.data_inicio)}</TableCell>
                  <TableCell>
                    <Badge variant={VARIANTE_STATUS[status]}>{ROTULO_STATUS[status]}</Badge>
                  </TableCell>
                  {podeGerir && (
                    <TableCell className="space-x-2 text-right">
                      {status === 'ativo' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid={`pagar-${c.id}`}
                            disabled={pagarParcela.isPending}
                            onClick={() => pagarParcela.mutate(c)}
                          >
                            Registrar parcela
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid={`suspender-${c.id}`}
                            onClick={() => mudarStatus.mutate({ id: c.id, status: 'suspenso' })}
                            disabled={mudarStatus.isPending && mudarStatus.variables?.id === c.id}
                          >
                            Suspender
                          </Button>
                        </>
                      )}
                      {status === 'suspenso' && (
                        <Button
                          variant="outline"
                          size="sm"
                          data-testid={`reativar-${c.id}`}
                          onClick={() => mudarStatus.mutate({ id: c.id, status: 'ativo' })}
                          disabled={mudarStatus.isPending && mudarStatus.variables?.id === c.id}
                        >
                          Reativar
                        </Button>
                      )}
                      {(status === 'ativo' || status === 'suspenso') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          data-testid={`cancelar-${c.id}`}
                          onClick={() => setConsignadoParaCancelar(c)}
                          disabled={mudarStatus.isPending && mudarStatus.variables?.id === c.id}
                        >
                          Cancelar
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <ConfirmDialog
        abertoExterno={!!consignadoParaCancelar}
        onAbertoExternoChange={(aberto) => {
          if (!aberto) setConsignadoParaCancelar(null);
        }}
        titulo={`Cancelar o consignado de ${consignadoParaCancelar?.colaborador_nome ?? ''}?`}
        descricao="Não é possível reativar por esta tela."
        textoConfirmar="Cancelar consignado"
        textoCancelar="Voltar"
        pendente={!!consignadoParaCancelar && mudarStatus.isPending}
        onConfirm={async () => {
          if (!consignadoParaCancelar) return;
          try {
            await mudarStatus.mutateAsync({ id: consignadoParaCancelar.id, status: 'cancelado' });
          } catch {
            /* toast no onError da mutation */
          } finally {
            setConsignadoParaCancelar(null);
          }
        }}
      />
    </div>
  );
}
