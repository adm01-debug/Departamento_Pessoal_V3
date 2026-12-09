import { memo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Filter, Star, Trash2, Plus, Loader2, Check, Save } from 'lucide-react';
import { useSavedFilters, type FiltroSalvo } from '@/hooks/useSavedFilters';
import { cn } from '@/lib/utils';

export interface SavedFiltersDropdownProps {
  /** Tipo de entidade da tela: 'colaboradores', 'ferias', 'folha'... */
  entityType: string;
  /** Os filtros em vigor na tela, do jeito que ela mesma os guarda. */
  currentFilters: Record<string, unknown>;
  /** Aplica na tela um filtro salvo. */
  onApplyFilter: (filters: Record<string, unknown>) => void;
  className?: string;
}

/**
 * Valor que conta como "filtro ativo". A tela guarda os quatro campos sempre
 * preenchidos — `'all'` e `''` são o jeito dela dizer "sem filtro" —, então
 * contar chaves do objeto daria "filtro ativo" mesmo com a tela limpa, e o
 * botão de salvar nunca ficaria desabilitado.
 */
const temValor = (v: unknown) => v !== undefined && v !== null && v !== '' && v !== 'all';

export const SavedFiltersDropdown = memo(function SavedFiltersDropdown({
  entityType,
  currentFilters,
  onApplyFilter,
  className,
}: SavedFiltersDropdownProps) {
  const [dialogAberto, setDialogAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [comoPadrao, setComoPadrao] = useState(false);

  const {
    filtros,
    isLoading,
    salvarFiltro,
    sobrescreverFiltro,
    excluirFiltro,
    definirPadrao,
    limparPadrao,
    isSalvando,
    isAtualizando,
  } = useSavedFilters(entityType);

  const temFiltroAtivo = Object.values(currentFilters).some(temValor);

  const handleSalvar = () => {
    const limpo = nome.trim();
    if (!limpo) return;
    salvarFiltro({ name: limpo, filters: currentFilters, is_default: comoPadrao });
    setNome('');
    setComoPadrao(false);
    setDialogAberto(false);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className={cn('gap-2', className)} aria-label="Filtros salvos">
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Filtros salvos</span>
            {filtros.length > 0 && (
              <span className="bg-primary/10 text-primary rounded-full px-1.5 py-0.5 text-xs font-medium">
                {filtros.length}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuItem onClick={() => setDialogAberto(true)} disabled={!temFiltroAtivo} className="gap-2">
            <Plus className="h-4 w-4" />
            {temFiltroAtivo ? 'Salvar filtro atual' : 'Nenhum filtro ativo para salvar'}
          </DropdownMenuItem>

          {filtros.length > 0 && <DropdownMenuSeparator />}

          {isLoading && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Carregando filtros" />
            </div>
          )}

          {!isLoading && filtros.length === 0 && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">Nenhum filtro salvo</div>
          )}

          {!isLoading &&
            filtros.map((filtro: FiltroSalvo) => (
              <DropdownMenuItem
                key={filtro.id}
                className="flex items-center justify-between p-2 cursor-pointer"
                onClick={() => onApplyFilter(filtro.filters)}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="truncate">{filtro.name}</span>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    disabled={isAtualizando}
                    onClick={(e) => {
                      e.stopPropagation();
                      /* Estrela liga E desliga: sem o desligar, um padrão posto
                         por engano só sairia promovendo outro filtro. */
                      if (filtro.is_default) limparPadrao(filtro.id);
                      else definirPadrao(filtro.id);
                    }}
                    title={filtro.is_default ? 'Deixar de ser o padrão' : 'Definir como padrão'}
                    aria-label={
                      filtro.is_default
                        ? `Deixar de ser o padrão: ${filtro.name}`
                        : `Definir como padrão: ${filtro.name}`
                    }
                  >
                    <Star className={cn('h-3 w-3', filtro.is_default && 'fill-yellow-500 text-yellow-500')} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    disabled={!temFiltroAtivo || isAtualizando}
                    onClick={(e) => {
                      e.stopPropagation();
                      sobrescreverFiltro({ id: filtro.id, filters: currentFilters });
                    }}
                    title="Sobrescrever com os filtros atuais"
                    aria-label={`Sobrescrever com os filtros atuais: ${filtro.name}`}
                  >
                    <Save className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      excluirFiltro(filtro.id);
                    }}
                    title="Remover filtro"
                    aria-label={`Remover filtro: ${filtro.name}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Salvar filtro</DialogTitle>
            <DialogDescription>Salve a combinação atual de filtros para reutilizar depois.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nome-do-filtro">Nome do filtro</Label>
              <Input
                id="nome-do-filtro"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Ativos do setor Fiscal"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSalvar();
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={comoPadrao ? 'default' : 'outline'}
                size="sm"
                onClick={() => setComoPadrao(!comoPadrao)}
                className="gap-2"
                aria-pressed={comoPadrao}
              >
                {comoPadrao ? <Check className="h-4 w-4" /> : <Star className="h-4 w-4" />}
                Filtro padrão
              </Button>
              <span className="text-xs text-muted-foreground">Aplicado sozinho ao abrir a tela</span>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAberto(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSalvar} disabled={!nome.trim() || isSalvando}>
              {isSalvando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar filtro
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
});

export default SavedFiltersDropdown;
