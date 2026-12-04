import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * ESTADO DE ERRO DE LEITURA — padrão único para uma consulta que falhou.
 *
 * Existe porque o erro do PostgREST virava zero/lista vazia na tela (etapa 072
 * do QA). Uma tela que falhou não pode afirmar "0 colaboradores" nem "nenhum
 * holerite": o componente diz só o que é verdade — não foi possível carregar —
 * e oferece a ação real (`refetch`). Espelha `EstadoErroJornada`
 * (src/pages/OnboardingPage.tsx), que já era o contraexemplo correto do repo.
 */
interface EstadoErroConsultaProps {
  titulo?: string;
  descricao?: string;
  onTentarNovamente?: () => void;
  /** `compacto` para dentro de card/aba; `tela` substitui o corpo da página. */
  variante?: 'tela' | 'compacto';
  className?: string;
  'data-testid'?: string;
}

const DESCRICAO_PADRAO =
  'Os dados não chegaram, então nada nesta tela pode ser lido como situação real.';

export function EstadoErroConsulta({
  titulo = 'Não foi possível carregar os dados',
  descricao = DESCRICAO_PADRAO,
  onTentarNovamente,
  variante = 'tela',
  className,
  'data-testid': testId = 'estado-erro-consulta',
}: EstadoErroConsultaProps) {
  const compacto = variante === 'compacto';

  return (
    <Card
      data-testid={testId}
      role="alert"
      aria-live="polite"
      className={cn(
        'rounded-2xl border-2 border-dashed border-[hsl(var(--destructive-vivid)/0.4)] text-center',
        compacto ? 'p-6' : 'p-12',
        className
      )}
    >
      <AlertTriangle
        className={cn(
          'mx-auto mb-3 text-[hsl(var(--destructive-vivid))] opacity-70',
          compacto ? 'h-8 w-8' : 'h-12 w-12 mb-4'
        )}
        aria-hidden="true"
      />
      <p className={cn('font-display font-medium text-foreground', compacto && 'text-sm')}>{titulo}</p>
      <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>
      {onTentarNovamente && (
        <Button
          variant="outline"
          size="sm"
          onClick={onTentarNovamente}
          className="mt-4 h-9 gap-1.5 rounded-xl text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Tentar novamente
        </Button>
      )}
    </Card>
  );
}
