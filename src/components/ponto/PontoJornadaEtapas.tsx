import { PALETA_ETAPAS_JORNADA } from './jornadaEtapas';
import { cn } from '@/lib/utils';

/**
 * Linha do tempo compacta das QUATRO etapas do dia, na ordem das colunas de
 * `registros_ponto`: `entrada_1` -> `saida_intervalo` -> `retorno_intervalo`
 * -> `saida_1`.
 *
 * A cor identifica o marco, nao o estado (paleta em `jornadaEtapas.ts`): assim
 * a etapa ja cumprida e a que falta continuam reconheciveis de relance, sem a
 * linha do tempo monocromatica. Etapa sem batida mantem a cor em versao
 * discreta e o `--:--` no lugar da hora.
 */
const ROTULOS = ['Entrada', 'Saída Almoço', 'Retorno Almoço', 'Saída'] as const;

export interface PontoJornadaEtapasProps {
  entrada?: string | null;
  saidaIntervalo?: string | null;
  retornoIntervalo?: string | null;
  saida?: string | null;
  className?: string;
}

/** `08:12:00` -> `08:12`; qualquer coisa fora do formato vira `--:--`. */
function horaCurta(valor: string | null | undefined): string {
  const achado = (valor ?? '').match(/^(\d{1,2}):(\d{2})/);
  return achado ? `${achado[1].padStart(2, '0')}:${achado[2]}` : '--:--';
}

export function PontoJornadaEtapas({
  entrada,
  saidaIntervalo,
  retornoIntervalo,
  saida,
  className,
}: PontoJornadaEtapasProps) {
  const valores = [entrada, saidaIntervalo, retornoIntervalo, saida];

  return (
    <ol className={cn('grid grid-cols-4 gap-1.5', className)} aria-label="Jornada de hoje">
      {ROTULOS.map((rotulo, indice) => {
        const paleta = PALETA_ETAPAS_JORNADA[indice];
        const registrada = Boolean(valores[indice]);
        return (
          <li key={rotulo} className="flex flex-col items-center gap-1 text-center">
            <span
              data-etapa={rotulo}
              data-registrada={registrada ? 'sim' : 'nao'}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border text-[10px] font-bold tabular-nums',
                registrada ? paleta.registrada : paleta.discreta
              )}
            >
              {horaCurta(valores[indice])}
            </span>
            <span className="text-[9px] font-semibold uppercase leading-tight text-muted-foreground">{rotulo}</span>
          </li>
        );
      })}
    </ol>
  );
}
