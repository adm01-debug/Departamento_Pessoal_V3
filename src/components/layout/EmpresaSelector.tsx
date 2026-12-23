import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, Check, ChevronDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { DROPDOWN_MOTION } from '@/components/ui/motion-presets';

// EXCECAO DOCUMENTADA a arquitetura DropdownMenu/Popover do design system:
// isto e um disclosure INLINE (empurra o conteudo da sidebar abaixo via
// `height: auto`), nao um overlay flutuante — migrar para `DropdownMenu`
// mudaria o layout real. Fica como Framer Motion proprio, mas consumindo os
// MESMOS tokens de tempo do resto do sistema, nao numeros a parte.

interface EmpresaSelectorProps {
  collapsed: boolean;
  empresaAtual: {
    id: string;
    nome_fantasia?: string | null;
    razao_social?: string | null;
    cnpj?: string | null;
  } | null;
  userEmpresas:
    | Array<{ empresa_id: string; empresa?: { nome_fantasia?: string | null; razao_social?: string | null } | null }>
    | undefined;
  temMultiplasEmpresas: boolean;
  trocarEmpresa: (id: string) => void;
  /**
   * `sidebar` (padrão) é o disclosure INLINE que empurra o conteúdo.
   * `header` é o chip compacto do topo em telas < lg: sem o padding externo
   * da sidebar e com a lista em OVERLAY (`absolute`), para abrir a lista não
   * empurrar nem aumentar a altura do header.
   */
  variant?: 'sidebar' | 'header';
}

export function EmpresaSelector({
  collapsed,
  empresaAtual,
  userEmpresas,
  temMultiplasEmpresas,
  trocarEmpresa,
  variant = 'sidebar',
}: EmpresaSelectorProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const empresaNome = empresaAtual?.nome_fantasia || empresaAtual?.razao_social || 'Sem empresa';
  const noHeader = variant === 'header';

  if (collapsed) {
    return (
      <div className="px-2 pt-3 pb-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="h-10 w-10 mx-auto rounded-xl bg-sidebar-accent/60 flex items-center justify-center">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
          </TooltipTrigger>
          <TooltipContent side="right">
            <p>{empresaNome}</p>
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  if (!empresaAtual) {
    return (
      <div className={noHeader ? 'relative' : 'px-3 pt-3 pb-1'}>
        <Link
          to="/empresas/novo"
          aria-label="Cadastrar Empresa"
          title="Cadastrar Empresa"
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all duration-200 bg-primary/10 hover:bg-primary/20 border border-dashed border-primary/40 hover:border-primary/60 group"
        >
          <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
            <Plus className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-xs font-body font-semibold text-primary">Cadastrar Empresa</p>
            <p className="text-[10px] text-muted-foreground font-body">Clique para começar</p>
          </div>
        </Link>
      </div>
    );
  }

  return (
    <div className={noHeader ? 'relative' : 'px-3 pt-3 pb-1'}>
      <button
        onClick={() => temMultiplasEmpresas && setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={`Empresa: ${empresaNome}`}
        title={empresaNome}
        className={cn(
          'flex items-center rounded-xl transition-all duration-200 bg-sidebar-accent/60 hover:bg-sidebar-accent border border-border/20',
          noHeader ? 'gap-2 px-2 py-1 max-w-[10rem]' : 'w-full gap-2.5 px-3 py-2.5',
          temMultiplasEmpresas && 'cursor-pointer'
        )}
      >
        <div
          className={cn(
            'rounded-lg bg-primary/15 flex items-center justify-center shrink-0',
            noHeader ? 'h-6 w-6' : 'h-8 w-8'
          )}
        >
          <Building2 className={noHeader ? 'h-3.5 w-3.5 text-primary' : 'h-4 w-4 text-primary'} />
        </div>
        <div className={cn('flex-1 min-w-0 text-left', noHeader && 'hidden sm:block md:hidden')}>
          <p className="text-xs font-body font-medium text-foreground truncate">{empresaNome}</p>
          {/* No header o chip é de uma linha só: o CNPJ é o que estourava a altura. */}
          {!noHeader && (
            <p className="text-[10px] text-muted-foreground font-body">{empresaAtual?.cnpj || 'Empresa ativa'}</p>
          )}
        </div>
        {temMultiplasEmpresas && (
          <ChevronDown
            className={cn(
              // `duration-200` e o degrau estatico mais proximo dos 220ms de
              // `DROPDOWN_MOTION.openDurationMs`: interpolar o token na classe
              // nao funciona (o Tailwind nao ve a string montada em runtime).
              'h-3.5 w-3.5 text-muted-foreground/50 transition-transform duration-200 ease-out',
              menuOpen && 'rotate-180'
            )}
          />
        )}
      </button>

      <AnimatePresence>
        {menuOpen && temMultiplasEmpresas && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: DROPDOWN_MOTION.openDurationMs / 1000, ease: 'easeOut' }}
            className={cn(
              'overflow-hidden',
              noHeader && 'absolute top-full left-0 z-50 w-56 rounded-xl border border-border/20 bg-popover shadow-lg'
            )}
          >
            {/* Overlay já tem a moldura do container: o miolo traz só o padding. */}
            <div
              className={cn(
                'p-1',
                !noHeader && 'mt-1 rounded-xl border border-border/20 bg-sidebar-accent/40',
                noHeader && 'mt-1'
              )}
            >
              {userEmpresas?.map((ue) => (
                <button
                  key={ue.empresa_id}
                  onClick={() => {
                    trocarEmpresa(ue.empresa_id);
                    setMenuOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors',
                    ue.empresa_id === empresaAtual?.id
                      ? 'bg-primary/10 text-primary'
                      : 'hover:bg-sidebar-accent text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="text-xs font-body truncate flex-1">
                    {ue.empresa?.nome_fantasia || ue.empresa?.razao_social}
                  </span>
                  {ue.empresa_id === empresaAtual?.id && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
