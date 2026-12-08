import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { User, Calendar, Banknote, Briefcase, Clock, FileText } from 'lucide-react';
import { usePiiMask } from '@/hooks/usePiiMask';

export function S2206AlteracaoContratual({ dados }: { dados: Record<string, unknown> }) {
  const uid = useId().replace(/:/g, ''); // QA 254 (UI-22)
  const pii = usePiiMask();
  const d = dados as {
    cbos?: string;
    codCargo?: string;
    cpfTrab?: string;
    dtAlteracao?: string;
    matricula?: string;
    nmCargo?: string;
    qtdHrsSem?: number | string;
    tpJornada?: string;
    undSalFixo?: string;
    vrSalFx?: number | string;
  };
  const formatCurrency = (val: number | string) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val));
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
                CPF: {pii.cpf(d.cpfTrab)}
              </p>
              {d.matricula && <p className="text-[10px] text-muted-foreground">Matrícula: {d.matricula}</p>}
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/20 shadow-xs bg-primary/5">
          <CardContent className="p-4 flex items-start gap-3">
            <Calendar className="h-4 w-4 text-primary mt-1" />
            <div>
              <Label
                className="text-[10px] uppercase text-primary font-bold tracking-wider"
                htmlFor={`vig-ncia-da-altera-o-label-${uid}`}
              >
                Vigência da Alteração
              </Label>
              <p className="font-display font-bold text-sm text-primary" id={`vig-ncia-da-altera-o-label-${uid}`}>
                {d.dtAlteracao || '-'}
              </p>
              <p className="text-[10px] text-primary/70 italic">Novas condições contratuais</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="p-4 rounded-xl border border-primary/10 bg-primary/5">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold uppercase tracking-widest text-primary">Detalhamento das Mudanças</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label
              className="text-[10px] text-muted-foreground flex items-center gap-1"
              htmlFor={`remuneracao-bruta-${uid}`}
            >
              <Banknote className="h-3 w-3" /> Remuneração Bruta
            </Label>
            <p id={`remuneracao-bruta-${uid}`} className="text-sm font-bold text-primary">
              {d.vrSalFx ? formatCurrency(d.vrSalFx) : '-'}
            </p>
            <p className="text-[10px] text-muted-foreground">Unidade: {d.undSalFixo || 'Mensal'}</p>
          </div>

          <div className="space-y-1">
            <Label
              className="text-[10px] text-muted-foreground flex items-center gap-1"
              htmlFor={`novo-cargo-funcao-${uid}`}
            >
              <Briefcase className="h-3 w-3" /> Novo Cargo/Função
            </Label>
            <p id={`novo-cargo-funcao-${uid}`} className="text-xs font-semibold">
              {d.nmCargo || 'Não alterado'}
            </p>
            {d.codCargo && <p className="text-[10px] text-muted-foreground">CBO: {d.cbos || '-'}</p>}
          </div>

          <div className="space-y-1">
            <Label
              className="text-[10px] text-muted-foreground flex items-center gap-1"
              htmlFor={`jornada-de-trabalho-${uid}`}
            >
              <Clock className="h-3 w-3" /> Jornada de Trabalho
            </Label>
            <p id={`jornada-de-trabalho-${uid}`} className="text-xs font-semibold">
              {d.qtdHrsSem || '-'}h Semanais
            </p>
            <p className="text-[10px] text-muted-foreground">Tipo: {d.tpJornada || 'Padrão'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
