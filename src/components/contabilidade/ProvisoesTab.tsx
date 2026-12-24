import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Calculator, RefreshCcw, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';
import { formatCurrency } from '@/utils/format';
import { currentCompetenciaLocal } from '@/utils/dateLocal';
import { safeErrorMessage } from '@/utils/safeError';
import { provisoesService, totalizarProvisoes } from '@/services/folha/provisoesService';

interface ProvisoesTabProps {
  empresaId: string | undefined;
}

/**
 * Provisões mensais de 13º e férias (CPC 25 / CLT).
 *
 * O cálculo já existia em `provisoesService` mas não tinha tela: `provisoes_folha`
 * ficava sempre vazia. Aqui a competência é escolhida, o cálculo é disparado e o
 * resultado persistido é lido de volta do banco — nada é mantido só em memória.
 */
export function ProvisoesTab({ empresaId }: ProvisoesTabProps) {
  const [competencia, setCompetencia] = useState(() => currentCompetenciaLocal());
  const [calculando, setCalculando] = useState(false);
  const queryClient = useQueryClient();

  const provisoesQuery = useQuery({
    queryKey: ['provisoes-folha', empresaId, competencia],
    enabled: !!empresaId && /^\d{4}-\d{2}$/.test(competencia),
    queryFn: () => provisoesService.listarProvisoes(empresaId as string, competencia),
  });

  const linhas = provisoesQuery.data ?? [];
  const totais = totalizarProvisoes(linhas);

  async function calcular() {
    if (!empresaId) return;
    setCalculando(true);
    try {
      await provisoesService.calcularProvisoesMensais(empresaId, competencia);
      await queryClient.invalidateQueries({ queryKey: ['provisoes-folha', empresaId, competencia] });
      toast.success('Provisões calculadas e gravadas.');
    } catch (error) {
      toast.error(safeErrorMessage(error, 'Não foi possível calcular as provisões.'));
    } finally {
      setCalculando(false);
    }
  }

  if (!empresaId) {
    return <EmptyState title="Selecione uma empresa" description="As provisões são calculadas por empresa." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="provisoes-competencia" className="text-sm text-muted-foreground">
            Competência
          </label>
          <Input
            id="provisoes-competencia"
            type="month"
            value={competencia}
            onChange={(e) => setCompetencia(e.target.value)}
            className="w-[180px]"
          />
        </div>
        <Button onClick={calcular} disabled={calculando || !/^\d{4}-\d{2}$/.test(competencia)}>
          {calculando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Calculator className="mr-2 h-4 w-4" />}
          Calcular provisões
        </Button>
        <Button variant="outline" onClick={() => provisoesQuery.refetch()} disabled={provisoesQuery.isFetching}>>
          <RefreshCcw className="mr-2 h-4 w-4" />
          Atualizar
        </Button>
      </div>

      {provisoesQuery.isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : provisoesQuery.isError ? (
        <EmptyState
          icon={AlertTriangle}
          title="Falha ao carregar as provisões"
          description={safeErrorMessage(provisoesQuery.error, 'Tente novamente em instantes.')}
          action={{ label: 'Tentar de novo', onClick: () => void provisoesQuery.refetch() }}
        />
      ) : linhas.length === 0 ? (
        <EmptyState
          title="Nenhuma provisão nesta competência"
          description="Use “Calcular provisões” acima para gerar e gravar as provisões de 13º e férias dos colaboradores ativos."
        />
      ) : (
        <Table data-testid="provisoes-tabela">
          <TableHeader>
            <TableRow>
              <TableHead>Colaborador</TableHead>
              <TableHead className="text-right">13º salário</TableHead>
              <TableHead className="text-right">Férias + 1/3</TableHead>
              <TableHead className="text-right">Encargos</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{l.colaborador_nome}</TableCell>
                <TableCell className="text-right">{formatCurrency(l.valor_13_salario)}</TableCell>
                <TableCell className="text-right">{formatCurrency(l.valor_ferias)}</TableCell>
                <TableCell className="text-right">{formatCurrency(l.encargos_provisao)}</TableCell>
                <TableCell className="text-right font-medium">{formatCurrency(l.valor_total)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total da competência</TableCell>
              <TableCell className="text-right">{formatCurrency(totais.valor_13_salario)}</TableCell>
              <TableCell className="text-right">{formatCurrency(totais.valor_ferias)}</TableCell>
              <TableCell className="text-right">{formatCurrency(totais.encargos_provisao)}</TableCell>
              <TableCell className="text-right font-semibold" data-testid="provisoes-total">
                {formatCurrency(totais.valor_total)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </div>
  );
}
