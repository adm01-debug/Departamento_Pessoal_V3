import * as React from 'react';
import { cn } from '@/lib/utils';
const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => (
    <div className="relative w-full overflow-auto">
const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement> & { cabecalhoFixo?: boolean }>(
  ({ className, cabecalhoFixo = false, ...props }, ref) => (
    <div
      data-cabecalho-fixo={cabecalhoFixo ? 'true' : undefined}
      className={cn('group/tabela relative w-full overflow-auto', cabecalhoFixo && 'md:max-h-[75vh]')}
    >
      <table ref={ref} className={cn('w-full caption-bottom text-sm', className)} {...props} />
    </div>
  )
);
  ({ className, ...props }, ref) => (
    <thead
      ref={ref}
      className={cn('[&_tr]:border-b group-data-[cabecalho-fixo=true]/tabela:[&_tr]:border-0', className)}
      {...props}
    />
  )
type TableProps = React.HTMLAttributes<HTMLTableElement> & { cabecalhoFixo?: boolean };
const Table = React.forwardRef<HTMLTableElement, TableProps>(({ className, cabecalhoFixo = false, ...props }, ref) => (
  <div className={cn('relative w-full overflow-auto', cabecalhoFixo && 'md:max-h-[75vh]')}>
    <table ref={ref} className={cn('w-full caption-bottom text-sm', className)} {...props} />
  </div>
));
Table.displayName = 'Table';
const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => <thead ref={ref} className={cn('[&_tr]:border-b', className)} {...props} />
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
const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <th
      ref={ref}
      className={cn(
        'h-12 px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0',
        'h-10 px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0 group-data-[cabecalho-fixo=true]/tabela:sticky group-data-[cabecalho-fixo=true]/tabela:top-0 group-data-[cabecalho-fixo=true]/tabela:z-sticky group-data-[cabecalho-fixo=true]/tabela:bg-card group-data-[cabecalho-fixo=true]/tabela:border-b',
        className
      )}
      {...props}
    />
  )
);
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
    <td ref={ref} className={cn('h-12 px-4 py-1 align-middle [&:has([role=checkbox])]:pr-0', className)} {...props} />
TableHead.displayName = 'TableHead';
const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <td ref={ref} className={cn('p-4 align-middle [&:has([role=checkbox])]:pr-0', className)} {...props} />
    <td ref={ref} className={cn('p-4 align-middle [&:has([role=checkbox])]:pr-0', className)} {...props} />
TableHead.displayName = 'TableHead';
const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
  ({ className, ...props }, ref) => (
TableHead.displayName = 'TableHead';
const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
  )
);
TableCell.displayName = 'TableCell';
export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell };
