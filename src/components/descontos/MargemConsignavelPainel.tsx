import { Info, AlertCircle } from 'lucide-react';

/** Bloco de barras/textos da margem consignável (compartilhado com a edição). */
export function MargemConsignavelPainel({
  margemTela,
  marginData,
  parcelasAtivas,
  colaboradorCarregado,
  erroColaborador,
  semSalario,
}: {
  margemTela: number;
  marginData: { margin: number; percent: number; isValid: boolean };
  parcelasAtivas: number;
  colaboradorCarregado: boolean;
  erroColaborador: boolean;
  semSalario: boolean;
}) {
  return (
    <>
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="flex items-center gap-1">
          <Info className="h-3 w-3" /> Margem Consignável ({margemTela * 100}%)
        </span>
        <span>Max: R$ {marginData.margin.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
      </div>
      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full barra-progresso-preenchimento transition-[width] duration-progresso ease-out ${marginData.isValid ? 'bg-success' : 'bg-destructive'}`}
          style={{ width: `${Math.min(marginData.percent, 100)}%` }}
        />
      </div>
      {parcelasAtivas > 0 && (
        <p className="text-[10px] text-muted-foreground">
          Parcelas de empréstimos ativos: R$ {parcelasAtivas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
        </p>
      )}
      {erroColaborador ? (
        <p className="text-[10px] text-destructive flex items-center gap-1 font-bold">
          <AlertCircle className="h-3 w-3" /> Não foi possível carregar o salário do colaborador para calcular a margem.
          Tente novamente.
        </p>
      ) : semSalario ? (
        <p className="text-[10px] text-destructive flex items-center gap-1 font-bold">
          <AlertCircle className="h-3 w-3" /> Colaborador sem salário base cadastrado: não é possível calcular a margem.
        </p>
      ) : (
        colaboradorCarregado &&
        !marginData.isValid && (
          <p className="text-[10px] text-destructive flex items-center gap-1 font-bold">
            <AlertCircle className="h-3 w-3" /> Alerta: Parcela excede a margem permitida por lei.
          </p>
        )
      )}
    </>
  );
}

/**
 * Teto que esta tela aplica sobre o salário base: a faixa de empréstimo da Lei
 * 10.820. Precisa ficar <= MARGEM_CONSIGNAVEL_BANCO, senão a tela libera um
 * registro que o banco recusa e o usuário leva erro depois de confirmar.
 */
export const MARGEM_CONSIGNAVEL_TELA = 0.3;

/**
 * Espelho do teto do backstop no banco — trigger trg_consignado_valida_margem,
 * hoje na migration 20261119110000. Existe para o teste de coerência travar a
 * dupla; a tela não usa este valor.
 *
 * Era 0.35 e virou 0.30: 35% é a margem TOTAL da Lei 10.820 art. 1º §1º, da
 * qual 5% são exclusivos do cartão de crédito consignado. A faixa do
 * empréstimo é 30%, que é o que esta tela sempre aplicou. Os 35% seguem
 * corretos em src/calculators, onde o cálculo é o da margem total.
 */
export const MARGEM_CONSIGNAVEL_BANCO = 0.3;
