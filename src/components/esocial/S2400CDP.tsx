import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { User, Calendar, Heart, Shield } from 'lucide-react';
import { usePiiMask } from '@/hooks/usePiiMask';

export function S2400CDP({ dados }: { dados: Record<string, unknown> }) {
  const uid = useId().replace(/:/g, ''); // QA 254 (UI-22)
  const pii = usePiiMask();
  const d = dados as {
    cpfBenef?: string;
    dtIniBenef?: string;
    indOrigemBenef?: string;
    nmBenef?: string;
    tpBenef?: string;
  };
  return (
    <div className="space-y-4 font-body">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-border/30 shadow-xs bg-muted/5">
          <CardContent className="p-4 flex items-start gap-3">
            <User className="h-4 w-4 text-primary mt-1" />
            <div>
              <Label
                className="text-[10px] uppercase text-muted-foreground font-bold tracking-wider"
                htmlFor={`benefici-rio-label-${uid}`}
              >
                Beneficiário
              </Label>
              <p className="font-display font-bold text-sm" id={`benefici-rio-label-${uid}`}>
                CPF: {pii.cpf(d.cpfBenef)}
              </p>
              {d.nmBenef && <p className="text-xs text-muted-foreground">{d.nmBenef}</p>}
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/20 shadow-xs bg-primary/5">
          <CardContent className="p-4 flex items-start gap-3">
            <Calendar className="h-4 w-4 text-primary mt-1" />
            <div>
              <Label
                className="text-[10px] uppercase text-primary font-bold tracking-wider"
                htmlFor={`in-cio-do-benef-cio-label-${uid}`}
              >
                Início do Benefício
              </Label>
              <p className="font-display font-bold text-sm text-primary" id={`in-cio-do-benef-cio-label-${uid}`}>
                {d.dtIniBenef || '-'}
              </p>
              <p className="text-[10px] text-primary/70 italic">Concessão previdenciária</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="p-4 rounded-xl border border-primary/10 bg-primary/5">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold uppercase tracking-widest text-primary">Informações do Benefício</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground" htmlFor={`tipo-de-benef-cio-label-${uid}`}>
              Tipo de Benefício
            </Label>
            <div className="flex items-center gap-2" id={`tipo-de-benef-cio-label-${uid}`}>
              <Heart className="h-3 w-3 text-primary" />
              <span className="text-xs font-semibold">{d.tpBenef || 'Previdenciário'}</span>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground" htmlFor={`origem-label-${uid}`}>
              Origem
            </Label>
            <p className="text-xs font-semibold uppercase" id={`origem-label-${uid}`}>
              {d.indOrigemBenef === '1' ? 'Processo Judicial' : 'Concessão Administrativa'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
