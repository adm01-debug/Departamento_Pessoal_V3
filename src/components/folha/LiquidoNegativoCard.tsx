import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { liquidoNegativoService, type LiquidoNegativo } from '@/services/folha/liquidoNegativoService';
import { formatCurrency } from '@/utils/format';
import { safeErrorMessage } from '@/utils/safeError';

function Pessoa({ folhaId, pessoa }: { folhaId: string; pessoa: LiquidoNegativo }) {
  const id = useId();
  const qc = useQueryClient();
  const [texto, setTexto] = useState('');
  const registrar = useMutation({
    mutationFn: () => liquidoNegativoService.registrar(folhaId, pessoa.colaborador_id, texto.trim()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['folha-liquido-negativo', folhaId] });
      toast.success('Decisão registrada.');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao registrar a decisão.')),
  });

  return (
    <li className="space-y-2 rounded-lg border border-border p-3">
      <p>
        <span className="font-medium">{pessoa.nome}</span>: {formatCurrency(Number(pessoa.valor_liquido))}
      </p>
      <p className="text-xs">
        {pessoa.causas.length > 0
          ? `Descontos: ${pessoa.causas.map((c) => `${c.descricao} ${formatCurrency(Number(c.valor))}`).join('; ')}`
          : 'Nenhum desconto além de INSS e IRRF: confira o cálculo desta pessoa.'}
      </p>
      {pessoa.decisao ? (
        <p className="text-xs">
          <span className="font-medium">Decidido:</span> {pessoa.decisao}
        </p>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (texto.trim().length >= 10) registrar.mutate();
          }}
        >
          <Label htmlFor={id} className="text-xs">
            O que foi decidido
          </Label>
          <Textarea id={id} rows={2} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <Button type="submit" size="sm" disabled={texto.trim().length < 10 || registrar.isPending}>
            Registrar decisão
          </Button>
        </form>
      )}
    </li>
  );
}

/**
 * Quem ficou com líquido negativo, quanto e por quais descontos. A folha não fecha
 * sem a decisão do RH; o sistema não escolhe parcelar nem adiar.
 */
export function LiquidoNegativoCard({ folhaId, quantos }: { folhaId?: string; quantos: number }) {
  const { data, isError } = useQuery({
    queryKey: ['folha-liquido-negativo', folhaId],
    queryFn: () => liquidoNegativoService.listar(folhaId!),
    enabled: !!folhaId && quantos > 0,
  });

  if (quantos === 0) return null;
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Líquido negativo nesta folha ({quantos})</AlertTitle>
        <AlertDescription>
          Não foi possível carregar a lista. A folha não fecha enquanto houver alguém nessa situação sem decisão.
        </AlertDescription>
      </Alert>
    );
  }
  if (!data?.length) return null;

  return (
    <Alert>
      <AlertTriangle className="h-4 w-4 text-destructive" />
      <AlertTitle>Líquido negativo nesta folha ({data.length})</AlertTitle>
      <AlertDescription>
        <p className="mb-2">
          Os descontos passaram do que a pessoa tem a receber. Registre o que foi decidido para poder fechar a folha.
          Quem está negativo não vai para o banco, então a soma da remessa fica maior que o total líquido da folha.
        </p>
        <ul className="space-y-2">
          {data.map((p) => (
            <Pessoa key={p.colaborador_id} folhaId={folhaId!} pessoa={p} />
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
