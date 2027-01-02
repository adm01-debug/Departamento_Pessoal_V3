import { FormSelect } from '@/components/forms/FormSelect';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { Substitutos } from '@/hooks/useSubstitutosDoCargo';

const NINGUEM = 'ninguem';

interface Props {
  value: Substitutos;
  onChange: (v: Substitutos) => void;
  cargos: { id: string; nome: string }[];
}

/** Até dois cargos: um basta, na ordem, ou os dois precisam responder juntos. */
export function SubstitutosDoCargo({ value, onChange, cargos }: Props) {
  const trocar = (posicao: number, id: string) => {
    const ids = [...value.ids];
    if (id === NINGUEM) ids.splice(posicao, 1);
    else ids[posicao] = id;
    onChange({ ids, juntos: value.juntos && ids.length > 1 });
  };
  const campo = (posicao: number, rotulo: string) => (
    <FormSelect
      label={rotulo}
      value={value.ids[posicao] ?? NINGUEM}
      onChange={(id) => trocar(posicao, id)}
      options={[
        { value: NINGUEM, label: 'Ninguém' },
        ...cargos
          .filter((c) => value.ids[posicao] === c.id || !value.ids.includes(c.id))
          .map((c) => ({ value: c.id, label: c.nome })),
      ]}
    />
  );
  return (
    <fieldset className="space-y-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-medium">Quem responde na ausência</legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {campo(0, 'Primeiro substituto')}
        {value.ids.length > 0 && campo(1, 'Segundo substituto')}
      </div>
      {value.ids.length > 1 && (
        <div className="flex items-center gap-2">
          <Switch
            id="cargo-substitutos-juntos"
            checked={value.juntos}
            onCheckedChange={(juntos) => onChange({ ...value, juntos })}
          />
          <Label htmlFor="cargo-substitutos-juntos">Só vale com os dois juntos</Label>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {value.juntos
          ? 'Os dois precisam responder. Se um deles também estiver ausente, ninguém responde pelo cargo.'
          : 'Responde o primeiro que estiver trabalhando.'}
      </p>
    </fieldset>
  );
}
