import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { SyncErrorState } from '@/components/ui/sync-error-state';
import { FormSelect } from '@/components/forms/FormSelect';
import { OPCOES_VINCULO, type Vinculo } from '@/constants/vinculos';
import { safeErrorMessage } from '@/utils/safeError';

type Destino = 'folha' | 'conta_a_pagar';

/** Só o RH e o administrador veem e mudam: as políticas da tabela decidem no banco. */
export function ComissaoDestinosCard({ empresaId }: { empresaId: string }) {
  const qc = useQueryClient();
  const queryKey = ['comissao-destinos', empresaId];
  const destinos = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('comissao_destinos')
        .select('tipo_contrato, destino')
        .eq('empresa_id', empresaId);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((d) => [d.tipo_contrato, d.destino])) as Partial<
        Record<Vinculo, Destino>
      >;
    },
  });
  const salvar = useMutation({
    mutationFn: async ({ vinculo, destino }: { vinculo: Vinculo; destino: Destino }) => {
      // O tipo gerado do banco lista os vínculos próprios; `Vinculo` é a fonte única no front.
      const { error } = await supabase
        .from('comissao_destinos')
        .upsert({ empresa_id: empresaId, tipo_contrato: vinculo as string, destino }, { onConflict: 'empresa_id,tipo_contrato' });
      if (error) throw error;
    },
    onSuccess: () => toast.success('Forma de pagamento da comissão salva.'),
    onError: (e) => toast.error(safeErrorMessage(e, 'Não foi possível salvar.')),
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="font-display">Como a comissão é paga</CardTitle>
        <CardDescription>
          Por vínculo. Sem definição, a comissão espera: não entra na folha nem vira conta a pagar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {destinos.isLoading ? (
          <Spinner />
        ) : destinos.isError ? (
          <SyncErrorState
            error={destinos.error}
            onRetry={() => void destinos.refetch()}
            entityName="a forma de pagamento"
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {OPCOES_VINCULO.map(({ value: vinculo, label }) => (
              <FormSelect
                key={vinculo}
                label={label}
                placeholder="Não definido"
                value={destinos.data?.[vinculo] ?? ''}
                disabled={salvar.isPending}
                options={[
                  // Quem não é registrado não entra em folha.
                  { value: 'folha', label: 'Na folha', disabled: vinculo === 'representante' || vinculo === 'pj' },
                  { value: 'conta_a_pagar', label: 'Conta a pagar, com nota ou recibo' },
                ]}
                onChange={(d) => salvar.mutate({ vinculo, destino: d as Destino })}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
