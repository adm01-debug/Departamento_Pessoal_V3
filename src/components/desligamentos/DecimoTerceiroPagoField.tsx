import { useId } from 'react';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  pagoDaResposta,
  registroDaFolha,
  respostaDaFolha,
  useDecimoTerceiroRegistrado,
  type Resposta13,
  type Situacao13,
} from './decimoTerceiroPago';

interface Props {
  ano: number;
  empresaId?: string;
  colaboradorId?: string;
  /** `null` = o RH ainda não mexeu: vale o que a folha registrou. */
  resposta: Resposta13 | null;
  onResposta: (r: Resposta13) => void;
}

/**
 * 13º do ano da saída já pago. Vem preenchido quando a folha tem o registro; sem
 * registro, fica em branco e o RH responde, inclusive para dizer que nada foi pago.
 */
export function DecimoTerceiroPagoField({ ano, empresaId, colaboradorId, resposta, onResposta }: Props) {
  const id = useId();
  const registro = useDecimoTerceiroRegistrado(colaboradorId, empresaId, ano);
  const daFolha = registroDaFolha(registro.data);
  const atual = resposta ?? respostaDaFolha(registro.data);
  const pago = pagoDaResposta(atual);
  const diferente =
    daFolha &&
    !daFolha.aConferir &&
    pago &&
    (pago.primeira !== daFolha.primeira || pago.segunda !== daFolha.segunda);

  const ajuda = () => {
    if (registro.isError) return 'Não foi possível ler a folha de 13º. Confira o valor e informe aqui.';
    if (registro.isFetching && !registro.data) return 'Procurando o 13º pago na folha…';
    if (!registro.data) {
      return `Não há 13º de ${ano} pago registrado no sistema. Sem esta resposta, a rescisão não é calculada.`;
    }
    if (!daFolha) {
      return `A folha de ${ano} tem registro de 13º que não pôde ser lido. Confira o valor e informe aqui.`;
    }
    const { origem, aConferir } = daFolha;
    if (aConferir) return `${[...origem, aConferir].join('; ')} Confira e informe aqui.`;
    if (diferente) return `Diferente do que a folha registrou: ${origem.join('; ')}. Confira antes de calcular.`;
    return `Lido da folha: ${origem.join('; ')}. Corrija se estiver diferente.`;
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={`${id}-situacao`} className="text-xs">
        13º de {ano} já pago
      </Label>
      <Select
        value={atual.situacao}
        onValueChange={(situacao) => onResposta({ ...atual, situacao: situacao as Situacao13 })}
      >
        <SelectTrigger id={`${id}-situacao`} aria-describedby={`${id}-ajuda`}>
          <SelectValue placeholder="Escolha antes de calcular" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="nada">Nada foi pago ainda</SelectItem>
          <SelectItem value="primeira">Só o que saiu até novembro (1ª parcela)</SelectItem>
          <SelectItem value="duas">As duas parcelas</SelectItem>
        </SelectContent>
      </Select>
      {(atual.situacao === 'primeira' || atual.situacao === 'duas') && (
        <div>
          <Label htmlFor={`${id}-primeira`} className="text-xs">
            Pago até novembro (R$)
          </Label>
          <CurrencyInput
            id={`${id}-primeira`}
            value={atual.primeira}
            onChange={(primeira) => onResposta({ ...atual, primeira })}
          />
        </div>
      )}
      {atual.situacao === 'duas' && (
        <div>
          <Label htmlFor={`${id}-segunda`} className="text-xs">
            Pago em dezembro, antes de INSS e IRRF (R$)
          </Label>
          <CurrencyInput
            id={`${id}-segunda`}
            value={atual.segunda}
            onChange={(segunda) => onResposta({ ...atual, segunda })}
          />
        </div>
      )}
      <p id={`${id}-ajuda`} className={diferente ? 'text-xs text-warning' : 'text-xs text-muted-foreground'}>
        {ajuda()}
      </p>
    </div>
  );
}
