import { format } from 'date-fns';
import { ListaParaDecidir } from '@/components/equipe/ListaParaDecidir';
import { useFeriasDaEquipe } from '@/hooks/ferias/useFeriasDaEquipe';
import { dataLocal } from '@/utils/dateLocal';

const dia = (data: string) => format(dataLocal(data), 'dd/MM/yyyy');
const emDias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
const saldo = (basta: boolean | null) =>
  basta == null ? '' : basta ? '. O saldo cobre o pedido' : '. O saldo não cobre o pedido';

/** Primeira etapa das férias: o gestor aprova ou recusa, com motivo, o pedido de quem responde a ele. */
export function FeriasParaDecidir() {
  const { pedidos, decidir } = useFeriasDaEquipe();
  return (
    <ListaParaDecidir
      titulo="Férias da equipe para você decidir"
      consulta={pedidos}
      itens={(pedidos.data ?? []).map((p) => ({
        id: p.ferias_id,
        nome: p.nome_completo,
        pedido: 'férias',
        detalhe: `${dia(p.data_inicio)} até ${dia(p.data_fim)}, ${emDias(p.dias)}${saldo(p.saldo_basta)}`,
      }))}
      decidindo={decidir.isPending}
      onDecidir={(p, decisao, aoTerminar) => decidir.mutate({ id: p.id, ...decisao }, aoTerminar)}
    />
  );
}
