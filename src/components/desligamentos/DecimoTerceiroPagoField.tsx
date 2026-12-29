import { useId } from 'react';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  pagoDaResposta,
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
  const atual = resposta ?? respostaDaFolha(registro.data);
  const pago = pagoDaResposta(atual);
  const diferente =
    registro.data &&
    !registro.data.aConferir &&
    pago &&
    (pago.valor !== registro.data.valor || pago.quitado !== registro.data.quitado);

  const ajuda = () => {
    if (registro.isError) return 'Não foi possível ler a folha de 13º. Confira o valor e informe aqui.';
    if (registro.isFetching && !registro.data) return 'Procurando o 13º pago na folha…';
    if (!registro.data) {
      return `Não há 13º de ${ano} pago registrado no sistema. Sem esta resposta, a rescisão não é calculada.`;
    }
    const { origem, aConferir } = registro.data;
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
        onValueChange={(situacao) => onResposta({ situacao: situacao as Situacao13, valor: atual.valor })}
      >
        <SelectTrigger id={`${id}-situacao`} aria-describedby={`${id}-ajuda`}>
          <SelectValue placeholder="Escolha antes de calcular" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="nada">Nada foi pago ainda</SelectItem>
          <SelectItem value="primeira">Só a 1ª parcela</SelectItem>
          <SelectItem value="inteiro">O 13º inteiro (1ª e 2ª parcelas)</SelectItem>
        </SelectContent>
      </Select>
      {(atual.situacao === 'primeira' || atual.situacao === 'inteiro') && (
        <div>
          <Label htmlFor={`${id}-valor`} className="text-xs">
            Valor bruto pago, antes de INSS e IRRF (R$)
          </Label>
          <CurrencyInput
            id={`${id}-valor`}
            value={atual.valor}
            onChange={(valor) => onResposta({ situacao: atual.situacao, valor: valor || undefined })}
          />
        </div>
      )}
      <p id={`${id}-ajuda`} className={diferente ? 'text-xs text-warning' : 'text-xs text-muted-foreground'}>
        {ajuda()}
      </p>
    </div>
  );
}
