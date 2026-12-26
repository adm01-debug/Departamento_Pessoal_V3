import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, RefreshCw, ShieldOff } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import {
  chaveRegressao,
  gerarCsvRegressoes,
  listarRegressoesRls,
  montarPanorama,
  type RegressaoRls,
} from '@/services/seguranca/regressoesRlsService';
import { formatDateTime } from '@/utils/format';

const ROTULO_MOTIVO: Record<string, string> = {
  'USING (true) - unrestricted': 'Política libera todas as linhas da tabela',
  'authenticated role without tenant correlation': 'Política não separa os dados por empresa',
};

function rotuloMotivo(motivo: string): string {
  return ROTULO_MOTIVO[motivo] ?? motivo;
}

function baixarCsv(achados: RegressaoRls[]) {
  if (!achados.length) {
    toast.info('Nada a exportar.');
    return;
  }
  const blob = new Blob([gerarCsvRegressoes(achados)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'regressoes-rls.csv';
  link.click();
  URL.revokeObjectURL(url);
  toast.success('CSV exportado.');
}

export function RegressoesRlsPanel() {
  const [filtro, setFiltro] = useState('');

  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['regressoes-rls'],
    queryFn: () => listarRegressoesRls(),
    staleTime: 60_000,
  });

  const panorama = useMemo(() => montarPanorama(data ?? []), [data]);

  const visiveis = useMemo(() => {
    const termo = filtro.trim().toLowerCase();
    if (!termo) return panorama.achados;
    return panorama.achados.filter((l) =>
      [l.tabela, l.policy_name, l.cmd ?? '', l.motivo, rotuloMotivo(l.motivo)].join(' ').toLowerCase().includes(termo)
    );
  }, [filtro, panorama.achados]);

  const chavesNovas = useMemo(() => new Set(panorama.novas.map(chaveRegressao)), [panorama.novas]);

  if (isError) {
    return (
      <EstadoErroConsulta
        titulo="Não foi possível carregar as regressões de RLS"
        descricao="Sem a varredura carregada, esta aba não pode afirmar que as políticas do banco estão corretas."
        onTentarNovamente={() => void refetch()}
        variante="compacto"
        data-testid="erro-regressoes-rls"
      />
    );
  }

  return (
    <Card data-testid="painel-regressoes-rls">
      <CardHeader className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <div>
          <CardTitle className="text-heading flex items-center gap-2">
            <ShieldOff className="h-5 w-5 text-orange-500" aria-hidden />
            Regressões de RLS
          </CardTitle>
          <CardDescription>
            Políticas do banco que liberam dados além do necessário, conforme a varredura diária.
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => baixarCsv(panorama.achados)}
            data-testid="exportar-regressoes-rls"
          >
            <Download className="mr-1 h-4 w-4" aria-hidden />
            CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isRefetching}
            data-testid="recarregar-regressoes-rls"
          >
            <RefreshCw className={`mr-1 h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} aria-hidden />
            Atualizar
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando varredura...</p>
        ) : !panorama.ultimoScan ? (
          <p className="text-sm text-muted-foreground" data-testid="regressoes-rls-vazio">
            Nenhuma varredura registrada.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground" data-testid="resumo-regressoes-rls">
              {panorama.achados.length} política(s) exposta(s) em {new Set(panorama.achados.map((l) => l.tabela)).size}{' '}
              tabela(s) · varredura de {formatDateTime(panorama.ultimoScan)}
              {panorama.scanAnterior
                ? ` · ${panorama.novas.length} nova(s) e ${panorama.corrigidas.length} corrigida(s) desde a varredura anterior`
                : ''}
            </p>

            <Input
              placeholder="Filtrar por tabela, política ou motivo"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              aria-label="Filtrar regressões"
              data-testid="filtro-regressoes-rls"
            />

            {visiveis.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="regressoes-rls-sem-filtro">
                Nenhuma política corresponde ao filtro.
              </p>
            ) : (
              <Table data-testid="tabela-regressoes-rls">
                <TableHeader>
                  <TableRow>
                    <TableHead>Tabela</TableHead>
                    <TableHead>Política</TableHead>
                    <TableHead>Operação</TableHead>
                    <TableHead>Problema</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiveis.map((linha) => (
                    <TableRow key={linha.id} data-testid={`regressao-${linha.id}`}>
                      <TableCell className="font-medium">
                        {linha.tabela}
                        {chavesNovas.has(chaveRegressao(linha)) && (
                          <Badge variant="destructive" className="ml-2">
                            Nova
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{linha.policy_name}</TableCell>
                      <TableCell>{linha.cmd ?? '—'}</TableCell>
                      <TableCell className="text-sm">{rotuloMotivo(linha.motivo)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {!panorama.janelaCompleta && (
              <p className="text-xs text-muted-foreground">
                Histórico limitado às varreduras mais recentes carregadas.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
