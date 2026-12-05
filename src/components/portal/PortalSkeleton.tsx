import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Etapa 074 do QA: o colaborador abria `/portal` e via a tela montada e vazia,
 * sem indicação de carregamento. Três cartões em esqueleto dizem que os dados
 * estão a caminho — não que não existem.
 */
export function PortalSkeleton() {
  return (
    <div className="space-y-4" data-testid="portal-carregando" aria-busy="true" aria-live="polite">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="space-y-3 p-5">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-3 w-full" />
          </Card>
        ))}
      </div>
      <span className="sr-only">Carregando as informações do seu portal…</span>
    </div>
  );
}
