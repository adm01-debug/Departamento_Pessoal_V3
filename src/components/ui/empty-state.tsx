import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';
import { Inbox, Search, FileX, Plus, ArrowRight } from 'lucide-react';
import { Button } from './button';
import { motion } from 'framer-motion';

/**
 * `icon: null` esconde o ícone. O padrão continua Plus no `action` e ArrowRight
 * no `secondaryAction` — "Limpar busca"/"Limpar filtro" passam `null` porque a
 * seta não os representa.
 */
export interface EmptyAction {
  label: string;
  onClick: () => void;
  icon?: LucideIcon | null;
}

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: EmptyAction;
  secondaryAction?: EmptyAction;
  gradient?: string;
  className?: string;
}

function EmptyActionButton({ acao, variante }: { acao: EmptyAction; variante?: 'default' | 'outline' }) {
  const Icone = acao.icon === undefined ? (variante === 'outline' ? ArrowRight : Plus) : acao.icon;
  return (
    <Button
      variant={variante}
      onClick={acao.onClick}
      className={cn('gap-2 rounded-xl', variante === 'outline' ? 'flex-row-reverse' : 'shadow-glow')}
    >
      {Icone ? <Icone className="h-4 w-4" /> : null}
      {acao.label}
    </Button>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  secondaryAction,
  gradient,
  className,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={cn('flex flex-col items-center justify-center py-16 px-4 text-center', className)}
    >
      <motion.div
        initial={{ scale: 0.8 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.1, type: 'spring', bounce: 0.4 }}
        className={cn('rounded-2xl p-5 mb-5', gradient ? `bg-gradient-to-br ${gradient} shadow-lg` : 'bg-muted/50')}
      >
        <Icon className={cn('h-8 w-8', gradient ? 'text-primary-foreground' : 'text-muted-foreground')} />
      </motion.div>
      <h3 className="text-lg font-display font-semibold text-foreground mb-1">{title}</h3>
      {description && <p className="text-sm text-muted-foreground font-body mb-5 max-w-sm">{description}</p>}
      <div className="flex items-center gap-3">
        {action && <EmptyActionButton acao={action} />}
        {secondaryAction && <EmptyActionButton acao={secondaryAction} variante="outline" />}
      </div>
    </motion.div>
  );
}

export function EmptySearch({
  search,
  onClear,
  className,
}: {
  search?: string;
  onClear?: () => void;
  /** Ajustes de geometria do chamador (ex.: `py` reduzido dentro de um card denso). */
  className?: string;
}) {
  return (
    <EmptyState
      icon={Search}
      title="Nenhum resultado encontrado"
      description={search ? `Não encontramos resultados para "${search}"` : 'Tente ajustar seus filtros'}
      action={onClear ? { label: 'Limpar busca', onClick: onClear, icon: null } : undefined}
      className={className}
    />
  );
}

export function EmptyList({ entityName = 'registros', onCreate }: { entityName?: string; onCreate?: () => void }) {
  return (
    <EmptyState
      icon={FileX}
      title={`Nenhum ${entityName} encontrado`}
      description={
        onCreate
          ? `Não há ${entityName} cadastrados ainda. Comece criando o primeiro!`
          : 'Quando houver registros, eles aparecem aqui.'
      }
      action={onCreate ? { label: `Criar ${entityName}`, onClick: onCreate } : undefined}
      gradient={onCreate ? 'from-primary/20 to-primary-glow/10' : undefined}
    />
  );
}
