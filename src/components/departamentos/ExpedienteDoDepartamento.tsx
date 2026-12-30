import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface Expediente {
  dias: number[];
  entrada: string;
  saida: string;
  /** Minutos; vazio = ainda não confirmado. */
  intervalo: string;
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const completo = (e: Expediente) => e.dias.length > 0 && !!e.entrada && !!e.saida && e.intervalo !== '';

/** Horário de quem não tem jornada própria. Só vale inteiro: pela metade, o ponto espera. */
export function ExpedienteDoDepartamento({
  value,
  onChange,
}: {
  value: Expediente;
  onChange: (e: Expediente) => void;
}) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-medium">Horário do departamento</legend>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Dias trabalhados">
        {DIAS.map((dia, i) => (
          <Button
            key={dia}
            type="button"
            size="sm"
            variant={value.dias.includes(i) ? 'default' : 'outline'}
            aria-pressed={value.dias.includes(i)}
            onClick={() =>
              onChange({
                ...value,
                dias: value.dias.includes(i) ? value.dias.filter((d) => d !== i) : [...value.dias, i].sort(),
              })
            }
          >
            {dia}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label htmlFor="dep-entrada">Entrada</Label>
          <Input
            id="dep-entrada"
            type="time"
            value={value.entrada}
            onChange={(e) => onChange({ ...value, entrada: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="dep-saida">Saída</Label>
          <Input
            id="dep-saida"
            type="time"
            value={value.saida}
            onChange={(e) => onChange({ ...value, saida: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="dep-almoco">Almoço (min)</Label>
          <Input
            id="dep-almoco"
            type="number"
            min={0}
            max={240}
            value={value.intervalo}
            onChange={(e) => onChange({ ...value, intervalo: e.target.value })}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {completo(value)
          ? 'Vale para quem não tem jornada própria. Se mudar, reprocesse o período no Ponto.'
          : 'A confirmar: enquanto faltar algum campo, o ponto deste departamento não gera hora extra nem falta.'}
      </p>
    </fieldset>
  );
}
