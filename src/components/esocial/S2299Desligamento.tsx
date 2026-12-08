import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { User, LogOut, FileText, Banknote } from 'lucide-react';
import { usePiiMask } from '@/hooks/usePiiMask';

export function S2299Desligamento({ dados }: { dados: Record<string, unknown> }) {
  const uid = useId().replace(/:/g, ''); // QA 254 (UI-22)
  const pii = usePiiMask();
  const d = dados as {
    cpfTrab?: string;
    dtDeslig?: string;
    matricula?: string;
    mtvDeslig?: string;
    tpAviso?: string;
    verbasResc?: string;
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
                htmlFor={`identifica-o-do-trabalhador-label-${uid}`}
              >
                Identificação do Trabalhador
              </Label>
              <p className="font-display font-bold text-sm" id={`identifica-o-do-trabalhador-label-${uid}`}>
                CPF: {pii.cpf(d.cpfTrab)}
              </p>
              <p className="text-[10px] text-muted-foreground italic">Matrícula: {d.matricula || '-'}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-destructive/20 shadow-xs bg-destructive/5">
          <CardContent className="p-4 flex items-start gap-3">
            <LogOut className="h-4 w-4 text-destructive mt-1" />
            <div>
              <Label
                className="text-[10px] uppercase text-destructive font-bold tracking-wider"
                htmlFor={`data-do-desligamento-label-${uid}`}
              >
                Data do Desligamento
              </Label>
              <p className="font-display font-bold text-sm text-destructive" id={`data-do-desligamento-label-${uid}`}>
                {d.dtDeslig || '-'}
              </p>
              <p className="text-[10px] text-destructive/70 italic">Encerramento do Vínculo</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="p-4 rounded-xl border border-destructive/10 bg-destructive/5">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="h-4 w-4 text-destructive" />
          <span className="text-xs font-bold uppercase tracking-widest text-destructive">Detalhes da Rescisão</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground" htmlFor={`motivo-do-desligamento-label-${uid}`}>
              Motivo do Desligamento
            </Label>
            <p className="text-xs font-semibold" id={`motivo-do-desligamento-label-${uid}`}>
              {d.mtvDeslig || 'Não informado'}
            </p>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground" htmlFor={`tipo-de-aviso-pr-vio-label-${uid}`}>
              Tipo de Aviso Prévio
            </Label>
            <p className="text-xs font-semibold" id={`tipo-de-aviso-pr-vio-label-${uid}`}>
              {d.tpAviso === '1' ? 'Trabalhado' : d.tpAviso === '2' ? 'Indenizado' : 'Não se aplica'}
            </p>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground" htmlFor={`verbas-rescis-rias-label-${uid}`}>
              Verbas Rescisórias
            </Label>
            <div className="flex items-center gap-2" id={`verbas-rescis-rias-label-${uid}`}>
              <Banknote className="h-3.5 w-3.5 text-success" />
              <p className="text-xs font-semibold">
                {d.verbasResc === 'S' ? 'Há valores a pagar' : 'Quitação efetuada'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
