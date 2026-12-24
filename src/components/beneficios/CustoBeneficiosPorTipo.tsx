import { useQuery } from '@tanstack/react-query';
import { Building2, HandCoins } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Spinner } from '@/components/ui/spinner';
import { viewsService } from '@/services/tabelas';
import { formatCurrency } from '@/utils/format';

/**
 * CUSTO REAL DE BENEFÍCIOS POR TIPO — o número que faltava na tela.
 *
 * A aba Dashboard de Benefícios calculava custo como `valor × adesões`
 * (`BeneficiosDashboard.tsx`), ou seja: o valor cheio do plano, sem separar o
 * que a empresa paga do que é descontado do colaborador. A view
 * `vw_kpi_beneficios_custo` já traz essa divisão (`custo_empresa`,
 * `custo_colaborador`, `colaboradores_vinculados`) por tipo de benefício, e
 * nenhuma tela a lia — `viewsService.kpiBeneficiosCusto` não tinha chamador.
 *
 * Com a divisão à vista, o RH confere quanto sai do caixa da empresa e quanto
 * volta por coparticipação (o mesmo valor que vai para desconto em folha).
 */
interface LinhaCusto {
  tipo: string | null;
  total_beneficios: number | null;
  valor_total: number | null;
  custo_empresa: number | null;
  custo_colaborador: number | null;
  colaboradores_vinculados: number | null;
}

interface CustoBeneficiosPorTipoProps {
  empresaId?: string;
}

const ROTULO_TIPO: Record<string, string> = {
  auxilio_creche: 'Auxílio creche',
  cesta_basica: 'Cesta básica',
  plano_odonto: 'Plano odontológico',
  plano_saude: 'Plano de saúde',
  seguro_vida: 'Seguro de vida',
  vale_alimentacao: 'Vale alimentação',
  vale_refeicao: 'Vale refeição',
  vale_transporte: 'Vale transporte',
};

function rotular(tipo: string | null): string {
  if (!tipo) return 'Outros';
  return ROTULO_TIPO[tipo] ?? tipo.replace(/_/g, ' ');
}

function somar(linhas: LinhaCusto[], campo: keyof LinhaCusto): number {
  return linhas.reduce((acc, l) => acc + Number(l[campo] ?? 0), 0);
}

export function CustoBeneficiosPorTipo({ empresaId }: CustoBeneficiosPorTipoProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['kpi-beneficios-custo', empresaId],
    queryFn: () => viewsService.kpiBeneficiosCusto(empresaId) as Promise<LinhaCusto[]>,
    enabled: !!empresaId,
  });

  const linhas = data ?? [];

  return (
    <Card className="border-border/30 shadow-none" data-testid="custo-beneficios-tipo">
      <CardHeader className="pb-3">
        <CardTitle className="text-heading flex items-center gap-2 font-display">
          <HandCoins className="h-4 w-4 text-primary" aria-hidden />
          Custo por tipo de benefício
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Quanto a empresa paga e quanto é coparticipação do colaborador (base do desconto em folha).
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="rounded-xl border border-dashed border-destructive/30 p-4 text-sm text-destructive">
            Não foi possível carregar o custo por tipo de benefício.
          </p>
        ) : linhas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/40 p-4 text-sm text-muted-foreground">
            Nenhum benefício com custo registrado nesta empresa.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="font-display font-semibold">Tipo</TableHead>
                <TableHead className="text-center font-display font-semibold">Planos</TableHead>
                <TableHead className="text-center font-display font-semibold">Colaboradores</TableHead>
                <TableHead className="text-right font-display font-semibold">Valor total</TableHead>
                <TableHead className="text-right font-display font-semibold">Custo da empresa</TableHead>
                <TableHead className="text-right font-display font-semibold">Coparticipação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map((linha) => (
                <TableRow key={linha.tipo ?? 'outros'} className="transition-colors hover:bg-accent/30">
                  <TableCell className="font-body font-medium capitalize">{rotular(linha.tipo)}</TableCell>
                  <TableCell className="text-center font-body text-xs tabular-nums">
                    {linha.total_beneficios ?? 0}
                  </TableCell>
                  <TableCell className="text-center font-body text-xs tabular-nums">
                    {linha.colaboradores_vinculados ?? 0}
                  </TableCell>
                  <TableCell className="text-right font-body text-xs tabular-nums">
                    {formatCurrency(linha.valor_total)}
                  </TableCell>
                  <TableCell className="text-right font-body text-sm font-semibold tabular-nums text-foreground">
                    {formatCurrency(linha.custo_empresa)}
                  </TableCell>
                  <TableCell className="text-right font-body text-xs tabular-nums text-muted-foreground">
                    {formatCurrency(linha.custo_colaborador)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/20 hover:bg-muted/20" data-testid="custo-beneficios-total">
                <TableCell className="font-display text-xs font-semibold uppercase tracking-wide">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden />
                    Total
                  </span>
                </TableCell>
                <TableCell className="text-center font-body text-xs tabular-nums">
                  {somar(linhas, 'total_beneficios')}
                </TableCell>
                <TableCell className="text-center font-body text-xs tabular-nums">
                  {somar(linhas, 'colaboradores_vinculados')}
                </TableCell>
                <TableCell className="text-right font-body text-xs tabular-nums">
                  {formatCurrency(somar(linhas, 'valor_total'))}
                </TableCell>
                <TableCell className="text-right font-body text-sm font-bold tabular-nums text-foreground">
                  {formatCurrency(somar(linhas, 'custo_empresa'))}
                </TableCell>
                <TableCell className="text-right font-body text-xs tabular-nums text-muted-foreground">
                  {formatCurrency(somar(linhas, 'custo_colaborador'))}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
