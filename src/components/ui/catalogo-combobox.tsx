/** Campo com busca no catálogo de referência (CBO/CNAE).
 *
 * O valor continua livre: quem digita um código que não está no catálogo (ou
 * um código antigo) não fica preso — a lista é ajuda, não validação. Isso
 * mantém o cadastro de cargo utilizável antes da carga do catálogo.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from './input';
import { buscarCatalogo, type CatalogoTabela, type RegistroCatalogo } from '@/services/catalogoReferenciaService';

interface CatalogoComboboxProps {
  tabela: CatalogoTabela;
  value: string;
  onChange: (codigo: string) => void;
  onSelect?: (registro: RegistroCatalogo) => void;
  id?: string;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
  /** Rótulo do catálogo usado nas mensagens ("ocupação", "atividade"). */
  rotulo: string;
}

const DEBOUNCE_MS = 300;
const MINIMO_PARA_BUSCAR = 2;

export function CatalogoCombobox({
  tabela,
  value,
  onChange,
  onSelect,
  id,
  className,
  disabled,
  placeholder,
  rotulo,
}: CatalogoComboboxProps) {
  const listaId = useId();
  const [aberto, setAberto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [resultados, setResultados] = useState<RegistroCatalogo[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [indiceAtivo, setIndiceAtivo] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const termo = value.trim();
    if (termo.length < MINIMO_PARA_BUSCAR) {
      // Sem busca: a lista exibida já é descartada na renderização, então
      // nenhum estado precisa ser resetado aqui (evita setState em efeito).
      return;
    }
    let cancelado = false;
    const timer = setTimeout(() => {
      setCarregando(true);
      buscarCatalogo(tabela, termo)
        .then((linhas) => {
          if (cancelado) return;
          setResultados(linhas);
          setErro(null);
          setIndiceAtivo(linhas.length > 0 ? 0 : -1);
        })
        .catch((e: unknown) => {
          if (cancelado) return;
          setResultados([]);
          setErro(e instanceof Error ? e.message : `Falha ao consultar ${rotulo}`);
        })
        .finally(() => {
          if (!cancelado) setCarregando(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [aberto, tabela, value, rotulo]);

  useEffect(() => {
    if (!aberto) return;
    const fecharFora = (evento: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(evento.target as Node)) setAberto(false);
    };
    document.addEventListener('mousedown', fecharFora);
    return () => document.removeEventListener('mousedown', fecharFora);
  }, [aberto]);

  const escolher = (registro: RegistroCatalogo) => {
    onChange(registro.codigo);
    onSelect?.(registro);
    setAberto(false);
  };

  const mostrarLista = aberto && value.trim().length >= MINIMO_PARA_BUSCAR;
  const resultadosVisiveis = mostrarLista ? resultados : [];
  const total = resultadosVisiveis.length;

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="relative">
        <Input
          id={id}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={mostrarLista}
          aria-controls={listaId}
          aria-autocomplete="list"
          onChange={(e) => {
            onChange(e.target.value);
            setAberto(true);
          }}
          onFocus={() => setAberto(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setAberto(false);
              return;
            }
            if (!mostrarLista || total === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIndiceAtivo((i) => (i + 1) % total);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setIndiceAtivo((i) => (i - 1 + total) % total);
            } else if (e.key === 'Enter' && indiceAtivo >= 0) {
              e.preventDefault();
              escolher(resultadosVisiveis[indiceAtivo]);
            }
          }}
          className="pr-9"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          {carregando ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Search className="h-4 w-4" aria-hidden />
          )}
        </span>
      </div>

      {mostrarLista && (
        <div
          id={listaId}
          role="listbox"
          aria-label={`Resultados de ${rotulo}`}
          className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {carregando && total === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Buscando {rotulo}…</p>}
          {!carregando && erro && <p className="px-3 py-2 text-sm text-destructive">{erro}</p>}
          {!carregando && !erro && total === 0 && (
            <p className="px-3 py-2 text-sm text-muted-foreground">
              Nenhuma {rotulo} encontrada. O código digitado é mantido.
            </p>
          )}
          {resultadosVisiveis.map((registro, indice) => (
            <button
              key={registro.codigo}
              type="button"
              role="option"
              aria-selected={indice === indiceAtivo}
              onMouseEnter={() => setIndiceAtivo(indice)}
              onClick={() => escolher(registro)}
              className={cn(
                'flex w-full items-start gap-2 rounded-sm px-3 py-2 text-left text-sm',
                indice === indiceAtivo ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
              )}
            >
              <span className="font-mono text-caption text-muted-foreground">{registro.codigo}</span>
              <span className="flex-1">{registro.descricao}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
