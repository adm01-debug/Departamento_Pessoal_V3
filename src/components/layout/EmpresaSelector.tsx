import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, Check, ChevronDown, Star } from 'lucide-react';
import { useState } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { DROPDOWN_MOTION } from '@/components/ui/motion-presets';
import { useEmpresas, type UserEmpresa } from '@/hooks/useEmpresas';

// EXCECAO DOCUMENTADA a arquitetura DropdownMenu/Popover do design system:
// isto e um disclosure INLINE (empurra o conteudo da sidebar abaixo via
// `height: auto`), nao um overlay flutuante — migrar para `DropdownMenu`
// mudaria o layout real. Fica como Framer Motion proprio, mas consumindo os
// MESMOS tokens de tempo do resto do sistema, nao numeros a parte.

interface EmpresaSelectorProps {
  collapsed?: boolean;
  empresaAtual?: {
    id: string;
    nome_fantasia?: string | null;
    razao_social?: string | null;
    cnpj?: string | null;
  } | null;
  userEmpresas?:
    | Array<{
        empresa_id: string;
        is_default?: boolean | null;
        empresa?: { nome_fantasia?: string | null; razao_social?: string | null } | null;
      }>
    | undefined;
  temMultiplasEmpresas?: boolean;
  trocarEmpresa?: (id: string) => void;
  /** Define a empresa como padrão de abertura do usuário (RPC set_own_default_empresa). */
  definirEmpresaPadrao?: (id: string) => void;
  /** `padrao` explícito vindo de useEmpresas; ausente, usa `is_default` do vínculo. */
  empresaPadraoId?: string | null;
  /**
   * `sidebar` (padrão) é o disclosure INLINE que empurra o conteúdo.
   * `header` é o chip compacto do topo em telas < lg: sem o padding externo
   * da sidebar e com a lista em OVERLAY (`absolute`), para abrir a lista não
   * empurrar nem aumentar a altura do header.
   */
  variant?: 'sidebar' | 'header';
}
/**
 * Nome único do seletor.
 * O antigo components/empresa/EmpresaSelector foi consolidado aqui na E069.
 */
export function EmpresaSelector(props: EmpresaSelectorProps = {}) {
  // Com props explícitas (sidebar via AppSidebar e testes), usa só elas. Sem
  // props (sidebar sem props), puxa de useEmpresas, que é a fonte onde
  // userEmpresas e todasEmpresas vivem separados.
  if (!props.empresaAtual && !props.userEmpresas) return <SeletorLigado collapsed={props.collapsed} variant={props.variant} />;
  return <SeletorConteudo {...props} />;
}

function SeletorLigado(props: Pick<EmpresaSelectorProps, 'collapsed' | 'variant'>) {
  const {
    empresaAtual,
    userEmpresas,
    todasEmpresas,
    temMultiplasEmpresas,
    trocarEmpresa,
    definirEmpresaPadrao,
  } = useEmpresas();
  const vinculadas = (userEmpresas ?? [])
    .map((ue) => {
      const empresa = ue.empresa ?? todasEmpresas?.find((e) => e.id === ue.empresa_id);
      if (!empresa) return null;
      return { empresa_id: ue.empresa_id, is_default: ue.is_default, empresa };
    })
    .filter((ue): ue is NonNullable<typeof ue> => ue !== null);
  return (
    <SeletorConteudo
      {...props}
      empresaAtual={empresaAtual}
      userEmpresas={vinculadas}
      temMultiplasEmpresas={temMultiplasEmpresas}
      trocarEmpresa={trocarEmpresa}
      definirEmpresaPadrao={(id) => definirEmpresaPadrao.mutate(id)}
    />
  );
}

function SeletorConteudo({
  collapsed = false,
  empresaAtual,
  userEmpresas,
  temMultiplasEmpresas = false,
  trocarEmpresa,
  definirEmpresaPadrao,
  empresaPadraoId,
  variant = 'sidebar',
}: EmpresaSelectorProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const empresaNome = empresaAtual?.nome_fantasia || empresaAtual?.razao_social || 'Sem empresa';
  const noHeader = variant === 'header';
  const padraoId =
    empresaPadraoId ?? (userEmpresas as UserEmpresa[] | undefined)?.find((ue) => ue.is_default)?.empresa_id ?? null;
  const podeDefinirPadrao = !!definirEmpresaPadrao && !!userEmpresas && userEmpresas.length > 0;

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
    // E069 (Etapa 105 do QA): conta sem vínculo precisa de orientação, não de
    // um botão que só leva a uma rota sem permissão (a criação sem uso saiu).
    return (
      <div className={noHeader ? 'relative' : 'px-3 pt-3 pb-1'}>
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2"
        >
          <Building2 className="h-4 w-4 mt-0.5 shrink-0 text-destructive" />
          <p className="text-xs text-destructive leading-snug">
            A sua conta não está vinculada a nenhuma empresa. Solicite ao administrador do RH que libere o seu acesso.
          </p>
        </div>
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
          'flex items-center rounded-xl transition-all duration-200 bg-sidebar-accent/60 hover:bg-sidebar-accent border border-border',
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
            <p className="text-caption text-muted-foreground font-body">{empresaAtual?.cnpj || 'Empresa ativa'}</p>
          )}
        </div>
        {temMultiplasEmpresas && (
          <ChevronDown
            className={cn(
              // `duration-200` e o degrau estatico mais proximo dos 220ms de
              // `DROPDOWN_MOTION.openDurationMs`: interpolar o token na classe
              // nao funciona (o Tailwind nao ve a string montada em runtime).
              'h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ease-out',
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
              noHeader && 'absolute top-full left-0 z-50 w-56 rounded-xl border border-border bg-popover shadow-lg'
            )}
          >
            {/* Overlay já tem a moldura do container: o miolo traz só o padding. */}
            <div
              className={cn(
                'p-1',
                !noHeader && 'mt-1 rounded-xl border border-border bg-sidebar-accent/40',
                noHeader && 'mt-1'
              )}
            >
              {userEmpresas?.map((ue) => {
                const ehAtual = ue.empresa_id === empresaAtual?.id;
                const ehPadrao = ue.empresa_id === padraoId;
                return (
                  <div key={ue.empresa_id} className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-current={ehAtual ? 'true' : undefined}
                      onClick={() => {
                        trocarEmpresa?.(ue.empresa_id);
                        setMenuOpen(false);
                      }}
                      className={cn(
                        'flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors',
                        ehAtual
                          ? 'bg-primary/10 text-primary'
                          : 'hover:bg-sidebar-accent text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-xs font-body truncate flex-1">
                        {ue.empresa?.nome_fantasia || ue.empresa?.razao_social}
                      </span>
                      {ehPadrao && (
                        <span className="text-[10px] font-body text-muted-foreground shrink-0">Padrão</span>
                      )}
                      {ehAtual && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                    {podeDefinirPadrao && !ehPadrao && (
                      <button
                        type="button"
                        onClick={() => definirEmpresaPadrao?.(ue.empresa_id)}
                        aria-label={`Definir ${ue.empresa?.nome_fantasia || ue.empresa?.razao_social || 'empresa'} como padrão`}
                        title="Definir como padrão"
                        className="h-7 w-7 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-primary transition-colors shrink-0"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
