import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EmptyState, type EmptyAction } from './empty-state';
type TableProps = React.HTMLAttributes<HTMLTableElement> & { cabecalhoFixo?: boolean };
const Table = React.forwardRef<HTMLTableElement, TableProps>(({ className, cabecalhoFixo = false, ...props }, ref) => (
  <div className={cn('relative w-full overflow-auto', cabecalhoFixo && 'md:max-h-[75vh]')}>
    <table ref={ref} className={cn('w-full caption-bottom text-sm', className)} {...props} />
  </div>
));
Table.displayName = 'Table';
const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => <thead ref={ref} className={cn('[&_tr]:border-b', className)} {...props} />
);
TableHeader.displayName = 'TableHeader';
const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tbody ref={ref} className={cn('[&_tr:last-child]:border-0', className)} {...props} />
  )
);
TableBody.displayName = 'TableBody';
const TableFooter = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tfoot ref={ref} className={cn('border-t bg-muted/50 font-medium [&>tr]:last:border-b-0', className)} {...props} />
  )
);
TableFooter.displayName = 'TableFooter';
const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn('border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted', className)}
      {...props}
    />
  )
);
TableRow.displayName = 'TableRow';
const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement> & { cabecalhoFixo?: boolean }
>(({ className, cabecalhoFixo = false, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      'h-10 bg-card px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0',
      cabecalhoFixo && 'md:sticky md:top-0 md:z-sticky',
      className
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';
const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <td ref={ref} className={cn('h-12 px-4 py-1 align-middle [&:has([role=checkbox])]:pr-0', className)} {...props} />
  )
);
TableCell.displayName = 'TableCell';
/**
 * Vazio de tabela (E121). Uma `TableRow` sem hover com um único `TableCell`
 * `colSpan` — dentro, `EmptyState` com ícone, título, descrição e ação. O
 * `sticky left-4` + `max-w-[calc(100vw-6rem)]` mantém o vazio centralizado na
 * parte visível quando a tabela rola para o lado (celular).
 *
 * `filtrado`: há busca ou filtro ativo e o resultado veio vazio — troca a mensagem
 * de "nada cadastrado" por "nenhum resultado com este filtro" e mostra
 * "Limpar filtro" ligado a `onLimpar`.
 */
export function TableEmpty({
  colSpan,
  icon,
  titulo,
  descricao,
  acao,
  filtrado = false,
  onLimpar,
  iconeFiltro,
  tituloFiltrado = 'Nenhum resultado com este filtro',
  descricaoFiltrado = 'Tente outro termo ou limpe o filtro para ver tudo.',
}: {
  colSpan: number;
  icon?: LucideIcon;
  titulo: string;
  descricao?: string;
  acao?: EmptyAction;
  filtrado?: boolean;
  onLimpar?: () => void;
  iconeFiltro?: LucideIcon;
  tituloFiltrado?: string;
  descricaoFiltrado?: string;
}) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="p-0">
        <div className="sticky left-4 max-w-[calc(100vw-2rem)] md:max-w-[calc(100vw-6rem)]">
          {filtrado ? (
            <EmptyState
              icon={iconeFiltro ?? Search}
              title={tituloFiltrado}
              description={descricaoFiltrado}
              action={onLimpar ? { label: 'Limpar filtro', onClick: onLimpar, icon: null } : undefined}
              className="py-12"
            />
          ) : (
            <EmptyState icon={icon} title={titulo} description={descricao} secondaryAction={acao} className="py-12" />
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell };
