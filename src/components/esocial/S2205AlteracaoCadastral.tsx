import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { User, Calendar, MapPin, GraduationCap, Heart, Hash } from 'lucide-react';
import { usePiiMask } from '@/hooks/usePiiMask';

export function S2205AlteracaoCadastral({ dados }: { dados: Record<string, unknown> }) {
  const uid = useId().replace(/:/g, ''); // QA 254 (UI-22)
  const pii = usePiiMask();
  const d = dados as {
    cpfTrab?: string;
    dtAlteracao?: string;
    nmTrab?: string;
    alteracao?: {
      dadosTrabalhador?: {
        estadoCivil?: string;
        grauInstr?: string;
        endereco?: { brasil?: Record<string, string | undefined> };
      };
    };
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
                htmlFor={`trabalhador-label-${uid}`}
              >
                Trabalhador
              </Label>
              <p className="font-display font-bold text-sm" id={`trabalhador-label-${uid}`}>
                {d.nmTrab || '-'}
              </p>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                <Hash className="h-3 w-3" /> CPF: {pii.cpf(d.cpfTrab) || '-'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/20 shadow-xs bg-primary/5">
          <CardContent className="p-4 flex items-start gap-3">
            <Calendar className="h-4 w-4 text-primary mt-1" />
            <div>
              <Label
                className="text-[10px] uppercase text-primary font-bold tracking-wider"
                htmlFor={`data-da-altera-o-label-${uid}`}
              >
                Data da Alteração
              </Label>
              <p className="font-display font-bold text-sm text-primary" id={`data-da-altera-o-label-${uid}`}>
                {d.dtAlteracao || '-'}
              </p>
              <p className="text-[10px] text-primary/70 italic">Início da vigência do novo cadastro</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="p-4 rounded-xl border border-primary/10 bg-primary/5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {d.alteracao?.dadosTrabalhador?.estadoCivil && (
            <div className="space-y-1">
              <Label
                className="text-[10px] text-muted-foreground flex items-center gap-1"
                htmlFor={`estado-civil-${uid}`}
              >
                <Heart className="h-3 w-3" /> Estado Civil
              </Label>
              <p id={`estado-civil-${uid}`} className="text-xs font-semibold">
                {d.alteracao.dadosTrabalhador.estadoCivil}
              </p>
            </div>
          )}

          {d.alteracao?.dadosTrabalhador?.grauInstr && (
            <div className="space-y-1">
              <Label
                className="text-[10px] text-muted-foreground flex items-center gap-1"
                htmlFor={`escolaridade-${uid}`}
              >
                <GraduationCap className="h-3 w-3" /> Escolaridade
              </Label>
              <p id={`escolaridade-${uid}`} className="text-xs font-semibold">
                {d.alteracao.dadosTrabalhador.grauInstr}
              </p>
            </div>
          )}

          {d.alteracao?.dadosTrabalhador?.endereco?.brasil && (
            <div className="sm:col-span-2 space-y-1 border-t border-primary/10 pt-2">
              <Label
                className="text-[10px] text-muted-foreground flex items-center gap-1"
                htmlFor={`novo-endere-o-${uid}`}
              >
                <MapPin className="h-3 w-3" /> Novo Endereço
              </Label>
              <p className="text-xs font-medium" id={`novo-endere-o-${uid}`}>
                {d.alteracao.dadosTrabalhador.endereco.brasil.dscLograd},
                {d.alteracao.dadosTrabalhador.endereco.brasil.nrLograd} -
                {d.alteracao.dadosTrabalhador.endereco.brasil.bairro}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {d.alteracao.dadosTrabalhador.endereco.brasil.nmCid} / {d.alteracao.dadosTrabalhador.endereco.brasil.uf}{' '}
                - CEP: {d.alteracao.dadosTrabalhador.endereco.brasil.cep}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
