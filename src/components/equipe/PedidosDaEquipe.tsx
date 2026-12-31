import { format } from 'date-fns';
import { ListaParaDecidir } from '@/components/equipe/ListaParaDecidir';
import { usePedidosDaEquipe, type TipoDePedido } from '@/hooks/usePedidosDaEquipe';
import { dataLocal } from '@/utils/dateLocal';

const NOMES: Record<TipoDePedido, string> = {
  programacao_ferias: 'programação de férias',
  ajuste_ponto: 'ajuste de ponto',
  hora_extra: 'hora extra',
};

/** Programação de férias, ajuste de ponto e hora extra de quem responde ao gestor. */
export function PedidosDaEquipe({ tipos, titulo }: { tipos: TipoDePedido[]; titulo: string }) {
  const { pedidos, decidir } = usePedidosDaEquipe(tipos);
  return (
    <ListaParaDecidir
      titulo={titulo}
      consulta={pedidos}
      itens={(pedidos.data ?? []).map((p) => {
        const pedido = NOMES[p.tipo as TipoDePedido];
        // a programação já traz o mês ou a data no detalhe
        const quando = p.tipo === 'programacao_ferias' ? '' : `${format(dataLocal(p.data), 'dd/MM/yyyy')}, ${pedido}: `;
        return { id: p.pedido_id, tipo: p.tipo, nome: p.nome_completo, pedido, detalhe: `${quando}${p.detalhe}` };
      })}
      decidindo={decidir.isPending}
      onDecidir={(p, decisao, aoTerminar) => decidir.mutate({ tipo: p.tipo, id: p.id, ...decisao }, aoTerminar)}
    />
  );
}
