import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface RelatorioAberto {
  title: string;
  rows: Record<string, unknown>[];
  columns: string[];
}

const LINHAS_POR_PAGINA = 50;

const rotuloColuna = (coluna: string) => {
  const texto = coluna.replace(/_proj$/, '').replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const textoCelula = (valor: unknown) => (valor === null || valor === undefined || valor === '' ? '—' : String(valor));

/** Relatório só em tela, paginado: não há arquivo, impressão nem envio. */
export function RelatorioNaTelaDialog({
  relatorio,
  onFechar,
}: {
  relatorio: RelatorioAberto | null;
  onFechar: () => void;
}) {
  const [pagina, setPagina] = useState(0);
  const linhas = relatorio?.rows ?? [];
  const totalPaginas = Math.max(1, Math.ceil(linhas.length / LINHAS_POR_PAGINA));
  const visiveis = linhas.slice(pagina * LINHAS_POR_PAGINA, (pagina + 1) * LINHAS_POR_PAGINA);

  return (
    <Dialog
      open={!!relatorio}
      onOpenChange={(aberto) => {
        if (aberto) return;
        setPagina(0);
        onFechar();
      }}
    >
      <DialogContent className="max-w-5xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">{relatorio?.title}</DialogTitle>
          <DialogDescription>{linhas.length} registro(s)</DialogDescription>
        </DialogHeader>
        {linhas.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Nenhum dado para este relatório.</p>
        ) : (
          <div className="max-h-[60vh] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {relatorio?.columns.map((c) => (
                    <TableHead key={c}>{rotuloColuna(c)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((linha, i) => (
                  <TableRow key={pagina * LINHAS_POR_PAGINA + i}>
                    {relatorio?.columns.map((c) => (
                      <TableCell key={c}>{textoCelula(linha[c])}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {totalPaginas > 1 && (
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>
              Anterior
            </Button>
            <span className="text-xs text-muted-foreground">
              Página {pagina + 1} de {totalPaginas}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={pagina + 1 >= totalPaginas}
              onClick={() => setPagina((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
