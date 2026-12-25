import { useQuery } from '@tanstack/react-query';
import { Percent } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { SyncErrorState } from '@/components/ui/sync-error-state';
import { AcessoRestrito, MfaGate } from '@/components/MfaGate';
import { ComissaoConfigTab } from '@/components/settings/ComissaoConfigTab';
import { ComissaoRegrasCard } from '@/components/comissoes/ComissaoRegrasCard';
import { ComissaoPorColaboradorCard } from '@/components/comissoes/ComissaoPorColaboradorCard';

function ComissoesConteudo() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  // Quem decide é o banco (admin, RH da empresa ou autorizado). Mesma chave do ComissaoConfigTab.
  const acesso = useQuery({
    queryKey: ['comissao-pode-ajustar', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('comissao_pode_ajustar', { _empresa_id: empresaId! });
      if (error) throw error;
      return data === true;
    },
    enabled: !!empresaId,
  });

  if (!empresaId)
    return <EmptyState title="Nenhuma empresa selecionada" description="Escolha a empresa no topo da tela." />;
  if (acesso.isError)
    return <SyncErrorState error={acesso.error} onRetry={() => void acesso.refetch()} entityName="a permissão" />;
  if (acesso.data === undefined) return <Spinner />;
  if (!acesso.data) return <AcessoRestrito />;

  return (
    <div className="space-y-6">
      <ComissaoConfigTab />
      <ComissaoRegrasCard key={empresaId} empresaId={empresaId} />
      <ComissaoPorColaboradorCard empresaId={empresaId} />
    </div>
  );
}

export default function ComissoesPage() {
  return (
    <MfaGate>
      <PageTitle title="Comissões" description="Percentual de comissão por padrão, cargo e pessoa" />
      <PageLayout
        title="Comissões"
        description="Padrão, exceções por cargo e por pessoa, com vigência"
        icon={<Percent className="h-5 w-5 text-primary-foreground" />}
      >
        <ComissoesConteudo />
      </PageLayout>
    </MfaGate>
  );
}
