import { useMemo, useState } from 'react';
import { formatDate } from '@/utils/format';
import { useQuery } from '@tanstack/react-query';
import { addDays, format, parseISO } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useColaboradores } from '@/hooks/useColaboradores';
import { useEmpresas } from '@/hooks/useEmpresas';
import { usePeriodosAquisitivos } from '@/hooks/usePeriodosAquisitivos';
import { colaboradorService } from '@/services/colaboradorService';
import { feriasService } from '@/services/feriasService';
import { feriasSchema } from '@/schemas/ferias';
import { calculoFerias, type CalculoFeriasResult } from '@/utils/calculoFerias';
import { formatCurrency } from '@/utils/format';
import { useCalculoFeriasPreview } from '@/hooks/useCalculoFeriasPreview';
import {
  USO_VAZIO,
  avisoAntecedenciaFerias,
  resumirUsoPorPeriodo,
  validarInicioFerias,
  validarSaldoFerias,
} from '@/utils/regrasSolicitacaoFerias';
import { currentCompetenciaLocal } from '@/utils/dateLocal';
import { tabelaPublicada } from '@/utils/folha/folhaProvisoria';
import type { Insertable } from '@/integrations/supabase/database.types';

interface FeriasFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: Insertable<'ferias'>) => Promise<unknown>;
  isSubmitting?: boolean;
}

/** Último dia de gozo: início + (dias - 1). */
function calcularDataFimFerias(dataInicio: string, diasGozo: number): string {
  if (!dataInicio || !Number.isFinite(diasGozo) || diasGozo < 1) return '';
  return format(addDays(parseISO(dataInicio), diasGozo - 1), 'yyyy-MM-dd');
}

export function FeriasForm({ open, onOpenChange, onSubmit, isSubmitting = false }: FeriasFormProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Solicitar férias</DialogTitle>
        </DialogHeader>
        {open && (
          <FeriasFormBody onCancel={() => onOpenChange(false)} onSubmit={onSubmit} isSubmitting={isSubmitting} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FeriasFormBody({
  onCancel,
  onSubmit,
  isSubmitting,
}: {
  onCancel: () => void;
  onSubmit: FeriasFormProps['onSubmit'];
  isSubmitting: boolean;
}) {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  const { colaboradores, setSearch, search, isLoading: loadingColaboradores } = useColaboradores();
  const [colaboradorId, setColaboradorId] = useState('');
  const [periodoIdManual, setPeriodoIdManual] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [diasGozo, setDiasGozo] = useState('30');
  const [diasAbono, setDiasAbono] = useState('0');
  const [observacoes, setObservacoes] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const { periodos, isLoading: loadingPeriodos } = usePeriodosAquisitivos(colaboradorId || undefined);

  const colaboradorQuery = useQuery({
    queryKey: ['colaborador', colaboradorId, empresaId],
    queryFn: () => colaboradorService.buscarPorId(colaboradorId, empresaId!),
    enabled: !!colaboradorId && !!empresaId,
  });

  const usoQuery = useQuery({
    queryKey: ['ferias-uso-colaborador', colaboradorId, empresaId],
    queryFn: () => feriasService.listarUsoPorColaborador(colaboradorId, empresaId!),
    enabled: !!colaboradorId && !!empresaId,
    // Saldo não pode vir de cache: outra solicitação pode ter sido lançada há pouco.
    staleTime: 0,
  });

  // Por período: dias já consumidos (gozo + abono), abono convertido e partes já lançadas.
  const usoPorPeriodo = useMemo(() => resumirUsoPorPeriodo(usoQuery.data ?? []), [usoQuery.data]);
  const saldoDe = (p: { id: string; dias_direito: number }) => p.dias_direito - (usoPorPeriodo.get(p.id)?.usado ?? 0);

  // Só períodos já adquiridos (Art. 134 CLT) ou vencidos; em aquisição, gozados e pagos ficam fora.
  const periodosDisponiveis = periodos.filter(
    (p) => (p.status === 'adquirido' || p.status === 'vencido') && !p.perdeu_direito
  );
  // Padrão: o mais antigo com saldo (lista vem por data_inicio DESC) — prioriza o vencido (risco de dobra).
  const periodoPadraoId = [...periodosDisponiveis].reverse().find((p) => saldoDe(p) > 0)?.id ?? '';
  const periodoId = periodoIdManual || periodoPadraoId;
  const periodo = periodosDisponiveis.find((p) => p.id === periodoId);

  const dias = Number.parseInt(diasGozo, 10);
  const abono = Number.parseInt(diasAbono, 10) || 0;
  const dataFim = calcularDataFimFerias(dataInicio, dias);
  const hoje = format(new Date(), 'yyyy-MM-dd');
  const avisoAntecedencia = avisoAntecedenciaFerias(dataInicio, hoje);

  const ativos = (colaboradores ?? []).filter((c) => c.status !== 'desligado');

  // Estimativa em tempo real com o mesmo motor do envio (`calculoFerias.calcular`)
  // ? o servidor recalcula ao solicitar, então aqui é só leitura para o RH conferir.
  const calculoPreview = useCalculoFeriasPreview({
    salarioBase: Number(colaboradorQuery.data?.salario_base ?? 0),
    diasFerias: Number.isFinite(dias) ? dias : 0,
    diasAbono: abono,
    emDobra: periodo?.em_dobra === true,
  });

  const handleSalvar = async () => {
    setErro(null);
    const base = {
      colaborador_id: colaboradorId,
      periodo_aquisitivo_id: periodoId || undefined,
      data_inicio: dataInicio,
      data_fim: dataFim,
      dias_gozo: Number.isFinite(dias) ? dias : 0,
      dias_abono: abono,
      observacoes: observacoes.trim() || undefined,
    };

    const parsed = feriasSchema.safeParse(base);
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }
    const erroInicio = validarInicioFerias(dataInicio, hoje);
    if (erroInicio) {
      setErro(erroInicio);
      return;
    }
    if (!periodo) {
      setErro('Selecione o período aquisitivo.');
      return;
    }
    if (periodo.perdeu_direito) {
      setErro('O colaborador perdeu o direito a férias neste período aquisitivo.');
      return;
    }
    const salarioBase = Number(colaboradorQuery.data?.salario_base ?? 0);
    if (!(salarioBase > 0)) {
      setErro('Colaborador sem salário base cadastrado. Atualize o cadastro antes de solicitar férias.');
      return;
    }
    // Saldo recalculado com dados frescos do servidor (o banco não confere o saldo do período).
    const fresco = await usoQuery.refetch();
    if (fresco.isError || !fresco.data) {
      setErro('Não foi possível confirmar o saldo atualizado do período. Tente novamente.');
      return;
    }
    const erroSaldo = validarSaldoFerias({
      diasDireito: periodo.dias_direito,
      uso: resumirUsoPorPeriodo(fresco.data).get(periodo.id) ?? USO_VAZIO,
      diasGozo: base.dias_gozo,
      diasAbono: abono,
    });
    if (erroSaldo) {
      setErro(erroSaldo);
      return;
    }

    let calc: CalculoFeriasResult;
    try {
      calc = calculoFerias.calcular({
        salarioBase,
        diasFerias: base.dias_gozo,
        diasAbono: abono,
        emDobra: periodo.em_dobra === true,
        competencia: currentCompetenciaLocal(),
      });
    } catch (e) {
      // Exercício sem tabela oficial de INSS/IRRF: avisa em vez de falhar calado.
      setErro(e instanceof Error ? e.message : 'Não foi possível calcular as férias.');
      return;
    }

    try {
      await onSubmit({
        colaborador_id: colaboradorId,
        periodo_aquisitivo_id: periodo.id,
        periodo_aquisitivo_inicio: periodo.data_inicio,
        periodo_aquisitivo_fim: periodo.data_fim,
        data_inicio: dataInicio,
        data_fim: dataFim,
        dias_gozo: base.dias_gozo,
        dias_abono: abono,
        abono_pecuniario: abono > 0,
        observacoes: base.observacoes ?? null,
        salario_base: salarioBase,
        // Etapa 128: a linha `ferias` guarda o valor efetivamente pago
        // (férias + 1/3, com a dobra do art. 137 quando o período está vencido).
        valor_ferias: calc.feriasPagas,
        valor_terco: calc.tercoPago,
        valor_abono: calc.valorAbono,
        valor_terco_abono: calc.tercoAbono,
        valor_total: calc.bruto,
        descontos_inss: calc.inss,
        descontos_irrf: calc.irrf,
        valor_liquido: calc.liquido,
      });
      onCancel();
    } catch {
      // Toast de erro já exibido pela mutation (useFerias); mantém o formulário aberto.
    }
  };

  return (
    <>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="ferias-busca-colaborador">Colaborador</Label>
          <Input
            id="ferias-busca-colaborador"
            placeholder="Buscar por nome, CPF ou e-mail..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={colaboradorId}
            onValueChange={(id) => {
              setColaboradorId(id);
              setPeriodoIdManual('');
              setErro(null);
            }}
          >
            <SelectTrigger aria-label="Colaborador">
              <SelectValue placeholder={loadingColaboradores ? 'Carregando...' : 'Selecione...'} />
            </SelectTrigger>
            <SelectContent>
              {ativos.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.nome_completo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {colaboradorId && !loadingPeriodos && periodosDisponiveis.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum período aquisitivo adquirido ou vencido para este colaborador. Cadastre-o na aba Períodos
            Aquisitivos.
          </p>
        )}
        {periodosDisponiveis.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="ferias-form-periodo-aquisitivo">Período aquisitivo</Label>
            <Select value={periodoId} onValueChange={setPeriodoIdManual}>
              <SelectTrigger id="ferias-form-periodo-aquisitivo" aria-label="Período aquisitivo">
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {periodosDisponiveis.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {`${formatDate(p.data_inicio)} — ${formatDate(p.data_fim)} (saldo ${Math.max(saldoDe(p), 0)} de ${p.dias_direito} dias, ${p.status})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ferias-data-inicio">Início</Label>
            <Input
              id="ferias-data-inicio"
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ferias-data-fim">Fim</Label>
            <Input id="ferias-data-fim" type="date" value={dataFim} readOnly disabled />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ferias-dias-gozo">Dias de gozo</Label>
            <Input
              id="ferias-dias-gozo"
              type="number"
              min={5}
              max={30}
              value={diasGozo}
              onChange={(e) => setDiasGozo(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ferias-dias-abono">Dias de abono pecuniário</Label>
            <Input
              id="ferias-dias-abono"
              type="number"
              min={0}
              max={10}
              value={diasAbono}
              onChange={(e) => setDiasAbono(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ferias-observacoes">Observações</Label>
          <Textarea
            id="ferias-observacoes"
            rows={2}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
          />
        </div>

        {colaboradorQuery.isError && (
          <p role="alert" className="text-sm text-destructive">
            Falha ao carregar os dados do colaborador.
          </p>
        )}
        {usoQuery.isError && (
          <p role="alert" className="text-sm text-destructive">
            Falha ao carregar as férias já lançadas do colaborador; não é possível calcular o saldo.
          </p>
        )}
        {avisoAntecedencia && (
          <p role="status" className="text-sm text-warning">
            {avisoAntecedencia}
          </p>
        )}
        {erro && (
          <p role="alert" className="text-sm text-destructive">
            {erro}
          </p>
        )}
        {calculoPreview && (
          <div data-testid="preview-ferias" className="rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Estimativa do cálculo
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">Férias</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(calculoPreview.feriasPagas)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">1/3 constitucional</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(calculoPreview.tercoPago)}</dd>
              </div>
              {calculoPreview.valorAbono > 0 && (
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-muted-foreground">Abono pecuniário</dt>
                  <dd className="font-medium tabular-nums">{formatCurrency(calculoPreview.valorAbono)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">INSS</dt>
                <dd className="font-medium tabular-nums">- {formatCurrency(calculoPreview.inss)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">IRRF</dt>
                <dd className="font-medium tabular-nums">- {formatCurrency(calculoPreview.irrf)}</dd>
              </div>
              <div className="col-span-2 mt-1 flex items-baseline justify-between gap-2 border-t border-border pt-1.5">
                <dt className="font-semibold text-foreground">Líquido estimado</dt>
                <dd className="font-display text-sm font-semibold tabular-nums text-primary">
                  {formatCurrency(calculoPreview.liquido)}
                </dd>
              </div>
            </dl>
            {(calculoPreview.tabelasProvisorias?.length ||
              (dataInicio && !tabelaPublicada(dataInicio.slice(0, 7)))) && (
              <p className="mt-1.5 font-medium text-warning">
                PROVISÓRIO: a tabela oficial do mês das férias ainda não saiu. Será preciso recalcular.
              </p>
            )}
            <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
              O valor final é recalculado pelo servidor no momento da solicitação.
            </p>
          </div>
        )}
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button
          onClick={() => void handleSalvar()}
          disabled={
            !colaboradorId ||
            !dataInicio ||
            isSubmitting ||
            colaboradorQuery.isLoading ||
            usoQuery.isLoading ||
            usoQuery.isFetching ||
            usoQuery.isError
          }
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
          {isSubmitting ? 'Enviando...' : 'Solicitar'}
        </Button>
      </DialogFooter>
    </>
  );
}
